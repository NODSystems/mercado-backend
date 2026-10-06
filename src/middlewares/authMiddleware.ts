import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export interface PayloadToken {
    id: number;
    email: string;
    tipo: string;
}

function verificarToken(token: string): PayloadToken {
    const secret = process.env.JWT_SECRET;

    if (!secret) {
        throw new Error("JWT_SECRET não configurado");
    }

    return jwt.verify(token, secret) as PayloadToken;
}

export function authMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
) {
    const token = req.cookies.token;

    if (!token) {
        return res.status(401).json({
            mensagem: "Não autenticado"
        });
    }

    try {
        const decoded = verificarToken(token);

        req.usuario = decoded;

        next();

    } catch (error) {
        return res.status(401).json({
            mensagem: "Token inválido ou expirado"
        });
    }
}