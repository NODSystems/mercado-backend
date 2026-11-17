
import { Request, Response, NextFunction } from "express";
import * as permissaoDAO from "../dao/permissaoDAO";

export function permissaoMiddleware(permissao: string) {

    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            const empresaId = Number(req.params.empresaId);
            const usuarioId = req.usuario.id;

            if (!Number.isSafeInteger(empresaId) || empresaId <= 0) {
                return res.status(400).json({
                    mensagem: "ID da empresa inválido",
                    erros: []
                });
            }

            const permitido = await permissaoDAO.possuiPermissao(empresaId, usuarioId, permissao);

            if (!permitido) {
                return res.status(403).json({
                    mensagem: "Você não possui permissão para realizar esta ação",
                    erros: []
                });
            }

            return next();
        } catch (erro) {
            return next(erro);
        }
    };
}
