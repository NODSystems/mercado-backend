import { Request, Response, NextFunction } from "express";
import * as funcionarioDAO from "../dao/funcionarioDAO";
import * as cargoDAO from "../dao/cargoDAO";

// Listar funcionários da empresa (o ID já foi validado nos middlewares)
export async function listar(req: Request, res: Response, next: NextFunction) {
    try {
        const empresaId = Number(req.params.empresaId);

        const funcionarios = await funcionarioDAO.listarPorEmpresa(empresaId);

        return res.status(200).json({
            mensagem: "Funcionários listados com sucesso",
            funcionarios
        });
    } catch (error) {
        return next(error);
    }
}

// Listar cargos disponíveis para a empresa
export async function listarCargos(req: Request, res: Response, next: NextFunction) {
    try {
        const empresaId = Number(req.params.empresaId);

        const cargos = await cargoDAO.listarPorEmpresa(empresaId);

        return res.status(200).json({
            mensagem: "Cargos listados com sucesso",
            cargos
        });
    } catch (error) {
        return next(error);
    }
}
