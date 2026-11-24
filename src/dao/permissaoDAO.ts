import pool from "../config/database";
import { RowDataPacket } from "../config/database";

interface ResultadoPermissao extends RowDataPacket {
    permitido: number;
}

// Verifica se o usuário possui determinada permissão na empresa.
// O proprietário possui acesso total, independentemente do cargo_id.
export async function possuiPermissao(empresaId: number, usuarioId: number, permissao: string): Promise<boolean> {
    const [rows] = await pool.execute<ResultadoPermissao[]>(
        `SELECT
            CASE
                WHEN ue.cargo = 'PROPRIETARIO' THEN 1

                WHEN EXISTS (
                    SELECT 1
                    FROM cargos_permissoes cp
                    INNER JOIN permissoes p
                        ON p.id = cp.permissao_id
                    WHERE cp.cargo_id = ue.cargo_id
                      AND p.chave = ?
                ) THEN 1

                ELSE 0
            END AS permitido
         FROM usuarios_empresas ue
         WHERE ue.empresa_id = ?
           AND ue.usuario_id = ?
         LIMIT 1`,
        [permissao, empresaId, usuarioId]
    );

    // Se não encontrar o vínculo, não concede a permissão.
    if (rows.length === 0) {
        return false;
    }

    return rows[0].permitido === 1;
}

// Lista as permissões do usuário na empresa. O proprietário recebe
// todas (ele tem acesso total, independentemente do cargo).
export async function listarDoUsuario(
    empresaId: number,
    usuarioId: number
): Promise<{ cargo: string; cargoNome: string | null; permissoes: string[] } | null> {
    const [vinculos] = await pool.execute<RowDataPacket[]>(
        `SELECT ue.cargo, ue.cargo_id, c.nome AS cargo_nome
         FROM usuarios_empresas ue
         LEFT JOIN cargos c ON c.id = ue.cargo_id
         WHERE ue.empresa_id = ?
           AND ue.usuario_id = ?
         LIMIT 1`,
        [empresaId, usuarioId]
    );

    const vinculo = vinculos[0];

    if (!vinculo) return null;

    const [linhas] = vinculo.cargo === "PROPRIETARIO"
        ? await pool.execute<RowDataPacket[]>(
            `SELECT chave FROM permissoes ORDER BY chave`
        )
        : await pool.execute<RowDataPacket[]>(
            `SELECT p.chave
             FROM cargos_permissoes cp
             INNER JOIN permissoes p ON p.id = cp.permissao_id
             WHERE cp.cargo_id = ?
             ORDER BY p.chave`,
            [vinculo.cargo_id ?? 0]
        );

    return {
        cargo: vinculo.cargo,
        cargoNome: vinculo.cargo_nome ?? null,
        permissoes: linhas.map((l) => String(l.chave))
    };
}
