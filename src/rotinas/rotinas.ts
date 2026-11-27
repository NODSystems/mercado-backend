// Rotinas automáticas do sistema (rodam de hora em hora no servidor e
// também podem ser chamadas por um agendador externo):
//
//  1. Convites: marca como EXPIRADO o convite pendente que passou da validade.
//  2. Assinaturas:
//     - sincroniza com o Asaas as cobranças das assinaturas pendentes/atrasadas
//       (caso algum webhook não tenha chegado);
//     - assinatura ativa com período vencido há mais de 3 dias vira "atrasada";
//     - atrasada há mais de 7 dias: a empresa volta para o plano grátis
//       (volta ao plano pago sozinha quando o pagamento for confirmado);
//     - pendente há mais de 7 dias sem nenhum pagamento é cancelada.
//  3. Limpeza: apaga sessões e tokens de e-mail vencidos há mais de 30 dias.
import { RowDataPacket, ResultSetHeader } from "mysql2";
import pool from "../config/database";
import { asaas, asaasConfigurado } from "../config/asaas";
import { aplicarEventoPagamento } from "../services/assinaturaService";

const PLANO_GRATUITO = 1;
const DIAS_TOLERANCIA = 3;
const DIAS_ATE_REBAIXAR = 7;

// Status da cobrança no Asaas -> evento equivalente do webhook
const EVENTO_POR_STATUS: Record<string, string> = {
    RECEIVED: "PAYMENT_RECEIVED",
    CONFIRMED: "PAYMENT_CONFIRMED",
    RECEIVED_IN_CASH: "PAYMENT_RECEIVED",
    OVERDUE: "PAYMENT_OVERDUE",
    REFUNDED: "PAYMENT_REFUNDED",
    PENDING: "PAYMENT_CREATED"
};

export type ResultadoRotinas = {
    convitesExpirados: number;
    assinaturasSincronizadas: number;
    assinaturasAtrasadas: number;
    empresasRebaixadas: number;
    assinaturasCanceladas: number;
    sessoesApagadas: number;
    executadaEm: string;
};

export async function expirarConvites(): Promise<number> {
    const [r] = await pool.execute<ResultSetHeader>(
        `UPDATE convites_empresa SET status = 'EXPIRADO'
         WHERE status = 'PENDENTE' AND expira_em < NOW()`
    );
    return r.affectedRows;
}

export async function sincronizarComAsaas(): Promise<number> {
    if (!asaasConfigurado()) return 0;

    const [assinaturas] = await pool.execute<RowDataPacket[]>(
        `SELECT id, gateway_subscription_id FROM assinaturas
         WHERE gateway_subscription_id IS NOT NULL AND status IN ('pendente', 'atrasada')
         LIMIT 50`
    );

    let sincronizadas = 0;
    for (const a of assinaturas) {
        try {
            const cobrancas = await asaas<{ data: any[] }>(
                "GET", `/subscriptions/${encodeURIComponent(a.gateway_subscription_id)}/payments`
            );
            for (const cobranca of cobrancas.data ?? []) {
                const evento = EVENTO_POR_STATUS[cobranca.status];
                if (evento) await aplicarEventoPagamento(evento, { ...cobranca, subscription: a.gateway_subscription_id });
            }
            sincronizadas++;
        } catch (erro: any) {
            console.error(`[rotinas] Não foi possível sincronizar a assinatura ${a.id}:`, erro?.message ?? erro);
        }
    }
    return sincronizadas;
}

