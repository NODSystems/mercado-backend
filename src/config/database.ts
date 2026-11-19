// Importando o driver do MySQL
import mysql from 'mysql2/promise';

// Importando as variáveis de ambiente
import 'dotenv/config';

// Criando o pool de conexões
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10
});

// Fuso horário do Node no formato do MySQL (ex.: "-03:00").
function fusoDoNode(): string {
    const minutos = -new Date().getTimezoneOffset();
    const sinal = minutos >= 0 ? "+" : "-";
    const abs = Math.abs(minutos);
    const horas = String(Math.floor(abs / 60)).padStart(2, "0");
    const mins = String(abs % 60).padStart(2, "0");

    return `${sinal}${horas}:${mins}`;
}

// O código grava datas criadas no Node (expira_em, expires_at) e as
// compara com NOW() do MySQL. Se o servidor do banco estiver em outro
// fuso (ex.: UTC na nuvem), tokens e sessões expiram na hora errada.
// Por isso cada conexão usa o mesmo fuso do Node.
pool.pool.on("connection", (conexao) => {
    conexao.query(`SET time_zone = '${fusoDoNode()}'`);
});

export default pool;
