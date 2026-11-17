import pool from "../config/database";
import { RowDataPacket } from "mysql2";

export interface FuncionarioResumo extends RowDataPacket {
    id: number;
    nome: string;
    email: string;
    telefone: string | null;
    status: "CONVIDADO" | "ATIVO" | "INATIVO";
    cargo_id: number | null;
    cargo: string | null;
    data_criacao: Date;
}

// Lista os funcionários da empresa com o nome do cargo.
// Para quem já aceitou, o cargo vem do vínculo (usuarios_empresas);
// para quem ainda está CONVIDADO, vem do convite mais recente.
export async function listarPorEmpresa(
    empresaId: number
): Promise<FuncionarioResumo[]> {
    const [rows] = await pool.execute<FuncionarioResumo[]>(
        `SELECT
            f.id,
            f.nome,
            f.email,
            f.telefone,
            f.status,
            COALESCE(ue.cargo_id, ultimo.cargo_id) AS cargo_id,
            c.nome AS cargo,
            f.data_criacao
         FROM funcionarios f
         LEFT JOIN usuarios_empresas ue
             ON ue.usuario_id = f.usuario_id
            AND ue.empresa_id = f.empresa_id
         LEFT JOIN (
             SELECT ce.empresa_id, ce.email, ce.cargo_id
             FROM convites_empresa ce
             INNER JOIN (
                 SELECT empresa_id, email, MAX(id) AS id
                 FROM convites_empresa
                 GROUP BY empresa_id, email
             ) mais_recente ON mais_recente.id = ce.id
         ) ultimo
             ON ultimo.empresa_id = f.empresa_id
            AND ultimo.email = f.email
         LEFT JOIN cargos c
             ON c.id = COALESCE(ue.cargo_id, ultimo.cargo_id)
         WHERE f.empresa_id = ?
         ORDER BY f.nome`,
        [empresaId]
    );

    return rows;
}
