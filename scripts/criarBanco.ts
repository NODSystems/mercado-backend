// Cria (ou atualiza) o banco rodando o database.sql com as configurações do .env.
//   npm run db:init
import "dotenv/config";
import { criarBanco } from "../src/config/criarBanco";

criarBanco()
    .then((resumo) => {
        console.log(resumo);
        process.exit(0);
    })
    .catch((erro) => {
        console.error("Falha ao criar o banco:", erro.message);
        process.exit(1);
    });
