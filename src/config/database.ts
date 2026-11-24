// Conexão com o PostgreSQL (Supabase).
//
// O código dos DAOs foi escrito para o MySQL (mysql2): usa "?" nos
// parâmetros, lê insertId/affectedRows e trata ER_DUP_ENTRY. Este
// adaptador mantém essa mesma interface em cima do driver "pg", então
// o resto do backend não precisou mudar:
//   - "?" vira $1, $2... (e um array em "IN (?)" vira $1, $2, $3)
//   - INSERT devolve insertId (RETURNING *) e affectedRows
//   - true/false viram 1/0 (as colunas "booleanas" são SMALLINT)
//   - códigos de erro do Postgres viram os equivalentes do MySQL
//
// Configuração: DATABASE_URL (string de conexão do Supabase) ou
// DB_HOST/DB_PORT/DB_USER/DB_PASSWORD/DB_NAME.
import "./fuso";
import { Pool, PoolClient, types } from "pg";
import "dotenv/config";

// COUNT(*) e SUM de inteiros chegam como número (no pg vêm como texto).
// DECIMAL continua texto, igual ao mysql2.
types.setTypeParser(20, (valor) => Number(valor));

export interface RowDataPacket {
    [coluna: string]: any;
}

export interface ResultSetHeader {
    insertId: number;
    affectedRows: number;
}

type Resposta<T> = Promise<[T, undefined]>;

const urlBanco = process.env.DATABASE_URL;
const local = !urlBanco
    ? ["localhost", "127.0.0.1", undefined].includes(process.env.DB_HOST)
    : /@(localhost|127\.0\.0\.1)[:/]/.test(urlBanco);

// Na nuvem (Supabase) a conexão é com SSL
const ssl = process.env.DB_SSL === "false" || (local && process.env.DB_SSL !== "true")
    ? undefined
    : { rejectUnauthorized: false };

export const opcoesConexao = urlBanco
    ? { connectionString: urlBanco.replace(/[?&]sslmode=[^&]*/, ""), ssl }
    : {
        host: process.env.DB_HOST || "localhost",
        port: Number(process.env.DB_PORT || 5432),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME || "postgres",
        ssl
    };

const poolPg = new Pool({
    ...opcoesConexao,
    // Na Vercel cada instância abre poucas conexões
    max: Number(process.env.DB_POOL_MAX || (process.env.VERCEL ? 3 : 10)),
    idleTimeoutMillis: 10000
});

// Mesmo fuso do Node em cada conexão (datas gravadas e NOW() batem)
const fuso = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
poolPg.on("connect", (cliente) => {
    if (/^[A-Za-z0-9_+\-/]+$/.test(fuso)) {
        cliente.query(`SET TIME ZONE '${fuso}'`).catch(() => undefined);
    }
});

poolPg.on("error", (erro) => console.error("Erro numa conexão ociosa do banco:", erro.message));

function normalizar(valor: unknown) {
    if (valor === undefined) return null;
    if (typeof valor === "boolean") return valor ? 1 : 0;
    return valor;
}

// Troca os "?" (fora de textos entre aspas) por $1, $2...
export function traduzir(sql: string, params: unknown[] = []) {
    const valores: unknown[] = [];
    let texto = "";
    let indice = 0;
    let emAspas = false;

    for (const c of sql) {
        if (c === "'") emAspas = !emAspas;

        if (c === "?" && !emAspas) {
            const valor = params[indice++];
            if (Array.isArray(valor)) {
                if (valor.length === 0) {
                    texto += "NULL";
                } else {
                    texto += valor.map((v) => {
                        valores.push(normalizar(v));
                        return `$${valores.length}`;
                    }).join(", ");
                }
            } else {
                valores.push(normalizar(valor));
                texto += `$${valores.length}`;
            }
            continue;
        }

        texto += c;
    }

    // INSERT devolve a linha criada para termos o insertId
    if (/^\s*INSERT\s/i.test(texto) && !/\bRETURNING\b/i.test(texto)) {
        texto = texto.replace(/;?\s*$/, " RETURNING *");
    }

    return { texto, valores };
}

const ERROS_MYSQL: Record<string, string> = {
    "23505": "ER_DUP_ENTRY",
    "23503": "ER_ROW_IS_REFERENCED_2",
    "22001": "ER_DATA_TOO_LONG",
    "22003": "ER_WARN_DATA_OUT_OF_RANGE",
    "22P02": "ER_TRUNCATED_WRONG_VALUE",
    "22007": "ER_TRUNCATED_WRONG_VALUE",
    "22008": "ER_TRUNCATED_WRONG_VALUE",
    "23514": "WARN_DATA_TRUNCATED"
};

async function executar<T>(alvo: Pool | PoolClient, sql: string, params?: unknown[]): Resposta<T> {
    const { texto, valores } = traduzir(sql, params);

    try {
        const resultado = await alvo.query(texto, valores);

        if (resultado.command === "SELECT" || (resultado.command !== "INSERT" && resultado.command !== "UPDATE" && resultado.command !== "DELETE" && resultado.rows?.length)) {
            return [resultado.rows as T, undefined];
        }

        const cabecalho: ResultSetHeader = {
            insertId: resultado.rows?.[0]?.id,
            affectedRows: resultado.rowCount ?? 0
        };
        return [cabecalho as T, undefined];
    } catch (erro: any) {
        if (erro?.code && ERROS_MYSQL[erro.code]) {
            erro.codigoPostgres = erro.code;
            erro.code = ERROS_MYSQL[erro.code];
        }
        throw erro;
    }
}

export interface PoolConnection {
    execute<T = any>(sql: string, params?: unknown[]): Resposta<T>;
    query<T = any>(sql: string, params?: unknown[]): Resposta<T>;
    beginTransaction(): Promise<void>;
    commit(): Promise<void>;
    rollback(): Promise<void>;
    release(): void;
}

const pool = {
    execute<T = any>(sql: string, params?: unknown[]) {
        return executar<T>(poolPg, sql, params);
    },
    query<T = any>(sql: string, params?: unknown[]) {
        return executar<T>(poolPg, sql, params);
    },
    async getConnection(): Promise<PoolConnection> {
        const cliente = await poolPg.connect();
        return {
            execute: (sql, params) => executar(cliente, sql, params),
            query: (sql, params) => executar(cliente, sql, params),
            beginTransaction: async () => { await cliente.query("BEGIN"); },
            commit: async () => { await cliente.query("COMMIT"); },
            rollback: async () => { await cliente.query("ROLLBACK"); },
            release: () => cliente.release()
        };
    },
    end() {
        return poolPg.end();
    },
    // Cliente "cru" do pg (usado para rodar o database.sql inteiro)
    conectarDireto() {
        return poolPg.connect();
    }
};

export default pool;
