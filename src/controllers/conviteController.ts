import { Request, Response, NextFunction } from "express";
import * as conviteService from "../services/conviteService";
import { AppError } from "../config/AppError";

// Enviar convite para funcionário
export async function enviar(req: Request, res: Response, next: NextFunction) {
    try {
        if (!req.body || typeof req.body !== "object") {
            throw new AppError(
                "O corpo da requisição é obrigatório",
                400
            );
        }

        const { nome, email, telefone, cargoId } = req.body;

        const empresaId = Number(req.params.empresaId);
        const usuarioId = req.usuario.id;

        const resultado = await conviteService.enviarConvite(
            empresaId,
            nome,
            email,
            telefone ?? null,
            Number(cargoId),
            usuarioId
        );

        return res.status(201).json(resultado);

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


// Aceitar convite pelo token ou ID
export async function aceitar(req: Request, res: Response, next: NextFunction) {
    try {
        if (!req.body || typeof req.body !== "object") {
            throw new AppError(
                "O corpo da requisição é obrigatório",
                400
            );
        }

        const { token, conviteId } = req.body;
        const usuarioId = req.usuario.id;

        const resultado = await conviteService.aceitarConvite(
            {
                token,
                // Aceita o ID como número ou texto ("5")
                conviteId:
                    conviteId === undefined || conviteId === null
                        ? undefined
                        : Number(conviteId)
            },
            usuarioId
        );

        return res.status(200).json(resultado);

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


// Cancelar convite pelo ID do convite ou do funcionário convidado
export async function cancelar(req: Request, res: Response, next: NextFunction) {
    try {
        const empresaId = Number(req.params.empresaId);
        const { conviteId, funcionarioId } = req.body ?? {};

        const resultado = await conviteService.cancelarConvite(empresaId, {
            conviteId,
            funcionarioId
        });

        return res.status(200).json(resultado);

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
