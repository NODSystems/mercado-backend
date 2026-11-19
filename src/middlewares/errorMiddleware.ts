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

    const erro = error as any;

    // Corpo da requisição com JSON mal formado (vem do express.json)
    if (erro?.type === "entity.parse.failed") {
        return res.status(400).json({
            mensagem: "O corpo da requisição não é um JSON válido",
            erros: []
        });
    }

    // Rede de segurança: algum texto passou do tamanho da coluna ou
    // veio num formato que o banco não aceita. Os services já validam
    // os campos conhecidos; isto evita o "Erro interno" se algo escapar.
    if (
        erro?.code === "ER_DATA_TOO_LONG" ||
        erro?.code === "ER_TRUNCATED_WRONG_VALUE" ||
        erro?.code === "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD" ||
        erro?.code === "WARN_DATA_TRUNCATED" ||
        erro?.code === "ER_WARN_DATA_OUT_OF_RANGE"
    ) {
        console.error(error);

        return res.status(400).json({
            mensagem: "Algum campo está grande demais ou em formato inválido",
            erros: []
        });
    }

    // Registra erros inesperados no terminal
    console.error(error);

    return res.status(500).json({
        mensagem: "Erro interno do servidor"
    });
}
