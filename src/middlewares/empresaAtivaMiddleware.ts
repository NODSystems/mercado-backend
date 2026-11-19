
import { Request, Response, NextFunction } from "express";
import * as empresaDAO from "../dao/empresaDAO";

export async function empresaAtivaMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const empresaId = Number(req.params.empresaId);
        const usuarioId = req.usuario.id;

        if (
            !Number.isSafeInteger(empresaId) ||
            empresaId <= 0
        ) {
            return res.status(400).json({
                mensagem: "ID da empresa inválido"
            });
        }

        const status = await empresaDAO.buscarStatusEmpresaPorUsuario(
            empresaId,
            usuarioId
        );

        if (status === null) {
            return res.status(404).json({
                mensagem: "Empresa não encontrada",
                erros: []
            });
        }

        if (status !== "ATIVA") {
            return res.status(403).json({
                mensagem: "Esta empresa está suspensa",
                erros: []
            });
        }
        
        return next();
    } catch (erro) {
        return next(erro);
    }
}
