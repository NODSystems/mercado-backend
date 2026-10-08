
import pool from "../config/database";
import { ResultSetHeader, RowDataPacket } from "mysql2";

export async function salvarToken(
    usuarioId: number,
    tokenHash: string
) {
    // O token será válido por 30 minutos
    const expiraEm = new Date(Date.now() + 30 * 60 * 1000);

    const [resultado] = await pool.execute<ResultSetHeader>(
        `INSERT INTO verificacao_email
         (usuario_id, token_hash, expira_em)
         VALUES (?, ?, ?)`,
        [usuarioId, tokenHash, expiraEm]
    );

    return resultado;
}

export async function buscarToken(tokenHash: string) {
    const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT usuario_id, expira_em
         FROM verificacao_email
         WHERE token_hash = ?
         LIMIT 1`,
        [tokenHash]
    );

    return rows[0] || null;
}

export async function confirmarEmail(tokenHash: string) {
    const conexao = await pool.getConnection();

    try {
        await conexao.beginTransaction();

        const [resultado] = await conexao.execute<ResultSetHeader>(
            `UPDATE usuarios u
             INNER JOIN verificacao_email v
                 ON v.usuario_id = u.id
             SET u.email_verificado = TRUE
             WHERE v.token_hash = ?
               AND v.expira_em > NOW()
               AND u.email_verificado = FALSE`,
            [tokenHash]
        );

        if (resultado.affectedRows !== 1) {
            await conexao.rollback();
            return false;
        }

        await conexao.execute(
            `DELETE FROM verificacao_email
             WHERE token_hash = ?`,
            [tokenHash]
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

