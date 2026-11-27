import pool from "../config/database"
import { RowDataPacket, ResultSetHeader } from "mysql2";

export async function criar(id: string, userId: number, expiresAt: Date, userAgent?: string) {
    const [resultado] = await pool.execute(
        `INSERT INTO sessions
            (id, user_id, expires_at, user_agent)
         VALUES (?, ?, ?, ?)`,
        [
            id,
            userId,
            expiresAt,
            userAgent ?? null
        ]
    );

    return resultado;
}

export async function buscarPorId(id: string, userId: number) {
    const [rows] = await pool.execute(
        `
        SELECT
            id,
            user_id,
            expires_at,
            revoked_at
        FROM sessions
        WHERE id = ?
          AND user_id = ?
        `,
        [id, userId]
    );

    return rows as any[];
}

export async function revogar(id: string, userId: number) {

    const [resultado] = await pool.execute<ResultSetHeader>(
        `
       UPDATE sessions
       SET revoked_at = NOW()
       WHERE id = ?
       AND user_id = ?
       AND revoked_at IS NULL
        `,
        [id, userId]
    );

    return resultado
}

export async function revogarTodas(userId: number) {

    const [resultado] = await pool.execute<ResultSetHeader>(
        `
        UPDATE sessions
        SET revoked_at = NOW()
        WHERE user_id = ?
        AND revoked_at IS NULL
        `,
        [userId]
    );

    return resultado
}

export async function listar(userId: number) {

    const [sessoes] = await pool.execute<RowDataPacket[]>(
        `SELECT id, created_at, expires_at, revoked_at, user_agent
         FROM sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
        [userId]
    );

    return sessoes;
}

export async function apagar(id: string, userId: number) {
    const [resultado] = await pool.execute<ResultSetHeader>(
        `
        DELETE FROM sessions
        WHERE id = ?
          AND user_id = ?
        `,
        [id, userId]
    );

    return resultado;
}
// Encerra todas as sessões do usuário, menos a atual
export async function revogarOutras(userId: number, sessaoAtual: string) {
    const [resultado] = await pool.execute<ResultSetHeader>(
        `UPDATE sessions SET revoked_at = NOW()
         WHERE user_id = ? AND id <> ? AND revoked_at IS NULL`,
        [userId, sessaoAtual]
    );
    return resultado;
}

// Apaga do histórico as sessões já encerradas ou vencidas
export async function apagarEncerradas(userId: number) {
    const [resultado] = await pool.execute<ResultSetHeader>(
        `DELETE FROM sessions
         WHERE user_id = ? AND (revoked_at IS NOT NULL OR expires_at < NOW())`,
        [userId]
    );
    return resultado;
}
