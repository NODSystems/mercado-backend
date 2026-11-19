
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import * as sessionDAO from "../dao/sessionDAO";
import * as usuarioDAO from "../dao/usuarioDAO";

export type TipoUsuario = "DONO" | "ADMIN";

export interface PayloadToken {
    id: number;
    email: string;
    tipo: TipoUsuario;
    sessionId: string;
}

function verificarToken(token: string): PayloadToken {
    const secret = process.env.JWT_SECRET;

    if (!secret) {
        throw new Error("JWT_SECRET não configurado");
    }

    const decoded: unknown = jwt.verify(token, secret);

    if (
        typeof decoded !== "object" ||
        decoded === null ||
        !("id" in decoded) ||
        !("email" in decoded) ||
        !("tipo" in decoded) ||
        !("sessionId" in decoded)
    ) {
        throw new Error("Payload inválido");
    }

    const payload = decoded as Record<string, unknown>;

    if (
        typeof payload.id !== "number" ||
        !Number.isSafeInteger(payload.id) ||
        payload.id <= 0 ||
        typeof payload.email !== "string" ||
        !["DONO", "ADMIN"].includes(payload.tipo as string) ||
        typeof payload.sessionId !== "string" ||
        payload.sessionId.trim() === ""
    ) {
        throw new Error("Payload inválido");
    }

    return payload as unknown as PayloadToken;
}

export async function authMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
) {
    const token = req.cookies?.token;

    if (!token || typeof token !== "string") {
        return res.status(401).json({
            mensagem: "Não autenticado"
        });
    }

    try {
        const decoded = verificarToken(token);

        // Verifica se a sessão existe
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

        // Verifica se a sessão foi revogada
        if (sessao.revoked_at !== null) {
            return res.status(401).json({
                mensagem: "Sessão encerrada"
            });
        }

        // Verifica se a sessão expirou
        if (new Date(sessao.expires_at).getTime() <= Date.now()) {
            return res.status(401).json({
                mensagem: "Sessão expirada"
            });
        }

        // Verifica se o usuário ainda existe e está ativo
        const usuario = await usuarioDAO.buscarStatus(decoded.id);

        if (!usuario) {
            return res.status(401).json({
                mensagem: "Usuário não encontrado"
            });
        }

        if (usuario.status !== 1) {
            return res.status(403).json({
                mensagem: "Usuário inativo"
            });
        }

        req.usuario = decoded;

        return next();

    } catch (error) {
        if (
            error instanceof Error &&
            error.message === "JWT_SECRET não configurado"
        ) {
            return next(error);
        }

        return res.status(401).json({
            mensagem: "Token inválido ou expirado"
        });
    }
}
