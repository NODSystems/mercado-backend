// Roda o database.sql (cria ou atualiza as tabelas, sem apagar dados).
// Usado por "npm run db:init" e, com DB_AUTO_INIT=true, quando o
// servidor sobe (útil na hospedagem, onde não dá para rodar comandos).
import pool from "./database";
import { ESQUEMA_SQL } from "./esquemaSql";

export async function criarBanco(): Promise<string> {
    // O database.sql vai embutido no código (npm run esquema)
    const sql = ESQUEMA_SQL;

    const cliente = await pool.conectarDireto();
    try {
        // Trava para duas instâncias não criarem o banco ao mesmo tempo
        await cliente.query("SELECT pg_advisory_lock(424201)");
        await cliente.query(sql);
        const { rows } = await cliente.query(
            "SELECT COUNT(*)::int AS total FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'"
        );
        return `Banco pronto: ${rows[0].total} tabelas.`;
    } finally {
        await cliente.query("SELECT pg_advisory_unlock(424201)").catch(() => undefined);
        cliente.release();
    }
}
