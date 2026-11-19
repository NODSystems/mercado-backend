import pool from "../config/database";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import { AppError } from "../config/AppError";

interface Convite extends RowDataPacket {
    id: number;
    empresa_id: number;
    nome: string;
    email: string;
    telefone: string | null;
    cargo_id: number;
    status: string;
    expira_em: Date;
}


// Cria o convite e prepara o cadastro do funcionário como CONVIDADO.
// Se o funcionário já existir (convite anterior expirado/cancelado ou
// funcionário inativo), reaproveita o registro em vez de duplicar.
export async function criar(
    empresaId: number,
    nome: string,
    email: string,
    telefone: string | null,
    cargoId: number,
    tokenHash: string,
    convidadoPor: number,
    expiraEm: Date
): Promise<number> {
    const conexao = await pool.getConnection();

    try {
        await conexao.beginTransaction();

        // Bloqueia o cadastro existente (se houver) durante o convite
        const [funcionarios] = await conexao.execute<RowDataPacket[]>(
            `SELECT id, status
             FROM funcionarios
             WHERE empresa_id = ?
               AND email = ?
             LIMIT 1
             FOR UPDATE`,
            [empresaId, email]
        );

        const funcionarioExistente = funcionarios[0];

        if (funcionarioExistente?.status === "ATIVO") {
            throw new AppError(
                "Esta pessoa já é funcionária ativa da empresa.",
                409
            );
        }

        if (funcionarioExistente) {
            // Reaproveita o cadastro, voltando para CONVIDADO
            await conexao.execute<ResultSetHeader>(
                `UPDATE funcionarios
                 SET nome = ?, telefone = ?, status = 'CONVIDADO'
                 WHERE id = ?`,
                [nome, telefone, funcionarioExistente.id]
            );
        } else {
            // Cria o funcionário como convidado
            await conexao.execute<ResultSetHeader>(
                `INSERT INTO funcionarios
                (empresa_id, nome, email, telefone, status)
                VALUES (?, ?, ?, ?, 'CONVIDADO')`,
                [empresaId, nome, email, telefone]
            );
        }

        // Marca como EXPIRADO os convites pendentes que já venceram
        await conexao.execute<ResultSetHeader>(
            `UPDATE convites_empresa
             SET status = 'EXPIRADO'
             WHERE empresa_id = ?
               AND email = ?
               AND status = 'PENDENTE'
               AND expira_em <= NOW()`,
            [empresaId, email]
        );

        // Registra o convite
        const [resultado] = await conexao.execute<ResultSetHeader>(
            `INSERT INTO convites_empresa
            (empresa_id, nome, email, telefone, cargo_id,
             token_hash, convidado_por, expira_em)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                empresaId,
                nome,
                email,
                telefone,
                cargoId,
                tokenHash,
                convidadoPor,
                expiraEm
            ]
        );

        await conexao.commit();

        return resultado.insertId;

    } catch (erro: any) {
        await conexao.rollback();

        // Dois convites simultâneos para o mesmo e-mail
        if (erro?.code === "ER_DUP_ENTRY") {
            throw new AppError(
                "Já existe um convite em andamento para este e-mail.",
                409
            );
        }

        throw erro;

    } finally {
        conexao.release();
    }
}

// Cancela um convite pendente (ex.: quando o e-mail não pôde ser enviado)
export async function cancelar(conviteId: number) {
    const [resultado] = await pool.execute<ResultSetHeader>(
        `UPDATE convites_empresa
         SET status = 'CANCELADO'
         WHERE id = ?
           AND status = 'PENDENTE'`,
        [conviteId]
    );

    return resultado;
}

export async function buscarPorToken(tokenHash: string): Promise<Convite | null> {
    const [rows] = await pool.execute<Convite[]>(
        `SELECT *
         FROM convites_empresa
         WHERE token_hash = ?
         LIMIT 1`,
        [tokenHash]
    );

    return rows[0] || null;
}

export async function buscarPendentePorEmail(empresaId: number, email: string): Promise<Convite | null> {
    const [rows] = await pool.execute<Convite[]>(
        `SELECT *
         FROM convites_empresa
         WHERE empresa_id = ?
           AND email = ?
           AND status = 'PENDENTE'
           AND expira_em > NOW()
         LIMIT 1`,
        [empresaId, email]
    );

    return rows[0] || null;
}

export async function aceitar(
    conviteId: number,
    empresaId: number,
    usuarioId: number,
    email: string
): Promise<boolean> {
    const conexao = await pool.getConnection();

    try {
        await conexao.beginTransaction();

        // Bloqueia e verifica o convite
        const [convites] = await conexao.execute<Convite[]>(
            `SELECT *
             FROM convites_empresa
             WHERE id = ?
               AND empresa_id = ?
               AND email = ?
               AND status = 'PENDENTE'
               AND expira_em > NOW()
             LIMIT 1
             FOR UPDATE`,
            [conviteId, empresaId, email]
        );

        if (convites.length === 0) {
            await conexao.rollback();
            return false;
        }

        const convite = convites[0];

        // Verifica se a empresa continua ativa
        const [empresas] = await conexao.execute<RowDataPacket[]>(
            `SELECT id
             FROM empresas
             WHERE id = ?
               AND status = 'ATIVA'
             LIMIT 1
             FOR UPDATE`,
            [empresaId]
        );

        if (empresas.length === 0) {
            await conexao.rollback();
            return false;
        }

        // Verifica se o cargo é global ou pertence à empresa
        const [cargos] = await conexao.execute<RowDataPacket[]>(
            `SELECT id
             FROM cargos
             WHERE id = ?
               AND (empresa_id IS NULL OR empresa_id = ?)
             LIMIT 1
             FOR UPDATE`,
            [convite.cargo_id, empresaId]
        );

        if (cargos.length === 0) {
            await conexao.rollback();
            return false;
        }

        // Verifica se o usuário já possui vínculo
        const [vinculos] = await conexao.execute<RowDataPacket[]>(
            `SELECT id
             FROM usuarios_empresas
             WHERE usuario_id = ?
               AND empresa_id = ?
             LIMIT 1`,
            [usuarioId, empresaId]
        );

        if (vinculos.length > 0) {
            await conexao.rollback();
            return false;
        }

        // Cria o vínculo do usuário com a empresa
        await conexao.execute<ResultSetHeader>(
            `INSERT INTO usuarios_empresas
            (usuario_id, empresa_id, cargo, cargo_id)
            VALUES (?, ?, 'FUNCIONARIO', ?)`,
            [usuarioId, empresaId, convite.cargo_id]
        );

        // Atualiza o funcionário
        const [funcionario] = await conexao.execute<ResultSetHeader>(
            `UPDATE funcionarios
             SET usuario_id = ?, status = 'ATIVO'
             WHERE empresa_id = ?
               AND email = ?
               AND status = 'CONVIDADO'`,
            [usuarioId, empresaId, email]
        );

        if (funcionario.affectedRows !== 1) {
            throw new Error("Cadastro do funcionário não encontrado.");
        }

        // Marca o convite como aceito
        await conexao.execute<ResultSetHeader>(
            `UPDATE convites_empresa
             SET status = 'ACEITO', data_aceite = NOW()
             WHERE id = ?`,
            [conviteId]
        );

        await conexao.commit();
        return true;

    } catch (erro) {
        await conexao.rollback();
        throw erro;

    } finally {
        conexao.release();
    }
}

export async function buscarPorId(conviteId: number) {
    const [rows] = await pool.execute<Convite[]>(
        `SELECT *
         FROM convites_empresa
         WHERE id = ?
         LIMIT 1`,
        [conviteId]
    );

    return rows[0] ?? null;
}

export async function contarPendentesPorEmpresa(
    empresaId: number
): Promise<number> {
    const [resultado] = await pool.execute<RowDataPacket[]>(
        `SELECT COUNT(*) AS total
         FROM convites_empresa
         WHERE empresa_id = ?
         AND status = 'PENDENTE'`,
        [empresaId]
    );

    return Number(resultado[0].total);
}


export async function atualizarStatus(
    conviteId: number, status: "PENDENTE" | "ACEITO" | "EXPIRADO" | "CANCELADO"): Promise<void> {
    await pool.execute(
        `UPDATE convites_empresa
         SET status = ?
         WHERE id = ?`,
        [status, conviteId]
    );
}