// Cria a empresa de demonstração (veja src/demo/dadosApresentacao.ts).
//   npm run demo
import "dotenv/config";
import pool from "../src/config/database";
import { criarDemonstracao } from "../src/demo/dadosApresentacao";

criarDemonstracao()
    .then(async (resumo) => {
        console.log(`\n${resumo}`);
        await pool.end();
    })
    .catch(async (erro) => {
        console.error("Falha ao criar a demonstração:", erro);
        await pool.end();
        process.exit(1);
    });
