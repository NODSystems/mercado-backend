import * as sessionDAO from "../dao/sessionDAO";
import { randomUUID } from "crypto";
import { AppError } from "../config/AppError";

export async function criar(
    userId: number,
    userAgent?: string
) {
    const sessionId = randomUUID();

    const expiresAt = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000
    );

    await sessionDAO.criar(
        sessionId,
        userId,
        expiresAt,
        userAgent
    );

    return {
        id: sessionId,
        expiresAt
    };
}

export async function revogar(id: string) {
    await sessionDAO.revogar(id);
}

export async function revogarTodas(userId: number) {

    await sessionDAO.revogarTodas(userId);
}

export async function listar(userId:number){

    if(!userId){
        throw new AppError("Id do usuario não informado",400);
    }

    const sessoes = await sessionDAO.listar(userId)

    if(sessoes.length === 0){
        throw new AppError("Sessoes não encontradas",400);
    }

    return sessoes
    
}