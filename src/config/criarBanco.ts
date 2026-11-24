// Roda o database.sql (cria ou atualiza as tabelas, sem apagar dados).
// Usado por "npm run db:init" e, com DB_AUTO_INIT=true, toda vez que o
// servidor sobe (útil na hospedagem, onde não dá para rodar comandos).
import fs from "fs";
import path from "path";
import mysql from "mysql2/promise";
import { opcoesConexao } from "./database";

export async function criarBanco(): Promise<string> {
    // Funciona tanto em src/config (tsx) quanto em dist/config (compilado)
    const arquivo = path.join(__dirname, "..", "..", "database.sql");
    let sql = fs.readFileSync(arquivo, "utf8");

    const nome = process.env.DB_NAME || "noddatabase";
    if (nome !== "noddatabase") sql = sql.replace(/\bnoddatabase\b/g, nome);

    const conexao = await mysql.createConnection({ ...opcoesConexao, multipleStatements: true } as any);
    try {
        await conexao.query(sql);
        const [tabelas] = await conexao.query<any[]>(
            "SELECT COUNT(*) AS total FROM information_schema.tables WHERE table_schema = ?",
            [nome]
        );
        return `Banco "${nome}" pronto em ${opcoesConexao.host}: ${tabelas[0].total} tabelas.`;
    } finally {
        await conexao.end();
    }
}
