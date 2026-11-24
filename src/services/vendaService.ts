import { RowDataPacket } from "../config/database";
import { AppError } from "../config/AppError";
import pool from "../config/database";
import * as produtoDAO from "../dao/produtoDAO";
import * as vendaDAO from "../dao/vendaDAO";
import type { FormaPagamento } from "../dao/vendaDAO";
import { quantidadeValida } from "./produtoService";

const FORMAS: FormaPagamento[] = ["DINHEIRO", "PIX", "DEBITO", "CREDITO"];
const centavos = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

function numero(valor: unknown): number {
    if (typeof valor === "number") return valor;
    if (typeof valor !== "string" || !valor.trim()) return NaN;
    return Number(valor.replace(",", "."));
}

function dataValida(valor: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
    const d = new Date(`${valor}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(valor);
}

function hojeISO(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Registra a venda: confere estoque e preços NO BACKEND (o preço que vale
// é o do cadastro, não o que veio da tela), baixa o estoque e grava tudo
// numa transação. Se qualquer item falhar, nada é gravado.
export async function registrar(empresaId: number, corpo: any, usuarioId: number) {
    if (!corpo || typeof corpo !== "object") throw new AppError("O corpo da requisição é obrigatório.", 400);

    const itensBrutos = corpo.itens;
    if (!Array.isArray(itensBrutos) || itensBrutos.length === 0) {
        throw new AppError("Adicione pelo menos um produto à venda.", 400, [{ campo: "itens", mensagem: "Venda sem itens" }]);
    }
    if (itensBrutos.length > 300) throw new AppError("Venda com itens demais (máximo 300).", 400);

    // Junta itens repetidos do mesmo produto
    const quantidades = new Map<number, number>();
    for (const item of itensBrutos) {
        const produtoId = Number(item?.produtoId);
        const quantidade = numero(item?.quantidade);
        if (!Number.isSafeInteger(produtoId) || produtoId <= 0 || !Number.isFinite(quantidade) || quantidade <= 0) {
            throw new AppError("Item da venda inválido.", 400, [{ campo: "itens", mensagem: "Cada item precisa de produtoId e quantidade maior que zero" }]);
        }
        quantidades.set(produtoId, Math.round(((quantidades.get(produtoId) ?? 0) + quantidade) * 1000) / 1000);
    }

    const forma = String(corpo.formaPagamento ?? "").toUpperCase() as FormaPagamento;
    if (!FORMAS.includes(forma)) {
        throw new AppError("Forma de pagamento inválida.", 400, [{ campo: "formaPagamento", mensagem: "Use DINHEIRO, PIX, DEBITO ou CREDITO" }]);
    }

    const desconto = corpo.desconto === undefined || corpo.desconto === null || corpo.desconto === "" ? 0 : numero(corpo.desconto);
    if (!Number.isFinite(desconto) || desconto < 0) {
        throw new AppError("Desconto inválido.", 400, [{ campo: "desconto", mensagem: "Desconto inválido" }]);
    }

    const conexao = await pool.getConnection();

    try {
        await conexao.beginTransaction();

        // Trava os produtos em ordem de ID (evita travamento entre duas vendas)
        const ids = [...quantidades.keys()].sort((a, b) => a - b);
        const [linhas] = await conexao.query<(produtoDAO.Produto & RowDataPacket)[]>(
            `SELECT id, nome, codigo_barras, unidade, preco_venda, estoque_atual, ativo
             FROM produtos WHERE empresa_id = ? AND id IN (?) ORDER BY id FOR UPDATE`,
            [empresaId, ids]
        );
        const produtos = new Map(linhas.map((p) => [p.id, p]));

        const itens: { produto: produtoDAO.Produto; quantidade: number; preco: number; subtotal: number }[] = [];
        const problemas: string[] = [];

        for (const id of ids) {
            const produto = produtos.get(id);
            const quantidade = quantidades.get(id)!;

            if (!produto) { problemas.push(`Produto ${id} não encontrado`); continue; }
            if (!produto.ativo) { problemas.push(`"${produto.nome}" está desativado`); continue; }
            if (!quantidadeValida(quantidade, produto.unidade)) {
                problemas.push(`Quantidade inválida para "${produto.nome}" (${produto.unidade === "UN" || produto.unidade === "CX" ? "use número inteiro" : "até 3 casas decimais"})`);
                continue;
            }
            if (Number(produto.estoque_atual) < quantidade) {
                problemas.push(`Estoque insuficiente de "${produto.nome}": há ${Number(produto.estoque_atual)}`);
                continue;
            }

            const preco = Number(produto.preco_venda);
            itens.push({ produto, quantidade, preco, subtotal: centavos(preco * quantidade) });
        }

        if (problemas.length > 0) {
            throw new AppError(problemas.join(". ") + ".", 409, problemas.map((m) => ({ campo: "itens", mensagem: m })));
        }

        const subtotal = centavos(itens.reduce((t, i) => t + i.subtotal, 0));
        if (desconto > subtotal) {
            throw new AppError("O desconto não pode ser maior que o total.", 400, [{ campo: "desconto", mensagem: "Desconto maior que o total" }]);
        }
        const total = centavos(subtotal - desconto);

        let valorRecebido: number | null = null;
        let troco: number | null = null;

        if (forma === "DINHEIRO") {
            valorRecebido = numero(corpo.valorRecebido);
            if (!Number.isFinite(valorRecebido) || valorRecebido < total) {
                throw new AppError("O valor recebido é menor que o total da venda.", 400, [{ campo: "valorRecebido", mensagem: "Valor recebido insuficiente" }]);
            }
            valorRecebido = centavos(valorRecebido);
            troco = centavos(valorRecebido - total);
        }

        const [resultado] = await conexao.execute<any>(
            `INSERT INTO vendas (empresa_id, usuario_id, subtotal, desconto, total,
                                 forma_pagamento, valor_recebido, troco)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [empresaId, usuarioId, subtotal, centavos(desconto), total, forma, valorRecebido, troco]
        );
        const vendaId: number = resultado.insertId;

        for (const item of itens) {
            await conexao.execute(
                `INSERT INTO itens_venda (venda_id, produto_id, nome_produto, codigo_barras, unidade,
                                          quantidade, preco_unitario, subtotal)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [vendaId, item.produto.id, item.produto.nome, item.produto.codigo_barras,
                 item.produto.unidade, item.quantidade, item.preco, item.subtotal]
            );

            await produtoDAO.movimentar(conexao, {
                empresaId,
                produtoId: item.produto.id,
                tipo: "VENDA",
                quantidade: -item.quantidade,
                motivo: `Venda #${vendaId}`,
                vendaId,
                usuarioId
            });
        }

        await conexao.commit();

        return vendaDAO.buscar(empresaId, vendaId);

    } catch (erro) {
        await conexao.rollback();
        throw erro;

    } finally {
        conexao.release();
    }
}

