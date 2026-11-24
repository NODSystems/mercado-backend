// Copia o database.sql para src/config/esquemaSql.ts, para o servidor
// conseguir criar o banco na hospedagem (lá só o código vai junto).
//   npm run esquema   (rode sempre que mudar o database.sql)
import fs from "fs";
import path from "path";

const raiz = path.join(__dirname, "..");
const sql = fs.readFileSync(path.join(raiz, "database.sql"), "utf8");
const destino = path.join(raiz, "src", "config", "esquemaSql.ts");

fs.writeFileSync(
    destino,
    "// GERADO por \"npm run esquema\" a partir do database.sql. Não edite aqui.\n" +
    `export const ESQUEMA_SQL = ${JSON.stringify(sql)};\n`
);
console.log("src/config/esquemaSql.ts atualizado.");
