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
import * as funcionarioController from "../controllers/funcionarioController";
import { permissaoMiddleware } from "../middlewares/permissaoMiddleware";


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




//Adicionar funcionarios /empresa/funcionario/adicionar
// Enviar convite para funcionário
router.post(
    "/:empresaId/funcionarios/convidar",
    authMiddleware,
    empresaVinculadaMiddleware,
    empresaAtivaMiddleware,
    permissaoMiddleware("funcionarios.convidar"),
    conviteController.enviar
);

// Listar funcionários da empresa
router.get(
    "/:empresaId/funcionarios",
    authMiddleware,
    empresaVinculadaMiddleware,
    permissaoMiddleware("funcionarios.visualizar"),
    funcionarioController.listar
);

// Listar cargos disponíveis (usado no formulário de convite)
router.get(
    "/:empresaId/cargos",
    authMiddleware,
    empresaVinculadaMiddleware,
    funcionarioController.listarCargos
);

// Aceitar convite
router.post(
    "/convites/aceitar",
    authMiddleware,
    conviteController.aceitar
);




export default router; 