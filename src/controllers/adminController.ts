import { Request, Response, NextFunction } from "express";
import { AppError } from "../config/AppError";
import * as adminService from "../services/adminService";

export async function criarPlano(req: Request, res: Response, next: NextFunction) {
    try {
        if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
            throw new AppError("O corpo da requisição é obrigatório", 400);
        }

        const { nome, slug, preco, limite_usuarios, limite_produtos } = req.body;

        const planoId = await adminService.criarPlano({ nome, slug, preco, limite_usuarios, limite_produtos });

        return res.status(201).json({
            mensagem: "Plano criado com sucesso",
            planoId
        });

    } catch (error: any) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            });
        }

        next(error);
    }
}



export async function listarPlanos(req: Request, res: Response, next: NextFunction) {
    try {
        const planos = await adminService.listarPlanos();

        return res.status(200).json({
            mensagem: "Planos listados com sucesso",
            planos
        });

    } catch (error: any) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            });
        }

        next(error);
    }
}


export async function buscarID(req: Request, res: Response, next: NextFunction) {
    try {
        const idParam = req.params.id;

        if (typeof idParam !== "string" || !/^[1-9]\d*$/.test(idParam)) {
            throw new AppError("ID do plano inválido", 400);
        }

        const id = Number(idParam);

        if (!Number.isSafeInteger(id)) {
            throw new AppError("ID do plano inválido", 400);
        }

        const plano = await adminService.buscarPlanoPorId(id);

        return res.status(200).json({
            mensagem: "Plano encontrado com sucesso",
            plano
        });

    } catch (error: any) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            });
        }

        next(error);
    }
}


export async function editarPlano(req: Request, res: Response, next: NextFunction) {
    try {
        const idParam = req.params.id;

        if (typeof idParam !== "string" || !/^[1-9]\d*$/.test(idParam)) {
            throw new AppError("ID do plano inválido", 400);
        }

        const id = Number(idParam);

        if (!Number.isSafeInteger(id)) {
            throw new AppError("ID do plano inválido", 400);
        }

        if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
            throw new AppError("O corpo da requisição é obrigatório", 400);
        }

        const {
            nome,
            slug,
            preco,
            limite_usuarios,
            limite_produtos
        } = req.body;

        await adminService.editarPlano(id, {
            nome,
            slug,
            preco,
            limite_usuarios,
            limite_produtos
        });

        return res.status(200).json({
            mensagem: "Plano atualizado com sucesso"
        });

    } catch (error: any) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            });
        }

        next(error);
    }
}


export async function alterarStatusPlano(req: Request, res: Response, next: NextFunction) {
    try {
        const idParam = req.params.id;

        // Validação do ID
        if (typeof idParam !== "string" || !/^[1-9]\d*$/.test(idParam)) {
            throw new AppError("ID do plano inválido", 400);
        }

        const id = Number(idParam);

        if (!Number.isSafeInteger(id)) {
            throw new AppError("ID do plano inválido", 400);
        }

        // Validação do corpo
        if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
            throw new AppError("O corpo da requisição é obrigatório", 400);
        }

        const { ativo } = req.body;

        await adminService.alterarStatusPlano(id, ativo);

        return res.status(200).json({
            mensagem: ativo ? "Plano ativado com sucesso" : "Plano desativado com sucesso"
        });

    } catch (error: any) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            });
        }

        next(error);
    }
}