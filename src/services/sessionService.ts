import * as sessionDAO from "../dao/sessionDAO";
import { randomUUID } from "crypto";
import { AppError } from "../config/AppError";

export async function criar(userId: number, userAgent?: string) {
    const sessionId = randomUUID();

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await sessionDAO.criar(
        sessionId,
        userId,
        expiresAt,
        userAgent
    );

    return { id: sessionId, expiresAt };
}



export async function revogar(id: string, userId: number) {
    if (!id || !userId) {
        throw new AppError("Sessão ou usuário inválido", 400);
    }
    const resultado = await sessionDAO.revogar(id, userId);

    if (resultado.affectedRows === 0) {
        throw new AppError("Sessão não encontrada ou já desativada", 404)
    }

    return resultado;
}




export async function revogarTodas(userId: number) {

    if (!userId) {
        throw new AppError("Id do usuario não informado", 400);
    }

    const resultado = await sessionDAO.revogarTodas(userId);

    return resultado
}



export async function listar(userId: number) {

    if (!userId) {
        throw new AppError("Id do usuario não informado", 400);
    }

    // Lista vazia não é erro: devolve [] para o frontend.
    return sessionDAO.listar(userId);

}

export async function apagarSessao(id: string, userId: number) {
    if (!id || !userId) {
        throw new AppError("Sessão ou usuário inválido", 400);
    }

    const resultado = await sessionDAO.apagar(id, userId);

    if (resultado.affectedRows === 0) {
        throw new AppError("Sessão não encontrada", 404);
    }

    return resultado;
}


export async function revogarOutras(userId: number, sessaoAtual: string) {
    return sessionDAO.revogarOutras(userId, sessaoAtual);
}

export async function apagarEncerradas(userId: number) {
    return sessionDAO.apagarEncerradas(userId);
}
