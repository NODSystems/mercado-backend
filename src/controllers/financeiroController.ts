import { Request, Response, NextFunction } from "express";
import * as financeiroService from "../services/financeiroService";

// ?inicio=AAAA-MM-DD&fim=AAAA-MM-DD (padrão: mês atual até hoje)
export async function listar(req: Request, res: Response, next: NextFunction) {
    try {
        return res.status(200).json(await financeiroService.listar(Number(req.params.empresaId), req.query));
    } catch (error) {
        return next(error);
    }
}

// { tipo: "ENTRADA" | "SAIDA", categoria, descricao, valor, data }
export async function lancar(req: Request, res: Response, next: NextFunction) {
    try {
        const r = await financeiroService.lancar(Number(req.params.empresaId), req.body, req.usuario.id);
        return res.status(201).json({ mensagem: "Lançamento registrado", ...r });
    } catch (error) {
        return next(error);
    }
}

export async function apagar(req: Request, res: Response, next: NextFunction) {
    try {
        await financeiroService.apagar(Number(req.params.empresaId), req.params.lancamentoId);
        return res.status(200).json({ mensagem: "Lançamento excluído" });
    } catch (error) {
        return next(error);
    }
}
