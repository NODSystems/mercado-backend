import { Request, Response, NextFunction } from "express";
import * as usuarioService from "../services/authService";
import { AppError } from "../config/AppError";

export async function criarUsuario(req:Request,res:Response, next: NextFunction) {
    try{
        const {nome,email,senha} = req.body

        await usuarioService.criar(nome,email,senha); 

        return res.status(201).json({
            mensagem:"Usuario criado com sucesso", 
          
        })

    }catch(error:any){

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

export async function login(req:Request,res:Response,next:NextFunction) {
    try{
        const {email,senha} = req.body

        const token = await usuarioService.login(email,senha)


         // Criando o cookie "token" contendo o JWT e enviando-o para o navegador
        res.cookie("token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 60 * 60 * 1000
        });

        return res.status(200).json({
            mensagem: "usuario logado com sucesso"
        })


    }catch(error:any){
        if(error instanceof AppError){
            return res.status(error.statusCode).json({
            mensagem: error.message,
            erros: error.erros
         });
        }

        return next(error);
    }
} 

export async function logout(req:Request, res:Response, next:NextFunction) {
    try{
        res.clearCookie("token",{   
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax"
        })

        return res.status(200).json({
            mensagem:"Usuário deslogado com sucesso"
        })

    }catch(error:any){
        if(error instanceof AppError){
            return res.status(error.statusCode).json({
            mensagem: error.message,
            erros: error.erros
         });
        }

        return next(error)
    }
}

export async function me(req:Request, res:Response, next:NextFunction) {
    try{
        const id = req.usuario.id

        const usuario = await usuarioService.me(id); 

        return res.status(200).json({
            mensagem:"Usuario encontrado com sucesso", 
            usuario
        })


    }catch(error){
        if(error instanceof AppError){
            return res.status(error.statusCode).json({
                mensagem:error.message, 
                erros:error.erros
            });
        }

        return next(error); 
    }
}

export async function editar(req:Request,res:Response,next:NextFunction) {
    try{
        const{nome,email} = req.body

        const id = req.usuario.id

        await usuarioService.editar(nome,email,id)

        return res.status(200).json({
            mensage:"usuario atualizado com sucesso", 
         
        })
        

    }catch(error){
        if(error instanceof AppError){
             return res.status(error.statusCode).json({
                mensagem:error.message, 
                erros:error.erros
            });
        }

        return next(error); 
    }
}