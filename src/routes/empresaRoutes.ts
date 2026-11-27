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
import * as produtoController from "../controllers/produtoController";
import * as vendaController from "../controllers/vendaController";
import * as assinaturaController from "../controllers/assinaturaController";
import * as financeiroController from "../controllers/financeiroController";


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


// ===================== PRODUTOS E ESTOQUE =====================
const base = [authMiddleware, empresaVinculadaMiddleware];

//listar produtos (?busca=&inativos=1&estoqueBaixo=1)
router.get("/:empresaId/produtos", ...base, permissaoMiddleware("produtos.visualizar"), produtoController.listar);

//buscar pelo codigo de barras (PDV ao bipar)
router.get("/:empresaId/produtos/codigo/:codigo", ...base, permissaoMiddleware("produtos.visualizar"), produtoController.buscarPorCodigo);

//consultar o codigo numa base publica (Open Food Facts) para sugerir o nome no cadastro
router.get("/:empresaId/produtos/consulta-codigo/:codigo", ...base, permissaoMiddleware("produtos.cadastrar"), produtoController.consultarCodigo);

//buscar um produto
router.get("/:empresaId/produtos/:produtoId", ...base, permissaoMiddleware("produtos.visualizar"), produtoController.buscar);

//cadastrar { nome, codigoBarras?, categoria?, unidade, precoVenda, precoCusto?, estoqueMinimo?, estoqueInicial? }
//entrada em lote pela nota fiscal (NF-e) do fornecedor
router.post("/:empresaId/produtos/importar-nota", ...base, empresaAtivaMiddleware, permissaoMiddleware("estoque.movimentar"), produtoController.importarNota);

router.post("/:empresaId/produtos", ...base, empresaAtivaMiddleware, permissaoMiddleware("produtos.cadastrar"), produtoController.criar);

//editar dados do produto (o estoque muda so por movimentacao)
router.put("/:empresaId/produtos/:produtoId", ...base, empresaAtivaMiddleware, permissaoMiddleware("produtos.editar"), produtoController.editar);

//ativar/desativar { ativo }
router.patch("/:empresaId/produtos/:produtoId/ativo", ...base, empresaAtivaMiddleware, permissaoMiddleware("produtos.editar"), produtoController.alterarAtivo);

//excluir (se ja foi vendido, so desativa)
router.delete("/:empresaId/produtos/:produtoId", ...base, empresaAtivaMiddleware, permissaoMiddleware("produtos.excluir"), produtoController.remover);

//entrada, saida ou ajuste de estoque { tipo, quantidade, custoUnitario?, motivo? }
router.post("/:empresaId/produtos/:produtoId/movimentacoes", ...base, empresaAtivaMiddleware, permissaoMiddleware("estoque.movimentar"), produtoController.movimentar);

//historico de movimentacoes do produto
router.get("/:empresaId/produtos/:produtoId/movimentacoes", ...base, permissaoMiddleware("estoque.visualizar"), produtoController.listarMovimentacoes);


// ===================== VENDAS (PDV) =====================

//registrar venda { itens: [{ produtoId, quantidade }], formaPagamento, desconto?, valorRecebido? }
router.post("/:empresaId/vendas", ...base, empresaAtivaMiddleware, permissaoMiddleware("vendas.realizar"), vendaController.registrar);

//listar vendas (?inicio=&fim=&status=) — vendedor ve so as proprias
router.get("/:empresaId/vendas", ...base, permissaoMiddleware("vendas.visualizar"), vendaController.listar);

//buscar uma venda com os itens
router.get("/:empresaId/vendas/:vendaId", ...base, permissaoMiddleware("vendas.visualizar"), vendaController.buscar);

//cancelar venda { motivo } — devolve ao estoque
router.post("/:empresaId/vendas/:vendaId/cancelar", ...base, empresaAtivaMiddleware, permissaoMiddleware("vendas.cancelar"), vendaController.cancelar);


// ===================== FINANCEIRO =====================

//entradas e saidas do periodo: vendas e pagamentos da equipe entram sozinhos + lancamentos manuais
router.get("/:empresaId/financeiro", ...base, permissaoMiddleware("financeiro.visualizar"), financeiroController.listar);

//lancamento manual { tipo, categoria, descricao, valor, data }
router.post("/:empresaId/financeiro/lancamentos", ...base, empresaAtivaMiddleware, permissaoMiddleware("financeiro.visualizar"), financeiroController.lancar);

//excluir lancamento manual
router.delete("/:empresaId/financeiro/lancamentos/:lancamentoId", ...base, empresaAtivaMiddleware, permissaoMiddleware("financeiro.visualizar"), financeiroController.apagar);


// ===================== PLANO E ASSINATURA (Asaas) =====================

//planos disponiveis
router.get("/planos", authMiddleware, assinaturaController.listarPlanos);

//plano atual, assinatura e pagamentos da empresa (so o dono gerencia; quem ve os dados da empresa pode consultar)
router.get("/:empresaId/assinatura", ...base, permissaoMiddleware("dados.visualizar"), assinaturaController.consultar);

//assinar plano pago { planoId, formaPagamento } -> devolve o link da fatura (so o proprietario)
router.post("/:empresaId/assinatura", ...base, assinaturaController.assinar);

//cancelar assinatura (so o proprietario, pede a senha de novo)
router.delete("/:empresaId/assinatura", ...base, reauthMiddleware, assinaturaController.cancelar);


// Aceitar convite
router.post("/convites/aceitar", authMiddleware, conviteController.aceitar
);

//rota para recusar convite 


export default router; 