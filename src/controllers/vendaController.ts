import { Request, Response, NextFunction } from "express";
import * as vendaService from "../services/vendaService";
import * as permissaoDAO from "../dao/permissaoDAO";

// Quem tem "relatorios.visualizar" (dono, gerente) vê as vendas de todos;
// os demais (ex.: vendedor) veem só as próprias.
async function podeVerTodas(req: Request) {
    return permissaoDAO.possuiPermissao(Number(req.params.empresaId), req.usuario.id, "relatorios.visualizar");
}

// { itens: [{ produtoId, quantidade }], formaPagamento, desconto?, valorRecebido? }
export async function registrar(req: Request, res: Response, next: NextFunction) {
    try {
        const venda = await vendaService.registrar(Number(req.params.empresaId), req.body, req.usuario.id);
        return res.status(201).json({ mensagem: "Venda registrada com sucesso", venda });
    } catch (error) {
        return next(error);
    }
}

// ?inicio=AAAA-MM-DD&fim=AAAA-MM-DD&status=CONCLUIDA|CANCELADA (padrão: hoje)
export async function listar(req: Request, res: Response, next: NextFunction) {
    try {
        const vendas = await vendaService.listar(
            Number(req.params.empresaId), req.query, req.usuario.id, await podeVerTodas(req)
        );
        return res.status(200).json({ vendas });
    } catch (error) {
        return next(error);
    }
}

export async function buscar(req: Request, res: Response, next: NextFunction) {
    try {
        const venda = await vendaService.buscar(
            Number(req.params.empresaId), req.params.vendaId, req.usuario.id, await podeVerTodas(req)
        );
        return res.status(200).json({ venda });
    } catch (error) {
        return next(error);
    }
}

// { motivo } — devolve os itens ao estoque
export async function cancelar(req: Request, res: Response, next: NextFunction) {
    try {
        const venda = await vendaService.cancelar(Number(req.params.empresaId), req.params.vendaId, req.body, req.usuario.id);
        return res.status(200).json({ mensagem: "Venda cancelada e estoque devolvido", venda });
    } catch (error) {
        return next(error);
    }
}
