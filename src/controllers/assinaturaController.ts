import { Request, Response, NextFunction } from "express";
import * as assinaturaService from "../services/assinaturaService";

export async function listarPlanos(req: Request, res: Response, next: NextFunction) {
    try {
        return res.status(200).json({ planos: await assinaturaService.listarPlanos() });
    } catch (error) {
        return next(error);
    }
}

export async function consultar(req: Request, res: Response, next: NextFunction) {
    try {
        return res.status(200).json(await assinaturaService.consultar(Number(req.params.empresaId)));
    } catch (error) {
        return next(error);
    }
}

// { planoId, formaPagamento: "PIX" | "BOLETO" | "CREDIT_CARD" | "UNDEFINED" }
export async function assinar(req: Request, res: Response, next: NextFunction) {
    try {
        const resultado = await assinaturaService.assinar(Number(req.params.empresaId), req.usuario.id, req.body);
        return res.status(201).json(resultado);
    } catch (error) {
        return next(error);
    }
}

export async function cancelar(req: Request, res: Response, next: NextFunction) {
    try {
        return res.status(200).json(await assinaturaService.cancelar(Number(req.params.empresaId), req.usuario.id));
    } catch (error) {
        return next(error);
    }
}

// Chamado pelo Asaas. Não usa login: valida o header asaas-access-token.
export async function webhook(req: Request, res: Response, next: NextFunction) {
    try {
        if (!assinaturaService.tokenWebhookValido(req.header("asaas-access-token"))) {
            return res.status(401).json({ mensagem: "Token do webhook inválido" });
        }
        const resultado = await assinaturaService.processarWebhook(req.body);
        return res.status(200).json({ recebido: true, resultado });
    } catch (error) {
        return next(error);
    }
}
