import pool from "../config/database";
import { ResultSetHeader, RowDataPacket } from "../config/database";
import { AppError } from "../config/AppError";

export type StatusFuncionario = "CONVIDADO" | "ATIVO" | "INATIVO";

export type TipoPagamento =
    "SALARIO" | "ADIANTAMENTO" | "BONUS" | "COMISSAO" | "OUTRO";

export interface Funcionario extends RowDataPacket {
    id: number;
    empresa_id: number;
    usuario_id: number | null;
    nome: string;
    email: string;
    telefone: string | null;
    cpf: string | null;
    salario: string | null;
    data_admissao: string | null;
    status: StatusFuncionario;
    cargo_id: number | null;
    cargo: string | null;
    convite_pendente_id: number | null;
    data_criacao: Date;
    data_atualizacao: Date | null;
}

export interface PagamentoFuncionario extends RowDataPacket {
    id: number;
    funcionario_id: number;
    tipo: TipoPagamento;
    valor: string;
    referencia: string | null;
    data_pagamento: string;
    metodo_pagamento: string | null;
    observacao: string | null;
    registrado_por: number;
    registrado_por_nome: string | null;
    data_criacao: Date;
}

// Consulta base: dados do funcionário + cargo + convite pendente.
// O cargo vem do vínculo (usuarios_empresas) para quem já aceitou e do
// convite mais recente para quem ainda está CONVIDADO.
const SELECT_FUNCIONARIO = `
    SELECT
        f.id,
        f.empresa_id,
        f.usuario_id,
        f.nome,
        f.email,
        f.telefone,
        f.cpf,
        f.salario,
        to_char(f.data_admissao, 'YYYY-MM-DD') AS data_admissao,
        f.status,
        COALESCE(ue.cargo_id, ultimo.cargo_id) AS cargo_id,
        c.nome AS cargo,
        (
            SELECT ce.id
            FROM convites_empresa ce
            WHERE ce.empresa_id = f.empresa_id
              AND ce.email = f.email
              AND ce.status = 'PENDENTE'
            ORDER BY ce.id DESC
            LIMIT 1
        ) AS convite_pendente_id,
        f.data_criacao,
        f.data_atualizacao
    FROM funcionarios f
    LEFT JOIN usuarios_empresas ue
        ON ue.usuario_id = f.usuario_id
       AND ue.empresa_id = f.empresa_id
    LEFT JOIN (
        SELECT ce.empresa_id, ce.email, ce.cargo_id
        FROM convites_empresa ce
        INNER JOIN (
            SELECT empresa_id, email, MAX(id) AS id
            FROM convites_empresa
            GROUP BY empresa_id, email
        ) mais_recente ON mais_recente.id = ce.id
    ) ultimo
        ON ultimo.empresa_id = f.empresa_id
       AND ultimo.email = f.email
    LEFT JOIN cargos c
        ON c.id = COALESCE(ue.cargo_id, ultimo.cargo_id)
`;

// Lista os funcionários da empresa (filtro opcional por status)
export async function listarPorEmpresa(
    empresaId: number,
    status?: StatusFuncionario
): Promise<Funcionario[]> {
    const params: (number | string)[] = [empresaId];
    let filtro = "";

    if (status) {
        filtro = " AND f.status = ?";
        params.push(status);
    }

    const [rows] = await pool.execute<Funcionario[]>(
        `${SELECT_FUNCIONARIO}
         WHERE f.empresa_id = ?${filtro}
         ORDER BY f.nome`,
        params
    );

    return rows;
}

// Busca um funcionário da empresa pelo ID
export async function buscarPorId(
    empresaId: number,
    funcionarioId: number
): Promise<Funcionario | null> {
    const [rows] = await pool.execute<Funcionario[]>(
        `${SELECT_FUNCIONARIO}
         WHERE f.empresa_id = ?
           AND f.id = ?
         LIMIT 1`,
        [empresaId, funcionarioId]
    );

    return rows[0] ?? null;
}

// Edita os dados cadastrais (não mexe em cargo nem status)
export async function editar(
    empresaId: number,
    funcionarioId: number,
    dados: {
        nome: string;
        telefone: string | null;
        cpf: string | null;
        salario: number | null;
        dataAdmissao: string | null;
    }
) {
    const [resultado] = await pool.execute<ResultSetHeader>(
        `UPDATE funcionarios
         SET nome = ?, telefone = ?, cpf = ?, salario = ?, data_admissao = ?
         WHERE id = ?
           AND empresa_id = ?`,
        [
            dados.nome,
            dados.telefone,
            dados.cpf,
            dados.salario,
            dados.dataAdmissao,
            funcionarioId,
            empresaId
        ]
    );

    return resultado;
}

