import pool from "../config/database";
import { PoolConnection, ResultSetHeader, RowDataPacket } from "../config/database";

export type Unidade = "UN" | "KG" | "L" | "CX";

export type TipoMovimentacao = "ENTRADA" | "SAIDA" | "AJUSTE" | "VENDA" | "CANCELAMENTO_VENDA";

export interface Produto extends RowDataPacket {
    id: number;
    empresa_id: number;
    nome: string;
    codigo_barras: string | null;
    categoria: string | null;
    unidade: Unidade;
    preco_venda: string;
    preco_custo: string | null;
    estoque_atual: string;
    estoque_minimo: string;
    ativo: number;
    data_criacao: Date;
    data_atualizacao: Date | null;
}

export interface DadosProduto {
    nome: string;
    codigoBarras: string | null;
    categoria: string | null;
    unidade: Unidade;
    precoVenda: number;
    precoCusto: number | null;
    estoqueMinimo: number;
}

const COLUNAS = `id, empresa_id, nome, codigo_barras, categoria, unidade,
    preco_venda, preco_custo, estoque_atual, estoque_minimo, ativo,
    data_criacao, data_atualizacao`;

// Lista produtos da empresa, com busca por nome, código ou categoria
export async function listar(
    empresaId: number,
    filtros: { busca?: string; incluirInativos?: boolean; somenteEstoqueBaixo?: boolean }
): Promise<Produto[]> {
    const condicoes = ["empresa_id = ?"];
    const params: (string | number)[] = [empresaId];

    if (!filtros.incluirInativos) {
        condicoes.push("ativo = 1");
    }

    if (filtros.busca) {
        condicoes.push("(nome ILIKE ? OR codigo_barras ILIKE ? OR categoria ILIKE ?)");
        const termo = `%${filtros.busca}%`;
        params.push(termo, `${filtros.busca}%`, termo);
    }

    if (filtros.somenteEstoqueBaixo) {
        condicoes.push("estoque_atual <= estoque_minimo");
    }

    const [rows] = await pool.execute<Produto[]>(
        `SELECT ${COLUNAS}
         FROM produtos
         WHERE ${condicoes.join(" AND ")}
         ORDER BY ativo DESC, nome
         LIMIT 1000`,
        params
    );

    return rows;
}

export async function buscarPorId(empresaId: number, produtoId: number): Promise<Produto | null> {
    const [rows] = await pool.execute<Produto[]>(
        `SELECT ${COLUNAS} FROM produtos WHERE empresa_id = ? AND id = ? LIMIT 1`,
        [empresaId, produtoId]
    );

    return rows[0] ?? null;
}

export async function buscarPorCodigo(empresaId: number, codigo: string): Promise<Produto | null> {
    const [rows] = await pool.execute<Produto[]>(
        `SELECT ${COLUNAS} FROM produtos WHERE empresa_id = ? AND codigo_barras = ? LIMIT 1`,
        [empresaId, codigo]
    );

    return rows[0] ?? null;
}

export async function contarAtivos(empresaId: number): Promise<number> {
    const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT COUNT(*) AS total FROM produtos WHERE empresa_id = ? AND ativo = 1`,
        [empresaId]
    );

    return Number(rows[0].total);
}

export async function limiteDoPlano(empresaId: number): Promise<number | null> {
    const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT p.limite_produtos
         FROM empresas e
         INNER JOIN planos p ON p.id = e.plano_id
         WHERE e.id = ?`,
        [empresaId]
    );

    const limite = rows[0]?.limite_produtos;
    return limite === null || limite === undefined ? null : Number(limite);
}

// Dígito verificador do EAN-13
function digitoEan13(doze: string): number {
    const soma = doze
        .split("")
        .reduce((total, d, i) => total + Number(d) * (i % 2 === 0 ? 1 : 3), 0);

    return (10 - (soma % 10)) % 10;
}

