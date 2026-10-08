import { Request, Response, NextFunction } from "express";
import * as usuarioService from "../services/authService";
import { AppError } from "../config/AppError";
import * as sessionService from "../services/sessionService";

export async function criarUsuario(req: Request, res: Response, next: NextFunction) {
    try {
        const { nome, email, senha } = req.body

        const resultado = await usuarioService.criar(nome, email, senha);

        if (resultado.affectedRows === 0) {
            throw new Error("Erro interno do servidor");
        }

        return res.status(201).json({
            mensagem: "Usuario criado com sucesso",

        })

    } catch (error: any) {

        //aqui os erros sao capiturados , se nao for um erro esperado no casso que nao usa o AppError ele da false e passa o if 
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            });
        }

        //se ele nao cair no if ele vai para o middleware de erros 
        next(error);
    }
}

export async function login(req: Request, res: Response, next: NextFunction) {
    try {
        const { email, senha } = req.body

        const user_agent = req.headers["user-agent"]

        const token = await usuarioService.login(email, senha, user_agent)


        // Criando o cookie "token" contendo o JWT e enviando-o para o navegador
        res.cookie("token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 60 * 60 * 1000
        });

        return res.status(200).json({
            mensagem: "usuario logado com sucesso"
        })


    } catch (error: any) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            });
        }

        return next(error);
    }
}

export async function logout(req: Request, res: Response, next: NextFunction) {
    try {

        await sessionService.revogar(req.usuario.sessionId);

        res.clearCookie("token", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax"
        })

        res.clearCookie("reauthToken", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax"
        });
        return res.status(200).json({
            mensagem: "Usuário deslogado com sucesso"
        })

    } catch (error: any) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            });
        }

        return next(error)
    }
}

export async function me(req: Request, res: Response, next: NextFunction) {
    try {
        const id = req.usuario.id

        const usuario = await usuarioService.me(id);

        return res.status(200).json({
            mensagem: "Usuario encontrado com sucesso",
            usuario
        })


    } catch (error: any) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            });
        }

        return next(error);
    }
}

export async function editar(req: Request, res: Response, next: NextFunction) {
    try {
        const { nome, email } = req.body

        const id = req.usuario.id

        const resultado = await usuarioService.editar(nome, email, id)

        if (resultado.affectedRows === 0) {
            throw new Error("Erro interno do servidor");
        }

        return res.status(200).json({
            mensagem: "usuario atualizado com sucesso",

        })


    } catch (error: any) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            });
        }

        return next(error);
    }
}
export async function reauth(req: Request, res: Response, next: NextFunction) {
    try {
        const { senhaAtual } = req.body
        const id = req.usuario.id

        const reauthToken = await usuarioService.reauth(senhaAtual, id);

        res.cookie("reauthToken", reauthToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 5 * 60 * 1000
        })

        return res.status(200).json({
            mensagem: "Identidade confirmada"
        })
    } catch (error: any) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            })
        }
        return next(error);
    }

}

export async function alterarSenha(req: Request, res: Response, next: NextFunction) {
    try {
        const id = req.usuario.id
        const { senhaNova } = req.body

        const resultado = await usuarioService.alterarSenha(senhaNova, id)

        if (resultado.affectedRows === 0) {
            throw new Error("Erro interno do servidor");
        }

        res.clearCookie("reauthToken", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax"
        });

        res.status(200).json({
            mensagem: "Senha auterada com sucesso"
        })

    } catch (error: any) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            })
        }
        return next(error);
    }
}

export async function listarSessoes(req: Request, res: Response, next: NextFunction) {
    try {

        const id = req.usuario.id

        const sessoes = await sessionService.listar(id)

        return res.status(200).json(sessoes)


    } catch (error: any) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            })
        }
        return next(error);
    }

}

export async function verificarEmail(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        // Recebe o token enviado pelo link do e-mail
        const token = req.query.token;

        // Verifica se o token foi informado corretamente
        if (typeof token !== "string") {
            throw new AppError("Token não informado ou inválido", 400);
        }

        // Chama o service para validar e confirmar o e-mail
        const resultado = await usuarioService.verificarEmail(token);

        // Retorna a confirmação para o usuário
        return res.status(200).json(resultado);

    } catch (error) {
        return next(error);
    }
}

