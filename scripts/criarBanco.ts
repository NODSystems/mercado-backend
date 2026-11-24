// Cria (ou atualiza) o banco rodando o database.sql pelo próprio Node,
// usando as configurações do .env. Útil para bancos na nuvem (TiDB,
// por exemplo), onde nem sempre dá para usar o cliente "mysql".
//
//   npm run db:init
//
// Pode rodar quantas vezes quiser: o database.sql não apaga dados.
import "dotenv/config";
import fs from "fs";
import path from "path";
import mysql from "mysql2/promise";
import { opcoesConexao } from "../src/config/database";

async function main() {
    const arquivo = path.join(__dirname, "..", "database.sql");
    let sql = fs.readFileSync(arquivo, "utf8");

    // Se o .env usar outro nome de banco, troca no script
    const nome = process.env.DB_NAME || "noddatabase";
    if (nome !== "noddatabase") sql = sql.replace(/\bnoddatabase\b/g, nome);

    const conexao = await mysql.createConnection({ ...opcoesConexao, multipleStatements: true } as any);
    await conexao.query(sql);

    const [tabelas] = await conexao.query<any[]>(
        "SELECT COUNT(*) AS total FROM information_schema.tables WHERE table_schema = ?",
        [nome]
    );
    console.log(`Banco "${nome}" pronto em ${opcoesConexao.host}: ${tabelas[0].total} tabelas.`);
    await conexao.end();
}

main()
    .then(() => process.exit(0))
    .catch((erro) => {
        console.error("Falha ao criar o banco:", erro.message);
        process.exit(1);
    });
