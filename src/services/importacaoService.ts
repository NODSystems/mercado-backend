// Entrada de mercadoria em lote (nota fiscal do fornecedor).
// O front lê o XML da NF-e, o usuário confere item a item (produto que já
// existe ou produto novo) e manda tudo aqui. Grava numa transação só:
// ou entra a nota inteira, ou nada.
import type { ResultSetHeader } from "mysql2";
import { AppError } from "../config/AppError";
import pool from "../config/database";
import * as produtoDAO from "../dao/produtoDAO";
import * as permissaoDAO from "../dao/permissaoDAO";
import type { Unidade } from "../dao/produtoDAO";
import { normalizarCodigo, quantidadeValida } from "./produtoService";
import type { ErroCampo } from "../utils/validacao";

const UNIDADES: Unidade[] = ["UN", "KG", "L", "CX"];
const MAX_ITENS = 500;

function texto(v: unknown, max = 255): string {
    return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function numero(v: unknown): number {
    if (typeof v === "number") return v;
    if (typeof v !== "string" || !v.trim()) return NaN;
    return Number(v.replace(",", "."));
}

type ItemValidado =
    | { tipo: "existente"; produtoId: number; quantidade: number; custo: number | null }
    | {
        tipo: "novo";
        nome: string;
        codigoBarras: string | null;
        categoria: string | null;
        unidade: Unidade;
        precoVenda: number;
        quantidade: number;
        custo: number | null;
    };

export async function importarNota(empresaId: number, usuarioId: number, corpo: any) {
    const itensBrutos = Array.isArray(corpo?.itens) ? corpo.itens : null;
    if (!itensBrutos || itensBrutos.length === 0) {
        throw new AppError("Nenhum item para dar entrada.", 400);
    }
    if (itensBrutos.length > MAX_ITENS) {
        throw new AppError(`A nota pode ter até ${MAX_ITENS} itens.`, 400);
    }

    const numeroNota = texto(corpo?.numeroNota, 20);
    const fornecedor = texto(corpo?.fornecedor, 80);
    const motivo = ["Nota fiscal", numeroNota && `nº ${numeroNota}`, fornecedor && `- ${fornecedor}`]
        .filter(Boolean).join(" ").slice(0, 255);

    // ---------- Validação ----------
    const erros: ErroCampo[] = [];
    const itens: ItemValidado[] = [];
    const codigosNovos = new Set<string>();

    for (let i = 0; i < itensBrutos.length; i++) {
        const b = itensBrutos[i] ?? {};
        const linha = `itens[${i}]`;
        const quantidade = numero(b.quantidade);
        const custoBruto = b.custoUnitario;
        const custo = custoBruto === undefined || custoBruto === null || custoBruto === "" ? null : numero(custoBruto);

        if (custo !== null && (!Number.isFinite(custo) || custo < 0)) {
            erros.push({ campo: `${linha}.custoUnitario`, mensagem: `Item ${i + 1}: custo inválido` });
        }

        if (b.produtoId !== undefined && b.produtoId !== null) {
            const produtoId = Number(b.produtoId);
            if (!Number.isSafeInteger(produtoId) || produtoId <= 0) {
                erros.push({ campo: `${linha}.produtoId`, mensagem: `Item ${i + 1}: produto inválido` });
                continue;
            }
            if (!Number.isFinite(quantidade) || quantidade <= 0) {
                erros.push({ campo: `${linha}.quantidade`, mensagem: `Item ${i + 1}: quantidade inválida` });
                continue;
            }
            itens.push({ tipo: "existente", produtoId, quantidade, custo });
            continue;
        }

        const nome = texto(b.nome, 150);
        const unidade = String(b.unidade ?? "UN").toUpperCase() as Unidade;
        const precoVenda = numero(b.precoVenda);
        const codigo = normalizarCodigo(b.codigoBarras) || null;
        const categoria = texto(b.categoria, 80) || null;

        if (nome.length < 2) erros.push({ campo: `${linha}.nome`, mensagem: `Item ${i + 1}: informe o nome` });
        if (!UNIDADES.includes(unidade)) erros.push({ campo: `${linha}.unidade`, mensagem: `Item ${i + 1}: use UN, KG, L ou CX` });
        if (!Number.isFinite(precoVenda) || precoVenda <= 0) {
            erros.push({ campo: `${linha}.precoVenda`, mensagem: `Item ${i + 1} (${nome || "sem nome"}): informe o preço de venda` });
        }
        if (codigo && !/^\d{8,14}$/.test(codigo)) {
            erros.push({ campo: `${linha}.codigoBarras`, mensagem: `Item ${i + 1}: código de barras inválido` });
        }
        if (codigo && codigosNovos.has(codigo)) {
            erros.push({ campo: `${linha}.codigoBarras`, mensagem: `Item ${i + 1}: código repetido na nota` });
        }
        if (codigo) codigosNovos.add(codigo);
        if (!Number.isFinite(quantidade) || quantidade <= 0 || (UNIDADES.includes(unidade) && !quantidadeValida(quantidade, unidade))) {
            erros.push({ campo: `${linha}.quantidade`, mensagem: `Item ${i + 1}: quantidade inválida para ${unidade}` });
        }

        itens.push({
            tipo: "novo", nome, codigoBarras: codigo, categoria, unidade,
            precoVenda: Math.round(precoVenda * 100) / 100, quantidade, custo
        });
    }

    if (erros.length > 0) throw new AppError("Confira os itens destacados", 400, erros);

    // ---------- Permissões extras ----------
    const novos = itens.filter((i) => i.tipo === "novo");
    if (novos.length > 0 && !(await permissaoDAO.possuiPermissao(empresaId, usuarioId, "produtos.cadastrar"))) {
        throw new AppError("Você não tem permissão para cadastrar produtos novos. Vincule os itens a produtos existentes.", 403);
    }
    const lancarDespesa = corpo?.lancarDespesa === true;
    if (lancarDespesa && !(await permissaoDAO.possuiPermissao(empresaId, usuarioId, "financeiro.visualizar"))) {
        throw new AppError("Você não tem permissão para lançar no financeiro.", 403);
    }

    // Limite de produtos do plano
    if (novos.length > 0) {
        const limite = await produtoDAO.limiteDoPlano(empresaId);
        if (limite !== null) {
            const ativos = await produtoDAO.contarAtivos(empresaId);
            if (ativos + novos.length > limite) {
                throw new AppError(
                    `Seu plano permite até ${limite} produtos ativos (hoje: ${ativos}). Esta nota cadastraria ${novos.length} novos. Vincule itens a produtos existentes ou mude de plano.`,
                    409
                );
            }
        }
    }

    // ---------- Gravação ----------
    const conexao = await pool.getConnection();
    let criados = 0, atualizados = 0, total = 0;

    try {
        await conexao.beginTransaction();

        for (const item of itens) {
            let produtoId: number;

            if (item.tipo === "existente") {
                produtoId = item.produtoId;
                atualizados++;
            } else {
                // Código que já existe na loja: soma no produto existente
                const existente = item.codigoBarras ? await produtoDAO.buscarPorCodigo(empresaId, item.codigoBarras) : null;
                if (existente) {
                    produtoId = existente.id;
                    atualizados++;
                } else {
                    const [r] = await conexao.execute<ResultSetHeader>(
                        `INSERT INTO produtos
                         (empresa_id, nome, codigo_barras, categoria, unidade, preco_venda, preco_custo, estoque_atual, estoque_minimo)
                         VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0)`,
                        [empresaId, item.nome, item.codigoBarras, item.categoria, item.unidade, item.precoVenda, item.custo]
                    );
                    produtoId = r.insertId;
                    if (!item.codigoBarras) {
                        const doze = `2${String(produtoId).padStart(11, "0")}`;
                        await conexao.execute(`UPDATE produtos SET codigo_barras = ? WHERE id = ?`, [`${doze}${produtoDAO.digitoEan13(doze)}`, produtoId]);
                    }
                    criados++;
                }
            }

            const mov = await produtoDAO.movimentar(conexao, {
                empresaId, produtoId, tipo: "ENTRADA", quantidade: item.quantidade,
                custoUnitario: item.custo, motivo, usuarioId
            });

            if (!quantidadeValida(item.quantidade, mov.produto.unidade)) {
                throw new AppError(
                    `"${mov.produto.nome}" é vendido em ${mov.produto.unidade}: a quantidade ${item.quantidade} precisa ser inteira. Ajuste a quantidade por embalagem.`,
                    400
                );
            }

            if (item.custo !== null) {
                await conexao.execute(`UPDATE produtos SET preco_custo = ? WHERE id = ?`, [item.custo, produtoId]);
                total += item.custo * item.quantidade;
            }
        }

        total = Math.round(total * 100) / 100;
        if (lancarDespesa && total > 0) {
            await conexao.execute(
                `INSERT INTO lancamentos_financeiros (empresa_id, tipo, categoria, descricao, valor, data_lancamento, usuario_id)
                 VALUES (?, 'SAIDA', 'Fornecedores', ?, ?, CURDATE(), ?)`,
                [empresaId, motivo.slice(0, 150), total, usuarioId]
            );
        }

        await conexao.commit();
    } catch (erro: any) {
        await conexao.rollback();
        if (erro?.message === "PRODUTO_NAO_ENCONTRADO") {
            throw new AppError("Um dos produtos vinculados não existe mais. Recarregue a nota.", 404);
        }
        if (erro?.code === "ER_DUP_ENTRY") {
            throw new AppError("Dois itens tentaram cadastrar o mesmo código de barras.", 409);
        }
        throw erro;
    } finally {
        conexao.release();
    }

    return {
        mensagem: `Entrada da nota registrada: ${itens.length} itens (${criados} produtos novos, ${atualizados} já cadastrados).`,
        itens: itens.length,
        criados,
        atualizados,
        valorTotal: total,
        despesaLancada: lancarDespesa && total > 0
    };
}
