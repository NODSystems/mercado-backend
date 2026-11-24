import pool from "../config/database"
import { RowDataPacket, ResultSetHeader } from "../config/database";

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

    const [sessoes] = await pool.execute<RowDataPacket[]>(`SELECT * FROM sessions WHERE user_id = ?`,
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