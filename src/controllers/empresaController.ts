import { Request, Response, NextFunction } from "express";
import * as empresaService from "../services/empresaService";
import { AppError } from "../config/AppError";


export async function criar(req: Request, res: Response, next: NextFunction) {
    try {
        if (!req.body || typeof req.body !== "object") {
            throw new AppError(
                "O corpo da requisição é obrigatório",
                400
            );
        }

        const {
            razao_social,
            nome_fantasia,
            cnpj,
            tipo_negocio,
            telefone,
            email_comercial,
            cep,
            estado,
            cidade,
            rua,
            numero
        } = req.body;

        const dados = {
            razao_social, nome_fantasia, cnpj, tipo_negocio, telefone, email_comercial,
            cep, estado, cidade, rua, numero
        }

        const usuarioId = req.usuario.id

        const empresaId = await empresaService.criar(dados, usuarioId)

        return res.status(201).json({
            mensagem: "Empresa criada com sucesso",
            empresaId
        })


    } catch (error: any) {
        //aqui os erros sao capiturados , se nao for um erro esperado no casso que nao usa o AppError ele da false e passa o if 
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            });
        }

        //se ele nao cair no if ele vai para o middleware de erros 
        next(error);
    }
}


export async function listarPorUsuario(req: Request, res: Response, next: NextFunction) {
    try {
        const usuarioId = req.usuario.id;

        const resultado = await empresaService.listarPorUsuario(usuarioId);


        return res.status(200).json({
            mensagem: "Empresas listadas com sucesso",
            resultado
        })

    } catch (error: any) {
        //aqui os erros sao capiturados , se nao for um erro esperado no casso que nao usa o AppError ele da false e passa o if 
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            });
        }

        //se ele nao cair no if ele vai para o middleware de erros 
        next(error);
    }
}


export async function buscarPorUsuario(req: Request, res: Response, next: NextFunction) {
    try {
        const empresaId = Number(req.params.empresaId);

        const usuarioId = req.usuario.id;

        const resultado = await empresaService.buscarPorUsuario(empresaId, usuarioId);

        return res.status(200).json({
            mensagem: "Empresas encontrada com  sucesso",
            resultado
        })


    } catch (error: any) {
        //aqui os erros sao capiturados , se nao for um erro esperado no casso que nao usa o AppError ele da false e passa o if 
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            });
        }

        //se ele nao cair no if ele vai para o middleware de erros 
        next(error);
    }
}


export async function editar(req: Request, res: Response, next: NextFunction) {
    try {
        if (!req.body || typeof req.body !== "object") {
            throw new AppError(
                "O corpo da requisição é obrigatório",
                400
            );
        }

        const {
            razao_social,
            nome_fantasia,
            cnpj,
            tipo_negocio,
            telefone,
            email_comercial,
            cep,
            estado,
            cidade,
            rua,
            numero
        } = req.body;

        const dados = {
            razao_social, nome_fantasia, cnpj, tipo_negocio, telefone, email_comercial,
            cep, estado, cidade, rua, numero
        }

        const usuarioId = req.usuario.id

        const empresaId = Number(req.params.empresaId);

        await empresaService.editar(empresaId, usuarioId, dados)

        return res.status(200).json({
            mensagem: "Empresas editada com  sucesso"
        });

    } catch (error: any) {
        //aqui os erros sao capiturados , se nao for um erro esperado no casso que nao usa o AppError ele da false e passa o if 
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros
            });
        }

        //se ele nao cair no if ele vai para o middleware de erros 
        next(error);
    }
}





export async function apagar(req: Request, res: Response, next: NextFunction) {
    try {
        const empresaId = Number(req.params.empresaId);
        const usuarioId = req.usuario.id;

        await empresaService.apagar(empresaId, usuarioId);

        // A confirmação de senha vale para uma exclusão só
        res.clearCookie("reauthToken", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax"
        });

        return res.status(200).json({
            mensagem: "Empresa apagada com sucesso",
        });
    } catch (error: any) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                mensagem: error.message,
                erros: error.erros,
            });
        }

        return next(error);
    }
}