// Cria o produto com o estoque inicial (registrado no histórico).
// Sem código de barras, gera um EAN-13 interno: 2 + ID com 11 dígitos +
// dígito verificador. Códigos começando com 2 são reservados para uso
// interno da loja, então nunca colidem com produtos de fábrica.
export async function criar(
    empresaId: number,
    dados: DadosProduto,
    estoqueInicial: number,
    usuarioId: number
): Promise<number> {
    const conexao = await pool.getConnection();

    try {
        await conexao.beginTransaction();

        const [resultado] = await conexao.execute<ResultSetHeader>(
            `INSERT INTO produtos
             (empresa_id, nome, codigo_barras, categoria, unidade,
              preco_venda, preco_custo, estoque_atual, estoque_minimo)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                empresaId,
                dados.nome,
                dados.codigoBarras,
                dados.categoria,
                dados.unidade,
                dados.precoVenda,
                dados.precoCusto,
                estoqueInicial,
                dados.estoqueMinimo
            ]
        );

        const produtoId = resultado.insertId;

        if (!dados.codigoBarras) {
            const doze = `2${String(produtoId).padStart(11, "0")}`;
            await conexao.execute(
                `UPDATE produtos SET codigo_barras = ? WHERE id = ?`,
                [`${doze}${digitoEan13(doze)}`, produtoId]
            );
        }

        if (estoqueInicial > 0) {
            await conexao.execute(
                `INSERT INTO movimentacoes_estoque
                 (empresa_id, produto_id, tipo, quantidade, estoque_anterior,
                  estoque_posterior, custo_unitario, motivo, usuario_id)
                 VALUES (?, ?, 'ENTRADA', ?, 0, ?, ?, 'Estoque inicial', ?)`,
                [empresaId, produtoId, estoqueInicial, estoqueInicial, dados.precoCusto, usuarioId]
            );
        }

        await conexao.commit();
        return produtoId;

    } catch (erro) {
        await conexao.rollback();
        throw erro;

    } finally {
        conexao.release();
    }
}

// Edita os dados do produto. O estoque NÃO muda aqui: só por movimentação,
// para tudo ficar registrado no histórico.
export async function editar(empresaId: number, produtoId: number, dados: DadosProduto) {
    const [resultado] = await pool.execute<ResultSetHeader>(
        `UPDATE produtos
         SET nome = ?, codigo_barras = ?, categoria = ?, unidade = ?,
             preco_venda = ?, preco_custo = ?, estoque_minimo = ?
         WHERE empresa_id = ? AND id = ?`,
        [
            dados.nome,
            dados.codigoBarras,
            dados.categoria,
            dados.unidade,
            dados.precoVenda,
            dados.precoCusto,
            dados.estoqueMinimo,
            empresaId,
            produtoId
        ]
    );

    return resultado;
}

export async function alterarAtivo(empresaId: number, produtoId: number, ativo: boolean) {
    const [resultado] = await pool.execute<ResultSetHeader>(
        `UPDATE produtos SET ativo = ? WHERE empresa_id = ? AND id = ?`,
        [ativo ? 1 : 0, empresaId, produtoId]
    );

    return resultado;
}

// Produto que já foi vendido não é apagado (as vendas apontam para ele):
// nesse caso a função devolve false e o service desativa em vez de apagar.
export async function apagarSeNuncaVendido(empresaId: number, produtoId: number): Promise<boolean> {
    const [vendas] = await pool.execute<RowDataPacket[]>(
        `SELECT 1 FROM itens_venda WHERE produto_id = ? LIMIT 1`,
        [produtoId]
    );

    if (vendas.length > 0) return false;

    await pool.execute(`DELETE FROM produtos WHERE empresa_id = ? AND id = ?`, [empresaId, produtoId]);
    return true;
}

// ---------------------------------------------------------------------
// Movimentações de estoque
// ---------------------------------------------------------------------

// Aplica uma movimentação com o produto travado (FOR UPDATE), para duas
// vendas ao mesmo tempo não lerem o mesmo estoque. Usada pelas rotas de
// estoque e pela venda (que passa a própria conexão/transação).
export async function movimentar(
    conexao: PoolConnection,
    params: {
        empresaId: number;
        produtoId: number;
        tipo: TipoMovimentacao;
        // ENTRADA/SAIDA/VENDA...: quanto somar (negativo subtrai)
        // AJUSTE: o novo saldo (contagem física)
        quantidade: number;
        custoUnitario?: number | null;
        motivo?: string | null;
        vendaId?: number | null;
        usuarioId: number;
        permitirNegativo?: boolean;
    }
): Promise<{ anterior: number; posterior: number; produto: Produto }> {
    const [linhas] = await conexao.execute<Produto[]>(
        `SELECT ${COLUNAS} FROM produtos WHERE empresa_id = ? AND id = ? FOR UPDATE`,
        [params.empresaId, params.produtoId]
    );

    const produto = linhas[0];

    if (!produto) {
        throw Object.assign(new Error("PRODUTO_NAO_ENCONTRADO"), { produtoId: params.produtoId });
    }

    const anterior = Number(produto.estoque_atual);
    const posterior = params.tipo === "AJUSTE"
        ? params.quantidade
        : Math.round((anterior + params.quantidade) * 1000) / 1000;

    if (posterior < 0 && !params.permitirNegativo) {
        throw Object.assign(new Error("ESTOQUE_INSUFICIENTE"), { produto, disponivel: anterior });
    }

    const variacao = Math.round((posterior - anterior) * 1000) / 1000;

    await conexao.execute(
        `UPDATE produtos SET estoque_atual = ? WHERE id = ?`,
        [posterior, params.produtoId]
    );

    await conexao.execute(
        `INSERT INTO movimentacoes_estoque
         (empresa_id, produto_id, tipo, quantidade, estoque_anterior, estoque_posterior,
          custo_unitario, motivo, venda_id, usuario_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            params.empresaId,
            params.produtoId,
            params.tipo,
            variacao,
            anterior,
            posterior,
            params.custoUnitario ?? null,
            params.motivo ?? null,
            params.vendaId ?? null,
            params.usuarioId
        ]
    );

    return { anterior, posterior, produto };
}

export interface Movimentacao extends RowDataPacket {
    id: number;
    tipo: TipoMovimentacao;
    quantidade: string;
    estoque_anterior: string;
    estoque_posterior: string;
    custo_unitario: string | null;
    motivo: string | null;
    venda_id: number | null;
    usuario_nome: string | null;
    data_criacao: Date;
}

export async function listarMovimentacoes(empresaId: number, produtoId: number): Promise<Movimentacao[]> {
    const [rows] = await pool.execute<Movimentacao[]>(
        `SELECT m.id, m.tipo, m.quantidade, m.estoque_anterior, m.estoque_posterior,
                m.custo_unitario, m.motivo, m.venda_id, u.nome AS usuario_nome, m.data_criacao
         FROM movimentacoes_estoque m
         LEFT JOIN usuarios u ON u.id = m.usuario_id
         WHERE m.empresa_id = ? AND m.produto_id = ?
         ORDER BY m.data_criacao DESC, m.id DESC
         LIMIT 200`,
        [empresaId, produtoId]
    );

    return rows;
}
