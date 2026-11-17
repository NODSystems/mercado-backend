// Importando as variáveis de ambiente
import "dotenv/config";

// Remove a barra final para evitar URLs como "http://site.com//login"
function semBarraFinal(url: string): string {
    return url.replace(/\/+$/, "");
}

// Endereço do frontend (links de e-mail, redirecionamentos e CORS)
export const FRONTEND_URL = semBarraFinal(
    process.env.FRONTEND_URL || "http://localhost:5173"
);

// Endereço público desta API (links que apontam para o backend)
export const API_URL = semBarraFinal(
    process.env.API_URL || `http://localhost:${process.env.PORT || 3333}`
);
