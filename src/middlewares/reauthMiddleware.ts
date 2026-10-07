import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export function reauthMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
) {
    const token = req.cookies.reauthToken;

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

        const decoded = jwt.verify(token, secret) as {
            id: number;
            tipo: "REAUTH";
        };

        if (decoded.tipo !== "REAUTH") {
            return res.status(401).json({
                mensagem: "Token de reautenticação inválido"
            });
        }

        next();

    } catch (error) {
        return res.status(401).json({
            mensagem: "Reautenticação inválida ou expirada"
        });
    }
}