
import pool from "../config/database";
import { ResultSetHeader, RowDataPacket } from "../config/database";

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
             SET email_verificado = 1
             FROM verificacao_email v
             WHERE v.usuario_id = u.id
               AND v.token_hash = ?
               AND v.expira_em > NOW()
               AND u.email_verificado = 0`,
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


// Remove os tokens anteriores do usuário (usado no reenvio,
// para que só o link mais recente continue válido).
export async function apagarTokensDoUsuario(usuarioId: number) {
    const [resultado] = await pool.execute<ResultSetHeader>(
        `DELETE FROM verificacao_email
         WHERE usuario_id = ?`,
        [usuarioId]
    );

    return resultado;
}

// Quantos segundos se passaram desde o último token gerado
// para o usuário. Retorna null se não houver nenhum.
export async function segundosDesdeUltimoToken(
    usuarioId: number
): Promise<number | null> {
    const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT CAST(EXTRACT(EPOCH FROM (LOCALTIMESTAMP - MAX(criado_em))) AS integer) AS segundos
         FROM verificacao_email
         WHERE usuario_id = ?`,
        [usuarioId]
    );

    const segundos = rows[0]?.segundos;

    return segundos === null || segundos === undefined
        ? null
        : Number(segundos);
}
