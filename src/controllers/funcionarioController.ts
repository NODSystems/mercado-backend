import { Request, Response, NextFunction } from "express";
import * as funcionarioService from "../services/funcionarioService";
import * as permissaoDAO from "../dao/permissaoDAO";

// Os erros (AppError) são respondidos pelo errorMiddleware.
// O empresaId já foi validado pelos middlewares da rota.

// Listar funcionários (?status=ATIVO|INATIVO|CONVIDADO opcional)
export async function listar(req: Request, res: Response, next: NextFunction) {
    try {
        const empresaId = Number(req.params.empresaId);

        const funcionarios = await funcionarioService.listar(empresaId, req.query.status);

        return res.status(200).json({
            mensagem: "Funcionários listados com sucesso",
            funcionarios
        });
    } catch (error) {
        return next(error);
    }
}

// Buscar um funcionário
export async function buscar(req: Request, res: Response, next: NextFunction) {
    try {
        const empresaId = Number(req.params.empresaId);

        const funcionario = await funcionarioService.buscar(
            empresaId,
            req.params.funcionarioId
        );

        return res.status(200).json({ funcionario });
    } catch (error) {
        return next(error);
    }
}

// Editar dados cadastrais (nome, telefone, cpf, salário, data de admissão)
export async function editar(req: Request, res: Response, next: NextFunction) {
    try {
        const empresaId = Number(req.params.empresaId);

        const funcionario = await funcionarioService.editar(
            empresaId,
            req.params.funcionarioId,
            req.body,
            req.usuario.id
        );

        return res.status(200).json({
            mensagem: "Funcionário atualizado com sucesso",
            funcionario
        });
    } catch (error) {
        return next(error);
    }
}

// Mudar o cargo
export async function alterarCargo(req: Request, res: Response, next: NextFunction) {
    try {
        const empresaId = Number(req.params.empresaId);

        const funcionario = await funcionarioService.alterarCargo(
            empresaId,
            req.params.funcionarioId,
            req.body?.cargoId,
            req.usuario.id
        );

        return res.status(200).json({
            mensagem: "Cargo alterado com sucesso",
            funcionario
        });
    } catch (error) {
        return next(error);
    }
}

// Ativar ou inativar (inativo perde o acesso à empresa)
export async function alterarStatus(req: Request, res: Response, next: NextFunction) {
    try {
        const empresaId = Number(req.params.empresaId);

        const funcionario = await funcionarioService.alterarStatus(
            empresaId,
            req.params.funcionarioId,
            req.body?.status,
            req.usuario.id
        );

        return res.status(200).json({
            mensagem: funcionario.status === "ATIVO"
                ? "Funcionário ativado com sucesso"
                : "Funcionário inativado com sucesso",
            funcionario
        });
    } catch (error) {
        return next(error);
    }
}

// Remover de vez da empresa
export async function remover(req: Request, res: Response, next: NextFunction) {
    try {
        const empresaId = Number(req.params.empresaId);

        await funcionarioService.remover(
            empresaId,
            req.params.funcionarioId,
            req.usuario.id
        );

        return res.status(200).json({
            mensagem: "Funcionário removido da empresa"
        });
    } catch (error) {
        return next(error);
    }
}

// Registrar pagamento
export async function registrarPagamento(req: Request, res: Response, next: NextFunction) {
    try {
        const empresaId = Number(req.params.empresaId);

        const pagamentoId = await funcionarioService.registrarPagamento(
            empresaId,
            req.params.funcionarioId,
            req.body,
            req.usuario.id
        );

        return res.status(201).json({
            mensagem: "Pagamento registrado com sucesso",
            pagamentoId
        });
    } catch (error) {
        return next(error);
    }
}

// Histórico de pagamentos do funcionário
export async function listarPagamentos(req: Request, res: Response, next: NextFunction) {
    try {
        const empresaId = Number(req.params.empresaId);

        const resultado = await funcionarioService.listarPagamentos(
            empresaId,
            req.params.funcionarioId
        );

        return res.status(200).json(resultado);
    } catch (error) {
        return next(error);
    }
}

// Apagar pagamento lançado por engano
export async function apagarPagamento(req: Request, res: Response, next: NextFunction) {
    try {
        const empresaId = Number(req.params.empresaId);

        await funcionarioService.apagarPagamento(
            empresaId,
            req.params.funcionarioId,
            req.params.pagamentoId
        );

        return res.status(200).json({
            mensagem: "Pagamento apagado com sucesso"
        });
    } catch (error) {
        return next(error);
    }
}

// Cargos disponíveis para a empresa (formulários de convite e de cargo)
export async function listarCargos(req: Request, res: Response, next: NextFunction) {
    try {
        const empresaId = Number(req.params.empresaId);

        const cargos = await funcionarioService.listarCargos(empresaId);

        return res.status(200).json({
            mensagem: "Cargos listados com sucesso",
            cargos
        });
    } catch (error) {
        return next(error);
    }
}

// Permissões do usuário logado na empresa (o frontend usa para mostrar
// só o que o cargo permite; o backend continua conferindo cada rota)
export async function minhasPermissoes(req: Request, res: Response, next: NextFunction) {
    try {
        const empresaId = Number(req.params.empresaId);

        const resultado = await permissaoDAO.listarDoUsuario(empresaId, req.usuario.id);

        if (!resultado) {
            return res.status(404).json({ mensagem: "Empresa não encontrada", erros: [] });
        }

        return res.status(200).json(resultado);
    } catch (error) {
        return next(error);
    }
}
