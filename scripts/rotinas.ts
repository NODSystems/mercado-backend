// Roda as rotinas uma vez (convites, assinaturas e limpeza).
//   npm run rotinas
import "dotenv/config";
import pool from "../src/config/database";
import { executarRotinas } from "../src/rotinas/rotinas";

executarRotinas()
    .then(async (r) => { console.log(r); await pool.end(); })
    .catch(async (e) => { console.error(e); await pool.end(); process.exit(1); });
