// Prepara o banco na hospedagem, sem precisar rodar comandos:
//   DB_AUTO_INIT=true  cria/atualiza as tabelas (database.sql, não apaga dados)
//   DEMO_AUTO=true     cria o "Mercado Demonstração" se ainda não existir
//
// Roda uma vez por instância do servidor. Na Vercel, a primeira
// requisição espera terminar (a demonstração leva alguns segundos).
import pool from "./database";
import { criarBanco } from "./criarBanco";
import { criarDemonstracao, demonstracaoExiste } from "../demo/dadosApresentacao";

let preparo: Promise<void> | null = null;

async function preparar() {
    const iniciar = process.env.DB_AUTO_INIT === "true";
    const demo = process.env.DEMO_AUTO === "true";
    if (!iniciar && !demo) return;

    // Trava no banco: duas instâncias subindo juntas não criam a demonstração em dobro
    const cliente = await pool.conectarDireto();
    try {
        await cliente.query("SELECT pg_advisory_lock(424202)");
        if (iniciar) console.log(await criarBanco());
        if (demo && !(await demonstracaoExiste())) console.log(await criarDemonstracao());
    } finally {
        await cliente.query("SELECT pg_advisory_unlock(424202)").catch(() => undefined);
        cliente.release();
    }
}

export function prepararBanco(): Promise<void> {
    if (!preparo) {
        preparo = preparar().catch((erro) => {
            console.error("Não foi possível preparar o banco:", erro?.message ?? erro);
            preparo = null; // tenta de novo na próxima requisição
        });
    }
    return preparo;
}
