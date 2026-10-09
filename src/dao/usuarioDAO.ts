
import pool from "../config/database";
import { RowDataPacket, ResultSetHeader } from "mysql2";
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
    return resultado;
}

export async function alterarSenha(senhaNova: string, id: number) {
    const [resultado] = await pool.execute<ResultSetHeader>(
        `update usuarios set senha = ? where id = ?`, [senhaNova, id]
    )

    return resultado
}