export async function verificarAssinaturas() {
    // Ativa com período vencido (passou a tolerância) -> atrasada
    const [atrasadas] = await pool.execute<ResultSetHeader>(
        `UPDATE assinaturas SET status = 'atrasada'
         WHERE status = 'ativa' AND gateway_subscription_id IS NOT NULL
           AND periodo_fim IS NOT NULL AND periodo_fim < DATE_SUB(NOW(), INTERVAL ? DAY)`,
        [DIAS_TOLERANCIA]
    );

    // Atrasada há muito tempo -> empresa volta ao plano grátis
    const [rebaixadas] = await pool.execute<ResultSetHeader>(
        `UPDATE empresas e
         INNER JOIN assinaturas a ON a.empresa_id = e.id
         SET e.plano_id = ?
         WHERE a.status = 'atrasada' AND e.plano_id <> ?
           AND COALESCE(a.periodo_fim, a.data_criacao) < DATE_SUB(NOW(), INTERVAL ? DAY)`,
        [PLANO_GRATUITO, PLANO_GRATUITO, DIAS_TOLERANCIA + DIAS_ATE_REBAIXAR]
    );

    // Pendente há mais de 7 dias sem nenhum pagamento -> cancelada
    const [pendentes] = await pool.execute<RowDataPacket[]>(
        `SELECT a.id, a.gateway_subscription_id FROM assinaturas a
         WHERE a.status = 'pendente' AND a.data_criacao < DATE_SUB(NOW(), INTERVAL ? DAY)
           AND NOT EXISTS (SELECT 1 FROM pagamentos p WHERE p.assinatura_id = a.id AND p.status = 'pago')`,
        [DIAS_ATE_REBAIXAR]
    );
    let canceladas = 0;
    for (const a of pendentes) {
        if (a.gateway_subscription_id && asaasConfigurado()) {
            try {
                await asaas("DELETE", `/subscriptions/${encodeURIComponent(a.gateway_subscription_id)}`);
            } catch (erro: any) {
                console.error(`[rotinas] Não foi possível cancelar no Asaas a assinatura ${a.id}:`, erro?.message ?? erro);
                continue;
            }
        }
        await pool.execute(`UPDATE assinaturas SET status = 'cancelada', periodo_fim = NOW() WHERE id = ?`, [a.id]);
        canceladas++;
    }

    return { atrasadas: atrasadas.affectedRows, rebaixadas: rebaixadas.affectedRows, canceladas };
}

export async function limparVencidos(): Promise<number> {
    const [sessoes] = await pool.execute<ResultSetHeader>(
        `DELETE FROM sessions WHERE expires_at < DATE_SUB(NOW(), INTERVAL 30 DAY)`
    );
    await pool.execute(`DELETE FROM verificacao_email WHERE expira_em < DATE_SUB(NOW(), INTERVAL 30 DAY)`);
    await pool.execute(`DELETE FROM recuperacao_senha WHERE expira_em < DATE_SUB(NOW(), INTERVAL 30 DAY)`);
    return sessoes.affectedRows;
}

let rodando = false;

// Executa tudo. Duas execuções ao mesmo tempo não se atropelam.
export async function executarRotinas(): Promise<ResultadoRotinas | null> {
    if (rodando) return null;
    rodando = true;
    try {
        const convitesExpirados = await expirarConvites();
        const assinaturasSincronizadas = await sincronizarComAsaas();
        const { atrasadas, rebaixadas, canceladas } = await verificarAssinaturas();
        const sessoesApagadas = await limparVencidos();

        const resultado = {
            convitesExpirados,
            assinaturasSincronizadas,
            assinaturasAtrasadas: atrasadas,
            empresasRebaixadas: rebaixadas,
            assinaturasCanceladas: canceladas,
            sessoesApagadas,
            executadaEm: new Date().toISOString()
        };

        const mexeu = convitesExpirados + atrasadas + rebaixadas + canceladas + sessoesApagadas;
        if (mexeu > 0) console.log("[rotinas]", JSON.stringify(resultado));
        return resultado;
    } finally {
        rodando = false;
    }
}

// Agenda no próprio servidor (de hora em hora; ROTINAS_INTERVALO_MIN muda)
export function agendarRotinas() {
    if (process.env.ROTINAS_DESLIGADAS === "true") return;
    const minutos = Math.max(5, Number(process.env.ROTINAS_INTERVALO_MIN || 60));
    const rodar = () => executarRotinas().catch((erro) => console.error("[rotinas] falhou:", erro?.message ?? erro));
    setTimeout(rodar, 30_000); // primeira execução logo depois de subir
    setInterval(rodar, minutos * 60_000).unref();
}