export async function listar(empresaId: number, query: any, usuarioId: number, verTodas: boolean) {
    const inicio = typeof query?.inicio === "string" && query.inicio ? query.inicio : hojeISO();
    const fim = typeof query?.fim === "string" && query.fim ? query.fim : inicio;

    if (!dataValida(inicio) || !dataValida(fim) || fim < inicio) {
        throw new AppError("Período inválido. Use inicio e fim no formato AAAA-MM-DD.", 400);
    }

    const status = typeof query?.status === "string" ? query.status.toUpperCase() : undefined;
    if (status && status !== "CONCLUIDA" && status !== "CANCELADA") {
        throw new AppError("Status inválido. Use CONCLUIDA ou CANCELADA.", 400);
    }

    // Quem não vê relatórios (ex.: vendedor) vê só as próprias vendas
    return vendaDAO.listar(empresaId, { inicio, fim, status, usuarioId: verTodas ? undefined : usuarioId });
}

export async function buscar(empresaId: number, vendaIdBruto: unknown, usuarioId: number, verTodas: boolean) {
    const vendaId = Number(vendaIdBruto);
    if (!Number.isSafeInteger(vendaId) || vendaId <= 0) throw new AppError("Venda inválida.", 400);

    const venda = await vendaDAO.buscar(empresaId, vendaId);
    if (!venda || (!verTodas && venda.usuario_id !== usuarioId)) throw new AppError("Venda não encontrada.", 404);

    return venda;
}

// Cancela e devolve os itens ao estoque
export async function cancelar(empresaId: number, vendaIdBruto: unknown, corpo: any, usuarioId: number) {
    const vendaId = Number(vendaIdBruto);
    if (!Number.isSafeInteger(vendaId) || vendaId <= 0) throw new AppError("Venda inválida.", 400);

    const motivo = typeof corpo?.motivo === "string" ? corpo.motivo.trim() : "";
    if (motivo.length < 3 || motivo.length > 255) {
        throw new AppError("Informe o motivo do cancelamento.", 400, [{ campo: "motivo", mensagem: "Entre 3 e 255 caracteres" }]);
    }

    const conexao = await pool.getConnection();

    try {
        await conexao.beginTransaction();

        const [vendas] = await conexao.execute<RowDataPacket[]>(
            `SELECT id, status FROM vendas WHERE empresa_id = ? AND id = ? FOR UPDATE`,
            [empresaId, vendaId]
        );

        if (!vendas[0]) throw new AppError("Venda não encontrada.", 404);
        if (vendas[0].status === "CANCELADA") throw new AppError("Esta venda já foi cancelada.", 409);

        const [itens] = await conexao.execute<RowDataPacket[]>(
            `SELECT produto_id, quantidade FROM itens_venda WHERE venda_id = ? AND produto_id IS NOT NULL ORDER BY produto_id`,
            [vendaId]
        );

        for (const item of itens) {
            await produtoDAO.movimentar(conexao, {
                empresaId,
                produtoId: item.produto_id,
                tipo: "CANCELAMENTO_VENDA",
                quantidade: Number(item.quantidade),
                motivo: `Cancelamento da venda #${vendaId}: ${motivo}`,
                vendaId,
                usuarioId
            });
        }

        await conexao.execute(
            `UPDATE vendas SET status = 'CANCELADA', cancelada_por = ?, cancelada_em = NOW(), motivo_cancelamento = ?
             WHERE id = ?`,
            [usuarioId, motivo, vendaId]
        );

        await conexao.commit();
        return vendaDAO.buscar(empresaId, vendaId);

    } catch (erro) {
        await conexao.rollback();
        throw erro;

    } finally {
        conexao.release();
    }
}
