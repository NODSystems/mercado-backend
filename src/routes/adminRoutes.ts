// Importando o Express
import express from "express";

import {
    criarPlano,
    listarPlanos,
    buscarID,
    editarPlano,
    alterarStatusPlano
} from "../controllers/adminController"


// Importando middlewares
import { authMiddleware } from "../middlewares/authMiddleware";
import { adminMiddleware } from "../middlewares/adminMiddleware"

// Configurações
const router = express.Router();


//criar plano no banco de dados
router.post("/planos", authMiddleware, adminMiddleware, criarPlano);
//listar planos 
router.get("/planos", authMiddleware, adminMiddleware, listarPlanos);
//buscar plano pelo id
router.get("/planos/:id", authMiddleware, adminMiddleware, buscarID);
//editar plano enviando todos os dados 
router.put("/planos/:id", authMiddleware, adminMiddleware, editarPlano);
//mudar status do plano ativo = 1 , inativo = 2 
router.patch("/planos/:id/status", authMiddleware, adminMiddleware, alterarStatusPlano);


export default router