
import pool from "../config/database";
import { RowDataPacket } from "../config/database";

interface Cargo extends RowDataPacket {
    id: number;
    empresa_id: number | null;
}

export async function buscarCargoValido(
    cargoId: number,
    empresaId: number
): Promise<boolean> {
    const [rows] = await pool.execute<Cargo[]>(
        `SELECT id, empresa_id
         FROM cargos
         WHERE id = ?
           AND (empresa_id IS NULL OR empresa_id = ?)
         LIMIT 1`,
        [cargoId, empresaId]
    );

    return rows.length > 0;
}

export interface CargoResumo extends RowDataPacket {
    id: number;
    nome: string;
    descricao: string | null;
    predefinido: number;
}

// Cargos disponíveis para a empresa: os padrões do sistema
// (empresa_id NULL) e os criados pela própria empresa.
export async function listarPorEmpresa(
    empresaId: number
): Promise<CargoResumo[]> {
    const [rows] = await pool.execute<CargoResumo[]>(
        `SELECT id, nome, descricao, predefinido
         FROM cargos
         WHERE empresa_id IS NULL OR empresa_id = ?
         ORDER BY predefinido DESC, nome`,
        [empresaId]
    );

    return rows;
}
