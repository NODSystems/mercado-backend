import { Request, Response, NextFunction } from "express";
import * as empresaDAO from "../dao/empresaDAO";

export async function empresaVinculadaMiddleware(req: Request, res: Response, next: NextFunction) {
    try {
        const empresaId = Number(req.params.empresaId);
        const usuarioId = req.usuario.id;

        if (!Number.isSafeInteger(empresaId) || empresaId <= 0) {
            return res.status(400).json({
                mensagem: "ID da empresa inválido",
                erros: []
            });
        }

        const acesso = await empresaDAO.buscarStatusPorUsuario(
            empresaId,
            usuarioId
        );
        
        if (acesso === null) {
            return res.status(404).json({
                mensagem: "Empresa não encontrada",
                erros: []
            });
        }

        if (!acesso.usuarioAtivo) {
            return res.status(403).json({
                mensagem: "Seu acesso a esta empresa está inativo",
                erros: []
            });
        }

        return next();

        return next();
    } catch (erro) {
        return next(erro);
    }
}
