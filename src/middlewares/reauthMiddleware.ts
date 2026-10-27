import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export function reauthMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
) {
    const token = req.cookies?.reauthToken;

    if (!token) {
        return res.status(401).json({
            mensagem: "Reautenticação necessária"
        });
    }

    try {
        const secret = process.env.JWT_SECRET;

        if (!secret) {
            throw new Error("JWT_SECRET não configurado");
        }

        const decoded = jwt.verify(token, secret);

        if (
            typeof decoded === "string" ||
            decoded.tipo !== "REAUTH" ||
            typeof decoded.id !== "number"
        ) {
            return res.status(401).json({
                mensagem: "Token de reautenticação inválido"
            });
        }

        // Confere se a reautenticação pertence
        // ao usuário autenticado na requisição.
        if (decoded.id !== req.usuario.id) {
            return res.status(401).json({
                mensagem: "Token de reautenticação não pertence ao usuário autenticado"
            });
        }

        return next();

    } catch (error) {
        if (
            error instanceof Error &&
            error.message === "JWT_SECRET não configurado"
        ) {
            return next(error);
        }

        return res.status(401).json({
            mensagem: "Reautenticação inválida ou expirada"
        });
    }
}
