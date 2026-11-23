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

//cancelar convite pendente { conviteId } ou { funcionarioId }
router.post("/:empresaId/funcionarios/cancelar", authMiddleware, empresaVinculadaMiddleware, empresaAtivaMiddleware, permissaoMiddleware("funcionarios.convidar"),
    conviteController.cancelar
);


// ===================== FUNCIONÁRIOS =====================

//listar funcionarios da empresa (?status=ATIVO|INATIVO|CONVIDADO)
router.get("/:empresaId/funcionarios", authMiddleware, empresaVinculadaMiddleware, permissaoMiddleware("funcionarios.visualizar"),
    funcionarioController.listar
);

//buscar um funcionario
router.get("/:empresaId/funcionarios/:funcionarioId", authMiddleware, empresaVinculadaMiddleware, permissaoMiddleware("funcionarios.visualizar"),
    funcionarioController.buscar
);

//editar dados do funcionario (nome, telefone, cpf, salario, dataAdmissao)
router.put("/:empresaId/funcionarios/:funcionarioId", authMiddleware, empresaVinculadaMiddleware, empresaAtivaMiddleware, permissaoMiddleware("funcionarios.editar"),
    funcionarioController.editar
);

//mudar cargo { cargoId }
router.patch("/:empresaId/funcionarios/:funcionarioId/cargo", authMiddleware, empresaVinculadaMiddleware, empresaAtivaMiddleware, permissaoMiddleware("funcionarios.editar"),
    funcionarioController.alterarCargo
);

//ativar ou inativar { status: "ATIVO" | "INATIVO" } — inativo perde o acesso
router.patch("/:empresaId/funcionarios/:funcionarioId/status", authMiddleware, empresaVinculadaMiddleware, empresaAtivaMiddleware, permissaoMiddleware("funcionarios.remover"),
    funcionarioController.alterarStatus
);

//remover de vez da empresa (bloqueado se tiver pagamentos)
router.delete("/:empresaId/funcionarios/:funcionarioId", authMiddleware, empresaVinculadaMiddleware, empresaAtivaMiddleware, permissaoMiddleware("funcionarios.remover"),
    funcionarioController.remover
);

//registrar pagamento { tipo, valor, referencia, dataPagamento, metodoPagamento, observacao }
router.post("/:empresaId/funcionarios/:funcionarioId/pagamentos", authMiddleware, empresaVinculadaMiddleware, empresaAtivaMiddleware, permissaoMiddleware("funcionarios.pagar"),
    funcionarioController.registrarPagamento
);

//historico de pagamentos do funcionario
router.get("/:empresaId/funcionarios/:funcionarioId/pagamentos", authMiddleware, empresaVinculadaMiddleware, permissaoMiddleware("funcionarios.pagar"),
    funcionarioController.listarPagamentos
);

//apagar pagamento lançado por engano
router.delete("/:empresaId/funcionarios/:funcionarioId/pagamentos/:pagamentoId", authMiddleware, empresaVinculadaMiddleware, empresaAtivaMiddleware, permissaoMiddleware("funcionarios.pagar"),
    funcionarioController.apagarPagamento
);

//permissoes do usuario logado nesta empresa (o front esconde o que o cargo nao pode)
router.get("/:empresaId/permissoes", authMiddleware, empresaVinculadaMiddleware,
    funcionarioController.minhasPermissoes
);

//cargos disponiveis para a empresa (usado nos formularios)
router.get("/:empresaId/cargos", authMiddleware, empresaVinculadaMiddleware,
    funcionarioController.listarCargos
);


// Aceitar convite
router.post("/convites/aceitar", authMiddleware, conviteController.aceitar
);

//rota para recusar convite 


export default router; 