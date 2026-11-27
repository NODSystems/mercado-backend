// Tokens do "esqueci minha senha": só o hash SHA-256 fica no banco.
import pool from "../config/database";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

export const VALIDADE_MINUTOS = 30;

export async function salvarToken(usuarioId: number, tokenHash: string) {
    const [r] = await pool.execute<ResultSetHeader>(
        `INSERT INTO recuperacao_senha (usuario_id, token_hash, expira_em)
         VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
        [usuarioId, tokenHash, VALIDADE_MINUTOS]
    );
    return r;
}

// Invalida os links anteriores: só o mais novo funciona
export async function apagarDoUsuario(usuarioId: number) {
    await pool.execute(`DELETE FROM recuperacao_senha WHERE usuario_id = ? AND usado_em IS NULL`, [usuarioId]);
}

export async function segundosDesdeUltimo(usuarioId: number): Promise<number | null> {
    const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT TIMESTAMPDIFF(SECOND, MAX(criado_em), NOW()) AS segundos
         FROM recuperacao_senha WHERE usuario_id = ?`,
        [usuarioId]
    );
    const s = rows[0]?.segundos;
    return s === null || s === undefined ? null : Number(s);
}

// Troca a senha numa transação: confere o token (válido e não usado),
// grava a senha nova, marca o token como usado, confirma o e-mail
// (a pessoa provou que acessa a caixa) e derruba todas as sessões.
export async function redefinir(tokenHash: string, senhaHash: string): Promise<boolean> {
    const conexao = await pool.getConnection();
    try {
        await conexao.beginTransaction();

        const [rows] = await conexao.execute<RowDataPacket[]>(
            `SELECT id, usuario_id FROM recuperacao_senha
             WHERE token_hash = ? AND usado_em IS NULL AND expira_em > NOW()
             LIMIT 1 FOR UPDATE`,
            [tokenHash]
        );
        const token = rows[0];
        if (!token) {
            await conexao.rollback();
            return false;
        }

        await conexao.execute(`UPDATE usuarios SET senha = ?, email_verificado = TRUE WHERE id = ?`, [senhaHash, token.usuario_id]);
        await conexao.execute(`UPDATE recuperacao_senha SET usado_em = NOW() WHERE id = ?`, [token.id]);
        await conexao.execute(
            `UPDATE sessions SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL`,
            [token.usuario_id]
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

export async function tokenValido(tokenHash: string): Promise<boolean> {
    const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT 1 FROM recuperacao_senha
         WHERE token_hash = ? AND usado_em IS NULL AND expira_em > NOW() LIMIT 1`,
        [tokenHash]
    );
    return rows.length > 0;
}
