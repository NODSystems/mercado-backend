
import pool from "../config/database";
import { RowDataPacket } from "mysql2";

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
