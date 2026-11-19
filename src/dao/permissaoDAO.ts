import pool from "../config/database";
import { RowDataPacket } from "mysql2";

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
