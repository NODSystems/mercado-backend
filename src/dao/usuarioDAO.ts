
import pool from "../config/database";
import { RowDataPacket, ResultSetHeader } from "../config/database";
import { Usuario } from "../models/usuario";

export async function criar(nome: string, email: string, senha: string) {
    const [resultado] = await pool.execute<ResultSetHeader>(
        `INSERT INTO usuarios (nome, email, senha) VALUES (?, ?, ?)`,
        [nome, email, senha]
    );

    return resultado;
}

export async function buscarPorEmail(email: string, id?: number): Promise<Usuario | null> {

    let sql = `SELECT * FROM usuarios WHERE email = ?`;

    const params: any[] = [email];

    if (id !== undefined) {
        sql += ` AND id != ?`;
        params.push(id);
    }

    sql += ` LIMIT 1`;

    const [rows] = await pool.execute<RowDataPacket[]>(
        sql,
        params
    );

    if (rows.length === 0) {
        return null;
    }

    return new Usuario(rows[0]);
}

export async function login(email: string): Promise<Usuario[]> {
    const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT * FROM usuarios WHERE email = ? LIMIT 1`,
        [email]
    );

    return rows.map((row) => new Usuario(row));
}

export async function me(id: number): Promise<Usuario[]> {
    const [rows] = await pool.execute<RowDataPacket[]>(
        `
        SELECT *
        FROM usuarios
        WHERE id = ?
        LIMIT 1
        `,
        [id]
    );

    return rows.map((row) => new Usuario(row));
}

export async function editar(nome: string, id: number) {
    const [resultado] = await pool.execute<ResultSetHeader>(
        "UPDATE usuarios SET nome = ? WHERE id = ?",
        [nome, id]
    );

    return resultado;
}

//alterar senha deslogando as sessoes que nao sao as atuais
export async function alterarSenha(
    senhaNova: string,
    id: number,
    sessionId: string
) {
    const conexao = await pool.getConnection();

    try {
        await conexao.beginTransaction();

        const [resultado] = await conexao.execute<ResultSetHeader>(
            `UPDATE usuarios
             SET senha = ?
             WHERE id = ?`,
            [senhaNova, id]
        );

        if (resultado.affectedRows === 0) {
            throw new Error("Não foi possível alterar a senha");
        }

        await conexao.execute(
            `UPDATE sessions
             SET revoked_at = NOW()
             WHERE user_id = ?
             AND id <> ?
             AND revoked_at IS NULL`,
            [id, sessionId]
        );

        await conexao.commit();

        return resultado;

    } catch (error) {
        await conexao.rollback();
        throw error;

    } finally {
        conexao.release();
    }
}

export async function buscarStatus(id: number) {
    const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT status FROM usuarios WHERE id = ? LIMIT 1`,
        [id]
    );

    return rows[0] ?? null;
}