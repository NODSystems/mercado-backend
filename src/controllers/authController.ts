import { Request, Response, NextFunction } from "express";
import * as usuarioService from "../services/authService";
import { AppError } from "../config/AppError";
import * as sessionService from "../services/sessionService";
import { FRONTEND_URL } from "../config/urls";

export async function criarUsuario(req: Request, res: Response, next: NextFunction) {
    try {
        const { nome, email, senha } = req.body

        const { resultado, emailEnviado } =
            await usuarioService.criar(nome, email, senha);

        if (resultado.affectedRows === 0) {
            throw new Error("Erro interno do servidor");
        }

        return res.status(201).json({
            mensagem: emailEnviado
                ? "Usuário criado com sucesso! Enviamos um e-mail de verificação para o endereço informado no cadastro."
                : "Usuário criado com sucesso, mas não conseguimos enviar o e-mail de verificação. Peça um novo link na tela de login.",
            emailEnviado
        });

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

        const { token, expiresAt } =
            await usuarioService.login(email, senha, user_agent)


        // Criando o cookie "token" contendo o JWT e enviando-o para o navegador.
        // O cookie dura o mesmo tempo que a sessão (7 dias).
        res.cookie("token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: expiresAt.getTime() - Date.now()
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

        const sessionId = req.usuario.sessionId
        const id = req.usuario.id

        await sessionService.revogar(sessionId, id);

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
        const { nome } = req.body

        const id = req.usuario.id

        const resultado = await usuarioService.editar(nome, id)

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
        const sessaoAtual = req.usuario.sessionId

        const resultado = await usuarioService.alterarSenha(senhaNova, id, sessaoAtual)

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
        const id = req.usuario.id;

        const sessoes = await sessionService.listar(id);

        // Marca qual é a sessão deste navegador
        return res.status(200).json(
            sessoes.map((s: any) => ({ ...s, atual: s.id === req.usuario.sessionId }))
        );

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

export async function verificarEmail(req: Request, res: Response, next: NextFunction) {
    try {
        const token = req.query.token;

        if (typeof token !== "string") {
            throw new AppError("Token não informado ou inválido", 400);
        }

        await usuarioService.verificarEmail(token);

        return res.redirect(`${FRONTEND_URL}/login?verificado=true`);

    } catch (error) {
        // Quem chega aqui clicou no link do e-mail, então devolve
        // para a tela de login em vez de mostrar um JSON de erro.
        if (error instanceof AppError) {
            return res.redirect(`${FRONTEND_URL}/login?verificado=false`);
        }

        return next(error);
    }
}

export async function sessoes_logout_todas(req: Request, res: Response, next: NextFunction) {
    try {
        const id = req.usuario.id;

        const resultado = await sessionService.revogarTodas(id);

        if (resultado.affectedRows === 0) {
            throw new AppError(
                "Erro ao encerrar sessões",
                400
            );
        }

        res.clearCookie("token", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax"
        });

        res.clearCookie("reauthToken", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax"
        });

        return res.status(200).json({
            mensagem: "Usuário deslogado com sucesso"
        });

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

export async function desativarSessao(req: Request, res: Response, next: NextFunction) {
    try {
        const id = String(req.params.id);
        const userId = req.usuario.id
        const sessaoAtual = id === req.usuario.sessionId;

        await sessionService.revogar(id, userId);

        if (sessaoAtual) {
            res.clearCookie("token", {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax"
            });

            res.clearCookie("reauthToken", {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax"
            });
        }

        return res.status(200).json({
            mensagem: sessaoAtual
                ? "Sessão atual desativada. Você foi desconectado."
                : "Sessão desativada com sucesso."
        });

    } catch (error) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            })
        }
        return next(error);
    }
}


export async function removerSessao(req: Request, res: Response, next: NextFunction) {
    try {
        const id = String(req.params.id)
        const userId = req.usuario.id
        const sessaoAtual = id === req.usuario.sessionId;

        await sessionService.apagarSessao(id, userId);

        if (sessaoAtual) {
            res.clearCookie("token", {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax"
            });

            res.clearCookie("reauthToken", {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax"
            });
        }

        return res.status(200).json({
            mensagem: sessaoAtual
                ? "Sessão atual apagada. Você foi desconectado."
                : "Sessão apagada com sucesso."
        });



    } catch (error) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            });
        }

        return next(error);
    }
}

export async function reenviarVerificacao(req: Request, res: Response, next: NextFunction) {
    try {
        const email = req.body?.email;

        const resultado = await usuarioService.reenviarVerificacao(email);

        return res.status(200).json(resultado);

    } catch (error) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            });
        }

        return next(error);
    }
}
// Encerra as sessões dos outros aparelhos (este continua logado)
export async function encerrarOutrasSessoes(req: Request, res: Response, next: NextFunction) {
    try {
        const resultado = await sessionService.revogarOutras(req.usuario.id, req.usuario.sessionId);
        return res.status(200).json({
            mensagem: resultado.affectedRows === 0
                ? "Nenhuma outra sessão ativa."
                : `${resultado.affectedRows} ${resultado.affectedRows === 1 ? "sessão encerrada" : "sessões encerradas"}.`,
            encerradas: resultado.affectedRows
        });
    } catch (error) {
        return next(error);
    }
}

// Remove do histórico as sessões encerradas ou vencidas
export async function apagarSessoesEncerradas(req: Request, res: Response, next: NextFunction) {
    try {
        const resultado = await sessionService.apagarEncerradas(req.usuario.id);
        return res.status(200).json({
            mensagem: resultado.affectedRows === 0
                ? "Não há sessões encerradas para apagar."
                : `${resultado.affectedRows} ${resultado.affectedRows === 1 ? "sessão apagada" : "sessões apagadas"} do histórico.`,
            apagadas: resultado.affectedRows
        });
    } catch (error) {
        return next(error);
    }
}

// Esqueci minha senha: envia o link por e-mail
export async function recuperarSenha(req: Request, res: Response, next: NextFunction) {
    try {
        return res.status(200).json(await usuarioService.solicitarRecuperacao(req.body?.email));
    } catch (error) {
        return next(error);
    }
}

// Confere se o link ainda vale (a tela mostra o aviso antes de pedir a senha)
export async function conferirRecuperacao(req: Request, res: Response, next: NextFunction) {
    try {
        return res.status(200).json(await usuarioService.conferirTokenRecuperacao(req.query.token));
    } catch (error) {
        return next(error);
    }
}

// Cria a senha nova a partir do link
export async function redefinirSenha(req: Request, res: Response, next: NextFunction) {
    try {
        return res.status(200).json(await usuarioService.redefinirSenha(req.body?.token, req.body?.senha));
    } catch (error) {
        return next(error);
    }
}
