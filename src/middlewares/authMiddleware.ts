import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import * as sessionDAO from "../dao/sessionDAO";

export interface PayloadToken {
    id: number;
    email: string;
    tipo: string;
    sessionId: string;
}

function verificarToken(token: string): PayloadToken {

    const secret = process.env.JWT_SECRET;

    if (!secret) {
        throw new Error("JWT_SECRET não configurado");
    }

    return jwt.verify(token, secret) as PayloadToken;
}

export async function authMiddleware(req: Request, res: Response, next: NextFunction) {

    const token = req.cookies.token;

    if (!token) {
        return res.status(401).json({
            mensagem: "Não autenticado"
        });
    }

    try {

        const decoded = verificarToken(token);

        const sessoes = await sessionDAO.buscarPorId(
            decoded.sessionId, 
            decoded.id
        );

        if (sessoes.length === 0) {
            return res.status(401).json({
                mensagem: "Sessão não encontrada"
            });
        }

        const sessao = sessoes[0];

        if (sessao.revoked_at !== null) {
            return res.status(401).json({
                mensagem: "Sessão encerrada"
            });
        }

        if (new Date(sessao.expires_at) < new Date()) {
            return res.status(401).json({
                mensagem: "Sessão expirada"
            });
        }

        req.usuario = decoded;

        next();

    } catch (error) {

        return res.status(401).json({
            mensagem: "Token inválido ou expirado"
        });
    }
}