// Muda o cargo. Para quem já entrou, altera o vínculo; para quem ainda
// está convidado, altera o convite pendente (vale quando ele aceitar).
export async function alterarCargo(
    funcionario: Funcionario,
    cargoId: number
) {
    if (funcionario.usuario_id !== null && funcionario.status !== "CONVIDADO") {
        await pool.execute(
            `UPDATE usuarios_empresas
             SET cargo_id = ?
             WHERE usuario_id = ?
               AND empresa_id = ?`,
            [cargoId, funcionario.usuario_id, funcionario.empresa_id]
        );
    }

    if (funcionario.convite_pendente_id !== null) {
        await pool.execute(
            `UPDATE convites_empresa
             SET cargo_id = ?
             WHERE id = ?`,
            [cargoId, funcionario.convite_pendente_id]
        );
    }
}

// Ativa ou inativa. Funcionário INATIVO perde o acesso à empresa
// (o empresaVinculadaMiddleware exige status ATIVO).
export async function alterarStatus(
    empresaId: number,
    funcionarioId: number,
    status: "ATIVO" | "INATIVO"
) {
    const [resultado] = await pool.execute<ResultSetHeader>(
        `UPDATE funcionarios
         SET status = ?
         WHERE id = ?
           AND empresa_id = ?`,
        [status, funcionarioId, empresaId]
    );

    return resultado;
}

// Remove o funcionário da empresa de vez: apaga o vínculo, cancela
// convites pendentes e apaga o cadastro. Quem tem pagamentos
// registrados não pode ser apagado (deve ser inativado).
export async function remover(funcionario: Funcionario) {
    const conexao = await pool.getConnection();

    try {
        await conexao.beginTransaction();

        const [pagamentos] = await conexao.execute<RowDataPacket[]>(
            `SELECT COUNT(*) AS total
             FROM pagamentos_funcionarios
             WHERE funcionario_id = ?`,
            [funcionario.id]
        );

        if (Number(pagamentos[0].total) > 0) {
            throw new AppError(
                "Este funcionário tem pagamentos registrados e não pode ser apagado. Inative-o para tirar o acesso.",
                409
            );
        }

        if (funcionario.usuario_id !== null) {
            await conexao.execute(
                `DELETE FROM usuarios_empresas
                 WHERE usuario_id = ?
                   AND empresa_id = ?
                   AND cargo <> 'PROPRIETARIO'`,
                [funcionario.usuario_id, funcionario.empresa_id]
            );
        }

        await conexao.execute(
            `UPDATE convites_empresa
             SET status = 'CANCELADO'
             WHERE empresa_id = ?
               AND email = ?
               AND status = 'PENDENTE'`,
            [funcionario.empresa_id, funcionario.email]
        );

        await conexao.execute(
            `DELETE FROM funcionarios
             WHERE id = ?
               AND empresa_id = ?`,
            [funcionario.id, funcionario.empresa_id]
        );

        await conexao.commit();

    } catch (erro) {
        await conexao.rollback();
        throw erro;

    } finally {
        conexao.release();
    }
}

// ---------------------------------------------------------------------
// Pagamentos
// ---------------------------------------------------------------------

export async function registrarPagamento(
    empresaId: number,
    funcionarioId: number,
    dados: {
        tipo: TipoPagamento;
        valor: number;
        referencia: string | null;
        dataPagamento: string;
        metodoPagamento: string | null;
        observacao: string | null;
    },
    registradoPor: number
): Promise<number> {
    const [resultado] = await pool.execute<ResultSetHeader>(
        `INSERT INTO pagamentos_funcionarios
         (empresa_id, funcionario_id, tipo, valor, referencia,
          data_pagamento, metodo_pagamento, observacao, registrado_por)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            empresaId,
            funcionarioId,
            dados.tipo,
            dados.valor,
            dados.referencia,
            dados.dataPagamento,
            dados.metodoPagamento,
            dados.observacao,
            registradoPor
        ]
    );

    return resultado.insertId;
}

export async function listarPagamentos(
    empresaId: number,
    funcionarioId: number
): Promise<PagamentoFuncionario[]> {
    const [rows] = await pool.execute<PagamentoFuncionario[]>(
        `SELECT
            pf.id,
            pf.funcionario_id,
            pf.tipo,
            pf.valor,
            pf.referencia,
            to_char(pf.data_pagamento, 'YYYY-MM-DD') AS data_pagamento,
            pf.metodo_pagamento,
            pf.observacao,
            pf.registrado_por,
            u.nome AS registrado_por_nome,
            pf.data_criacao
         FROM pagamentos_funcionarios pf
         LEFT JOIN usuarios u ON u.id = pf.registrado_por
         WHERE pf.empresa_id = ?
           AND pf.funcionario_id = ?
         ORDER BY pf.data_pagamento DESC, pf.id DESC`,
        [empresaId, funcionarioId]
    );

    return rows;
}

// Apaga um pagamento lançado por engano
export async function apagarPagamento(
    empresaId: number,
    funcionarioId: number,
    pagamentoId: number
) {
    const [resultado] = await pool.execute<ResultSetHeader>(
        `DELETE FROM pagamentos_funcionarios
         WHERE id = ?
           AND funcionario_id = ?
           AND empresa_id = ?`,
        [pagamentoId, funcionarioId, empresaId]
    );

    return resultado;
}
