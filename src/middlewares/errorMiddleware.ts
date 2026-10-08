import { Request, Response, NextFunction } from "express";
import { AppError } from "../config/AppError";

export function errorMiddleware(
    error: Error,
    req: Request,
    res: Response,
    next: NextFunction
) {
    // Trata erros esperados da aplicação
    if (error instanceof AppError) {
        return res.status(error.statusCode).json({
            mensagem: error.message,
            erros: error.erros
        });
    }

    // Registra erros inesperados no terminal
    console.error(error);

    return res.status(500).json({
        mensagem: "Erro interno do servidor"
    });
}
