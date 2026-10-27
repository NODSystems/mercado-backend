// Importando o Express
import express from "express";

import {
    criar,
    listarPorUsuario,
    buscarPorUsuario,
    editar,
    apagar
} from "../controllers/empresaController"

import { authMiddleware } from "../middlewares/authMiddleware";
import { reauthMiddleware } from "../middlewares/reauthMiddleware";
import { empresaAtivaMiddleware } from "../middlewares/empresaAtivaMiddleware";
import { empresaVinculadaMiddleware } from "../middlewares/empresaVinculadaMiddleware";

const router = express.Router();



//criar empresa 
router.post("/criar", authMiddleware, criar);

//listar empresa  get 
router.get("/listar", authMiddleware, listarPorUsuario);

//buscar uma empresa especifica
router.get("/buscar/:empresaId", authMiddleware, empresaVinculadaMiddleware, buscarPorUsuario);

//editar empresa (dados da empresa)
router.put("/editar/:empresaId", authMiddleware, empresaVinculadaMiddleware, empresaAtivaMiddleware, editar);

//deletar empresa vai ter digitar a senha para ter um segunda camada de altenticação 
router.delete("/apagar/:empresaId", authMiddleware, empresaVinculadaMiddleware, reauthMiddleware, apagar);



export default router; 