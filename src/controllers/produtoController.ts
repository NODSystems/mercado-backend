import * as importacaoService from "../services/importacaoService";
import { Request, Response, NextFunction } from "express";
import * as produtoService from "../services/produtoService";

// Os erros (AppError) são respondidos pelo errorMiddleware.

// Listar produtos (?busca=texto&inativos=1&estoqueBaixo=1)
export async function listar(req: Request, res: Response, next: NextFunction) {
    try {
        const produtos = await produtoService.listar(Number(req.params.empresaId), req.query);
        return res.status(200).json({ produtos });
    } catch (error) {
        return next(error);
    }
}

export async function buscar(req: Request, res: Response, next: NextFunction) {
    try {
        const produto = await produtoService.buscar(Number(req.params.empresaId), req.params.produtoId);
        return res.status(200).json({ produto });
    } catch (error) {
        return next(error);
    }
}

// Busca pelo código de barras (usado pelo PDV ao bipar)
export async function buscarPorCodigo(req: Request, res: Response, next: NextFunction) {
    try {
        const produto = await produtoService.buscarPorCodigo(Number(req.params.empresaId), req.params.codigo);
        return res.status(200).json({ produto });
    } catch (error) {
        return next(error);
    }
}

// Consulta o código numa base pública (Open Food Facts) para sugerir o nome
export async function consultarCodigo(req: Request, res: Response, next: NextFunction) {
    try {
        const resultado = await produtoService.consultarCodigoPublico(req.params.codigo);
        return res.status(200).json(resultado);
    } catch (error) {
        return next(error);
    }
}

export async function criar(req: Request, res: Response, next: NextFunction) {
    try {
        const produto = await produtoService.criar(Number(req.params.empresaId), req.body, req.usuario.id);
        return res.status(201).json({ mensagem: "Produto cadastrado com sucesso", produto });
    } catch (error) {
        return next(error);
    }
}

export async function editar(req: Request, res: Response, next: NextFunction) {
    try {
        const produto = await produtoService.editar(Number(req.params.empresaId), req.params.produtoId, req.body);
        return res.status(200).json({ mensagem: "Produto atualizado com sucesso", produto });
    } catch (error) {
        return next(error);
    }
}

// { ativo: true | false }
export async function alterarAtivo(req: Request, res: Response, next: NextFunction) {
    try {
        const produto = await produtoService.alterarAtivo(Number(req.params.empresaId), req.params.produtoId, req.body?.ativo);
        return res.status(200).json({
            mensagem: produto.ativo ? "Produto reativado" : "Produto desativado",
            produto
        });
    } catch (error) {
        return next(error);
    }
}

// Apaga se nunca foi vendido; se já foi, só desativa (para manter o histórico)
export async function remover(req: Request, res: Response, next: NextFunction) {
    try {
        const resultado = await produtoService.remover(Number(req.params.empresaId), req.params.produtoId);
        return res.status(200).json(resultado);
    } catch (error) {
        return next(error);
    }
}

// { tipo: "ENTRADA" | "SAIDA" | "AJUSTE", quantidade, custoUnitario?, motivo? }
export async function movimentar(req: Request, res: Response, next: NextFunction) {
    try {
        const resultado = await produtoService.movimentar(
            Number(req.params.empresaId), req.params.produtoId, req.body, req.usuario.id
        );
        return res.status(201).json({ mensagem: "Movimentação registrada", ...resultado });
    } catch (error) {
        return next(error);
    }
}

export async function listarMovimentacoes(req: Request, res: Response, next: NextFunction) {
    try {
        const movimentacoes = await produtoService.listarMovimentacoes(Number(req.params.empresaId), req.params.produtoId);
        return res.status(200).json({ movimentacoes });
    } catch (error) {
        return next(error);
    }
}

// Entrada em lote pela nota fiscal do fornecedor (XML lido no front)
export async function importarNota(req: Request, res: Response, next: NextFunction) {
    try {
        const resultado = await importacaoService.importarNota(Number(req.params.empresaId), req.usuario.id, req.body);
        return res.status(201).json(resultado);
    } catch (error) {
        return next(error);
    }
}
