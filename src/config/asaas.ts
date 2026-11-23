// Cliente HTTP do Asaas (gateway de pagamento).
//
// Variáveis de ambiente:
//   ASAAS_API_URL        https://api-sandbox.asaas.com/v3 (padrão) ou https://api.asaas.com/v3
//   ASAAS_API_KEY        chave da conta ($aact_hmlg_... no sandbox, $aact_prod_... em produção)
//   ASAAS_WEBHOOK_TOKEN  token que o Asaas manda no header "asaas-access-token" do webhook
//
// A chave vai no header "access_token" (o Asaas não usa Authorization: Bearer).
import { AppError } from "./AppError";

export const ASAAS_API_URL = (process.env.ASAAS_API_URL || "https://api-sandbox.asaas.com/v3").replace(/\/+$/, "");

export function asaasConfigurado(): boolean {
    return Boolean(process.env.ASAAS_API_KEY);
}

type ErroAsaas = { errors?: { code?: string; description?: string }[] };

export async function asaas<T = any>(metodo: "GET" | "POST" | "PUT" | "DELETE", caminho: string, corpo?: unknown): Promise<T> {
    const chave = process.env.ASAAS_API_KEY;

    if (!chave) {
        throw new AppError("Pagamentos ainda não configurados no servidor (ASAAS_API_KEY).", 503);
    }

    let resposta: Response;

    try {
        resposta = await fetch(`${ASAAS_API_URL}${caminho}`, {
            method: metodo,
            headers: {
                "Content-Type": "application/json",
                "User-Agent": "NODSystems/1.0 (Node.js)",
                access_token: chave
            },
            body: corpo === undefined ? undefined : JSON.stringify(corpo),
            signal: AbortSignal.timeout(15000)
        });
    } catch {
        throw new AppError("Não foi possível falar com o gateway de pagamento. Tente novamente.", 502);
    }

    const dados: any = await resposta.json().catch(() => null);

    if (!resposta.ok) {
        const descricao = (dados as ErroAsaas)?.errors?.map((e) => e.description).filter(Boolean).join(" ");
        // 401 do Asaas = chave errada no servidor, não é culpa do usuário
        if (resposta.status === 401) {
            throw new AppError("A chave do Asaas configurada no servidor é inválida.", 503);
        }
        throw new AppError(descricao || "O gateway de pagamento recusou a operação.", resposta.status >= 500 ? 502 : 400);
    }

    return dados as T;
}
