// Importando o Express
import express from "express";

import {
    criar,
    listarPorUsuario,
    buscarPorUsuario,
    editar,
    apagar
} from "../controllers/empresaController.js"

import { authMiddleware } from "../middlewares/authMiddleware";
import { reauthMiddleware } from "../middlewares/reauthMiddleware";
import { empresaAtivaMiddleware } from "../middlewares/empresaAtivaMiddleware";
import { empresaVinculadaMiddleware } from "../middlewares/empresaVinculadaMiddleware";

import * as conviteController from "../controllers/conviteController";
import { permissaoMiddleware } from "../middlewares/permissaoMiddleware";


const router = express.Router();



//criar empresa 
router.post("/criar", authMiddleware, criar);

//listar empresa  get 
router.get("/listar", authMiddleware, listarPorUsuario);

//buscar uma empresa especifica
router.get("/buscar/:empresaId", authMiddleware, empresaVinculadaMiddleware, permissaoMiddleware("dados.visualizar"), buscarPorUsuario);

//editar empresa (dados da empresa) somente o proprietario 
router.put("/editar/:empresaId", authMiddleware, empresaVinculadaMiddleware, empresaAtivaMiddleware, editar);

//deletar empresa vai ter digitar a senha para ter um segunda camada de altenticação // somente o proprietario 
router.delete("/apagar/:empresaId", authMiddleware, empresaVinculadaMiddleware, reauthMiddleware, apagar);




//Adicionar funcionarios /empresa/funcionario/adicionar
// Enviar convite para funcionário
router.post("/:empresaId/funcionarios/convidar", authMiddleware, empresaVinculadaMiddleware, empresaAtivaMiddleware, permissaoMiddleware("funcionarios.convidar"),
    conviteController.enviar
);

//rota  para cancelar convite 
router.post("/:empresaId/funcionarios/cancelar", authMiddleware, empresaVinculadaMiddleware, empresaAtivaMiddleware,)


// Aceitar convite
router.post("/convites/aceitar", authMiddleware, conviteController.aceitar
);

//rota para recusar convite 


export default router; 