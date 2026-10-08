import pool from "../config/database"
import { RowDataPacket, ResultSetHeader } from "mysql2";

export async function criar(
    id: string,
    userId: number,
    expiresAt: Date,
    userAgent?: string
) {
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

export async function buscarPorId(id: string) {

    const [rows] = await pool.execute(
        `
        SELECT
            id,
            user_id,
            expires_at,
            revoked_at
        FROM sessions
        WHERE id = ?
        `,
        [id]
    );

    return rows as any[];
}

export async function revogar(id: string) {

    await pool.execute(
        `
        UPDATE sessions
        SET revoked_at = NOW()
        WHERE id = ?
        `,
        [id]
    );
}

export async function revogarTodas(userId: number) {

    await pool.execute(
        `
        UPDATE sessions
        SET revoked_at = NOW()
        WHERE user_id = ?
        AND revoked_at IS NULL
        `,
        [userId]
    );
}

export async function listar(userId: number) {

    const [sessoes] = await pool.execute<RowDataPacket[]>(`SELECT * FROM sessions WHERE user_id = ?`,
        [userId]
    );

    return sessoes;
}