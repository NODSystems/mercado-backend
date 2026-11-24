// Financeiro da empresa: junta o que o sistema já sabe sozinho
// (vendas concluídas e pagamentos de funcionários) com os lançamentos
// manuais (aluguel, energia, compra de mercadoria...).
import { RowDataPacket } from "../config/database";
import pool from "../config/database";
import { AppError } from "../config/AppError";

export type Movimento = {
    id: string;
    origem: "VENDAS" | "EQUIPE" | "MANUAL";
    lancamentoId: number | null;
    data: string; // AAAA-MM-DD
    tipo: "ENTRADA" | "SAIDA";
    categoria: string;
    descricao: string;
    valor: number;
};

const NOMES_PAGAMENTO_EQUIPE: Record<string, string> = {
    SALARIO: "Salário",
    ADIANTAMENTO: "Adiantamento",
    BONUS: "Bônus",
    COMISSAO: "Comissão",
    OUTRO: "Pagamento",
};

function dataValida(valor: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
    const d = new Date(`${valor}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(valor);
}

function hojeISO(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const iso = (d: Date | string) => (typeof d === "string" ? d.slice(0, 10) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);

export async function listar(empresaId: number, query: any) {
    const hoje = hojeISO();
    const inicio = typeof query?.inicio === "string" && query.inicio ? query.inicio : `${hoje.slice(0, 8)}01`;
    const fim = typeof query?.fim === "string" && query.fim ? query.fim : hoje;

    if (!dataValida(inicio) || !dataValida(fim) || fim < inicio) {
        throw new AppError("Período inválido. Use inicio e fim no formato AAAA-MM-DD.", 400);
    }

    const [vendas] = await pool.execute<RowDataPacket[]>(
        `SELECT CAST(data_criacao AS date) AS dia, COUNT(*) AS quantidade, SUM(total) AS total
         FROM vendas
         WHERE empresa_id = ? AND status = 'CONCLUIDA'
           AND data_criacao >= CAST(? AS date) AND data_criacao < CAST(? AS date) + 1
         GROUP BY CAST(data_criacao AS date)`,
        [empresaId, inicio, fim]
    );

    const [equipe] = await pool.execute<RowDataPacket[]>(
        `SELECT pf.id, pf.tipo, pf.valor, pf.data_pagamento, pf.referencia, f.nome
         FROM pagamentos_funcionarios pf
         INNER JOIN funcionarios f ON f.id = pf.funcionario_id
         WHERE pf.empresa_id = ? AND pf.data_pagamento BETWEEN ? AND ?`,
        [empresaId, inicio, fim]
    );

    const [manuais] = await pool.execute<RowDataPacket[]>(
        `SELECT id, tipo, categoria, descricao, valor, data_lancamento
         FROM lancamentos_financeiros
         WHERE empresa_id = ? AND data_lancamento BETWEEN ? AND ?`,
        [empresaId, inicio, fim]
    );

    const movimentos: Movimento[] = [
        ...vendas.map((v) => ({
            id: `vendas-${iso(v.dia)}`,
            origem: "VENDAS" as const,
            lancamentoId: null,
            data: iso(v.dia),
            tipo: "ENTRADA" as const,
            categoria: "Vendas",
            descricao: `Vendas do dia (${v.quantidade} ${Number(v.quantidade) === 1 ? "venda" : "vendas"})`,
            valor: Number(v.total),
        })),
        ...equipe.map((p) => ({
            id: `equipe-${p.id}`,
            origem: "EQUIPE" as const,
            lancamentoId: null,
            data: iso(p.data_pagamento),
            tipo: "SAIDA" as const,
            categoria: "Equipe",
            descricao: `${NOMES_PAGAMENTO_EQUIPE[p.tipo] ?? "Pagamento"} – ${p.nome}${p.referencia ? ` (${p.referencia.slice(5)}/${p.referencia.slice(0, 4)})` : ""}`,
            valor: Number(p.valor),
        })),
        ...manuais.map((m) => ({
            id: `manual-${m.id}`,
            origem: "MANUAL" as const,
            lancamentoId: m.id as number,
            data: iso(m.data_lancamento),
            tipo: m.tipo as "ENTRADA" | "SAIDA",
            categoria: m.categoria,
            descricao: m.descricao,
            valor: Number(m.valor),
        })),
    ].sort((a, b) => b.data.localeCompare(a.data) || a.id.localeCompare(b.id));

    return { inicio, fim, movimentos };
}

export async function lancar(empresaId: number, corpo: any, usuarioId: number) {
    const erros: { campo: string; mensagem: string }[] = [];

    const tipo = String(corpo?.tipo ?? "").toUpperCase();
    if (tipo !== "ENTRADA" && tipo !== "SAIDA") erros.push({ campo: "tipo", mensagem: "Use ENTRADA ou SAIDA" });

    const descricao = typeof corpo?.descricao === "string" ? corpo.descricao.trim() : "";
    if (descricao.length < 2 || descricao.length > 150) erros.push({ campo: "descricao", mensagem: "Informe a descrição (até 150 caracteres)" });

    const categoria = typeof corpo?.categoria === "string" ? corpo.categoria.trim() : "";
    if (categoria.length < 2 || categoria.length > 60) erros.push({ campo: "categoria", mensagem: "Informe a categoria" });

    const valor = typeof corpo?.valor === "string" ? Number(corpo.valor.replace(",", ".")) : Number(corpo?.valor);
    if (!Number.isFinite(valor) || valor <= 0 || valor > 9999999999) erros.push({ campo: "valor", mensagem: "Informe um valor maior que zero" });
    else if (Math.abs(valor * 100 - Math.round(valor * 100)) > 1e-6) erros.push({ campo: "valor", mensagem: "Use no máximo 2 casas decimais" });

    const data = typeof corpo?.data === "string" && corpo.data ? corpo.data : hojeISO();
    if (!dataValida(data)) erros.push({ campo: "data", mensagem: "Data inválida" });

    if (erros.length > 0) throw new AppError("Verifique os campos do lançamento.", 400, erros);

    const [resultado] = await pool.execute<any>(
        `INSERT INTO lancamentos_financeiros (empresa_id, tipo, categoria, descricao, valor, data_lancamento, usuario_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [empresaId, tipo, categoria, descricao, Math.round(valor * 100) / 100, data, usuarioId]
    );

    return { id: resultado.insertId as number };
}

export async function apagar(empresaId: number, idBruto: unknown) {
    const id = Number(idBruto);
    if (!Number.isSafeInteger(id) || id <= 0) throw new AppError("Lançamento inválido.", 400);

    const [resultado] = await pool.execute<any>(
        `DELETE FROM lancamentos_financeiros WHERE id = ? AND empresa_id = ?`,
        [id, empresaId]
    );

    if (resultado.affectedRows === 0) throw new AppError("Lançamento não encontrado.", 404);
}
