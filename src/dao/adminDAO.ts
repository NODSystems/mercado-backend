import pool from "../config/database";
import { ResultSetHeader, RowDataPacket } from "../config/database";

interface DadosPlano {
    nome: string;
    slug: string;
    preco: number;
    limite_usuarios: number;
    limite_produtos: number | null;
}

interface Plano extends RowDataPacket {
    id: number;
    nome: string;
    slug: string;
    preco: string;
    limite_usuarios: number;
    limite_produtos: number | null;
    ativo: number;
    data_criacao: Date;
}

export async function criarPlano(dados: DadosPlano) {

    const [resultado] = await pool.execute<ResultSetHeader>(
        `INSERT INTO planos (
            nome,
            slug,
            preco,
            limite_usuarios,
            limite_produtos
        ) VALUES (?, ?, ?, ?, ?)`,
        [
            dados.nome,
            dados.slug,
            dados.preco,
            dados.limite_usuarios,
            dados.limite_produtos
        ]
    );

    return resultado;
}

export async function listarPlanos() {
    const [resultado] = await pool.execute<Plano[]>(
        `SELECT
            id,
            nome,
            slug,
            preco,
            limite_usuarios,
            limite_produtos,
            ativo,
            data_criacao
        FROM planos
        ORDER BY id ASC`
    );

    return resultado;
}

export async function buscarPlanoPorId(id: number) {

    const [resultado] = await pool.execute<Plano[]>(
        `SELECT
            id,
            nome,
            slug,
            preco,
            limite_usuarios,
            limite_produtos,
            ativo,
            data_criacao
        FROM planos
        WHERE id = ?
        LIMIT 1`,
        [id]
    );

    return resultado[0] ?? null;
}

interface DadosEdicaoPlano {
    nome: string;
    slug: string;
    preco: number;
    limite_usuarios: number;
    limite_produtos: number | null;
}

export async function editarPlano(id: number, dados: DadosEdicaoPlano) {

    const [resultado] = await pool.execute<ResultSetHeader>(
        `UPDATE planos
         SET
            nome = ?,
            slug = ?,
            preco = ?,
            limite_usuarios = ?,
            limite_produtos = ?
         WHERE id = ?`,
        [
            dados.nome,
            dados.slug,
            dados.preco,
            dados.limite_usuarios,
            dados.limite_produtos,
            id
        ]
    );

    return resultado;
}


export async function alterarStatusPlano(id: number, ativo: boolean) {
    await pool.execute(
        `UPDATE planos SET ativo = ? WHERE id = ?`,
        [ativo ? 1 : 0, id]
    );
}