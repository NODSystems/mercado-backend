import pool from "../config/database";
import { RowDataPacket } from "mysql2/promise";

export type FormaPagamento = "DINHEIRO" | "PIX" | "DEBITO" | "CREDITO";

export interface Venda extends RowDataPacket {
    id: number;
    usuario_id: number | null;
    vendedor: string | null;
    subtotal: string;
    desconto: string;
    total: string;
    forma_pagamento: FormaPagamento;
    valor_recebido: string | null;
    troco: string | null;
    status: "CONCLUIDA" | "CANCELADA";
    motivo_cancelamento: string | null;
    cancelada_em: Date | null;
    data_criacao: Date;
}

export interface ItemVenda extends RowDataPacket {
    id: number;
    venda_id: number;
    produto_id: number | null;
    nome_produto: string;
    codigo_barras: string | null;
    unidade: string;
    quantidade: string;
    preco_unitario: string;
    subtotal: string;
}

const COLUNAS_VENDA = `v.id, v.usuario_id, u.nome AS vendedor, v.subtotal, v.desconto, v.total,
    v.forma_pagamento, v.valor_recebido, v.troco, v.status, v.motivo_cancelamento,
    v.cancelada_em, v.data_criacao`;

// Vendas do período (datas no fuso do sistema), com os itens de cada uma
export async function listar(
    empresaId: number,
    filtros: { inicio: string; fim: string; status?: string; usuarioId?: number }
): Promise<(Venda & { itens: ItemVenda[] })[]> {
    const condicoes = ["v.empresa_id = ?", "v.data_criacao >= ?", "v.data_criacao < DATE_ADD(?, INTERVAL 1 DAY)"];
    const params: (string | number)[] = [empresaId, filtros.inicio, filtros.fim];

    if (filtros.status) {
        condicoes.push("v.status = ?");
        params.push(filtros.status);
    }

    if (filtros.usuarioId) {
        condicoes.push("v.usuario_id = ?");
        params.push(filtros.usuarioId);
    }

    const [vendas] = await pool.execute<Venda[]>(
        `SELECT ${COLUNAS_VENDA}
         FROM vendas v
         LEFT JOIN usuarios u ON u.id = v.usuario_id
         WHERE ${condicoes.join(" AND ")}
         ORDER BY v.data_criacao DESC, v.id DESC
         LIMIT 5000`,
        params
    );

    if (vendas.length === 0) return [];

    const ids = vendas.map((v) => v.id);
    const [itens] = await pool.query<ItemVenda[]>(
        `SELECT id, venda_id, produto_id, nome_produto, codigo_barras, unidade,
                quantidade, preco_unitario, subtotal
         FROM itens_venda
         WHERE venda_id IN (?)
         ORDER BY id`,
        [ids]
    );

    const porVenda = new Map<number, ItemVenda[]>();
    for (const item of itens) {
        const lista = porVenda.get(item.venda_id) ?? [];
        lista.push(item);
        porVenda.set(item.venda_id, lista);
    }

    return vendas.map((v) => Object.assign(v, { itens: porVenda.get(v.id) ?? [] }));
}

export async function buscar(empresaId: number, vendaId: number) {
    const [vendas] = await pool.execute<Venda[]>(
        `SELECT ${COLUNAS_VENDA}
         FROM vendas v
         LEFT JOIN usuarios u ON u.id = v.usuario_id
         WHERE v.empresa_id = ? AND v.id = ?`,
        [empresaId, vendaId]
    );

    const venda = vendas[0];
    if (!venda) return null;

    const [itens] = await pool.execute<ItemVenda[]>(
        `SELECT id, venda_id, produto_id, nome_produto, codigo_barras, unidade,
                quantidade, preco_unitario, subtotal
         FROM itens_venda WHERE venda_id = ? ORDER BY id`,
        [vendaId]
    );

    return Object.assign(venda, { itens });
}
