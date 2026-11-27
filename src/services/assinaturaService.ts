// Assinatura do plano da empresa, cobrada pelo Asaas.
//
// Fluxo:
//  1. Dono escolhe o plano -> criamos (ou reaproveitamos) o cliente no
//     Asaas e uma assinatura mensal. A assinatura fica "pendente".
//  2. Devolvemos o link da fatura (invoiceUrl): a pessoa paga por Pix,
//     boleto ou cartão na página do próprio Asaas. Assim nenhum dado de
//     cartão passa pelo nosso servidor.
//  3. O Asaas avisa pelo webhook (POST /webhooks/asaas). Pagamento
//     confirmado -> assinatura "ativa" e a empresa passa para o plano.
//     Atraso -> "atrasada". Assinatura removida -> volta ao plano grátis.
import { cnpjValido, cpfValido } from "../utils/validacao";
import crypto from "crypto";
import { RowDataPacket } from "mysql2/promise";
import pool from "../config/database";
import { AppError } from "../config/AppError";
import { asaas, asaasConfigurado } from "../config/asaas";

const PLANO_GRATUITO = 1;
const FORMAS = ["PIX", "BOLETO", "CREDIT_CARD", "UNDEFINED"] as const;
type Forma = (typeof FORMAS)[number];

function hojeISO(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

async function garantirDono(empresaId: number, usuarioId: number) {
    const [linhas] = await pool.execute<RowDataPacket[]>(
        `SELECT 1 FROM usuarios_empresas WHERE empresa_id = ? AND usuario_id = ? AND cargo = 'PROPRIETARIO'`,
        [empresaId, usuarioId]
    );
    if (linhas.length === 0) throw new AppError("Só o proprietário pode gerenciar a assinatura.", 403);
}

async function assinaturaAtual(empresaId: number) {
    const [linhas] = await pool.execute<RowDataPacket[]>(
        `SELECT a.id, a.plano_id, p.nome AS plano, p.preco, a.status, a.gateway_subscription_id,
                a.periodo_inicio, a.periodo_fim, a.data_criacao
         FROM assinaturas a
         INNER JOIN planos p ON p.id = a.plano_id
         WHERE a.empresa_id = ? AND a.status <> 'cancelada'
         ORDER BY a.id DESC
         LIMIT 1`,
        [empresaId]
    );
    return linhas[0] ?? null;
}

export async function listarPlanos() {
    const [planos] = await pool.execute<RowDataPacket[]>(
        `SELECT id, nome, slug, preco, limite_usuarios, limite_produtos
         FROM planos WHERE ativo = 1 ORDER BY preco, id`
    );
    return planos;
}

export async function consultar(empresaId: number) {
    const [empresa] = await pool.execute<RowDataPacket[]>(
        `SELECT e.plano_id, p.nome AS plano, p.preco, p.limite_usuarios, p.limite_produtos
         FROM empresas e INNER JOIN planos p ON p.id = e.plano_id WHERE e.id = ?`,
        [empresaId]
    );

    const [pagamentos] = await pool.execute<RowDataPacket[]>(
        `SELECT id, valor, status, metodo_pagamento, data_pagamento, data_criacao
         FROM pagamentos WHERE empresa_id = ? ORDER BY id DESC LIMIT 12`,
        [empresaId]
    );

    const assinatura = await assinaturaAtual(empresaId);

    // Assinatura esperando pagamento: devolve o link da fatura em aberto
    let linkPagamento: string | null = null;
    if (assinatura?.gateway_subscription_id && assinatura.status !== "ativa" && asaasConfigurado()) {
        try {
            const cobrancas = await asaas<{ data: { invoiceUrl?: string; status: string }[] }>(
                "GET", `/subscriptions/${encodeURIComponent(assinatura.gateway_subscription_id)}/payments`
            );
            const aberta = cobrancas.data?.find((c) => c.status === "PENDING" || c.status === "OVERDUE");
            linkPagamento = aberta?.invoiceUrl ?? null;
        } catch {
            // Sem conexão com o Asaas agora: a tela mostra sem o link
        }
    }

    return {
        planoAtual: empresa[0] ?? null,
        assinatura,
        linkPagamento,
        pagamentos,
        pagamentosConfigurados: asaasConfigurado()
    };
}

// Documento de quem paga: o informado na hora de assinar (CPF do
// proprietário ou CNPJ da empresa) ou, se nada vier, o CNPJ cadastrado.
export function documentoCobranca(informado: unknown, cnpjEmpresa: unknown): { numero: string; tipo: "CPF" | "CNPJ" } {
    const digitos = String(informado ?? "").replace(/\D/g, "") || String(cnpjEmpresa ?? "").replace(/\D/g, "");
    if (!digitos) {
        throw new AppError("Informe o CPF do proprietário ou o CNPJ da empresa para assinar.", 400, [
            { campo: "documento", mensagem: "O Asaas exige CPF ou CNPJ de quem paga" }
        ]);
    }
    if (digitos.length === 11 && cpfValido(digitos)) return { numero: digitos, tipo: "CPF" };
    if (digitos.length === 14 && cnpjValido(digitos)) return { numero: digitos, tipo: "CNPJ" };
    throw new AppError("CPF ou CNPJ inválido.", 400, [
        { campo: "documento", mensagem: "Confira o número: CPF tem 11 dígitos e CNPJ tem 14" }
    ]);
}

// Cria o cliente da empresa no Asaas (uma vez só). Com CPF, o cliente é o
// proprietário (nome dele) e a empresa vai como "company"; com CNPJ, é a empresa.
async function clienteAsaas(empresaId: number, usuarioId: number, documentoInformado: unknown): Promise<string> {
    const [existentes] = await pool.execute<RowDataPacket[]>(
        `SELECT customer_id FROM gateway_clientes WHERE empresa_id = ? AND gateway = 'asaas'`,
        [empresaId]
    );
    if (existentes[0]) return existentes[0].customer_id;

    const [empresas] = await pool.execute<RowDataPacket[]>(
        `SELECT razao_social, nome_fantasia, cnpj, email_comercial, telefone FROM empresas WHERE id = ?`,
        [empresaId]
    );
    const e = empresas[0];
    if (!e) throw new AppError("Empresa não encontrada.", 404);

    const documento = documentoCobranca(documentoInformado, e.cnpj);

    let nome = e.razao_social;
    let emailCliente = e.email_comercial || undefined;
    if (documento.tipo === "CPF") {
        const [usuarios] = await pool.execute<RowDataPacket[]>(`SELECT nome, email FROM usuarios WHERE id = ?`, [usuarioId]);
        nome = usuarios[0]?.nome || e.razao_social;
        emailCliente = usuarios[0]?.email || emailCliente;
    }

    const cliente = await asaas<{ id: string }>("POST", "/customers", {
        name: nome,
        company: e.nome_fantasia || e.razao_social || undefined,
        cpfCnpj: documento.numero,
        email: emailCliente,
        mobilePhone: String(e.telefone ?? "").replace(/\D/g, "") || undefined,
        externalReference: `empresa:${empresaId}`,
        notificationDisabled: false
    });

    await pool.execute(
        `INSERT INTO gateway_clientes (empresa_id, gateway, customer_id) VALUES (?, 'asaas', ?)`,
        [empresaId, cliente.id]
    );

    return cliente.id;
}

export async function assinar(empresaId: number, usuarioId: number, corpo: any) {
    await garantirDono(empresaId, usuarioId);

    const planoId = Number(corpo?.planoId);
    const forma = String(corpo?.formaPagamento ?? "UNDEFINED").toUpperCase() as Forma;

    if (!FORMAS.includes(forma)) {
        throw new AppError("Forma de pagamento inválida.", 400, [
            { campo: "formaPagamento", mensagem: "Use PIX, BOLETO, CREDIT_CARD ou UNDEFINED (a pessoa escolhe na fatura)" }
        ]);
    }

    const [planos] = await pool.execute<RowDataPacket[]>(
        `SELECT id, nome, preco FROM planos WHERE id = ? AND ativo = 1`,
        [Number.isSafeInteger(planoId) ? planoId : 0]
    );
    const plano = planos[0];
    if (!plano) throw new AppError("Plano não encontrado.", 404);
    if (Number(plano.preco) <= 0) throw new AppError("Este plano é gratuito: não precisa assinar.", 400);

    const atual = await assinaturaAtual(empresaId);
    if (atual?.gateway_subscription_id && atual.plano_id === plano.id && atual.status !== "cancelada") {
        throw new AppError("A empresa já tem uma assinatura deste plano.", 409);
    }
    if (atual?.gateway_subscription_id) {
        throw new AppError("Cancele a assinatura atual antes de trocar de plano.", 409);
    }

    const customerId = await clienteAsaas(empresaId, usuarioId, corpo?.documento);

    const assinatura = await asaas<{ id: string }>("POST", "/subscriptions", {
        customer: customerId,
        billingType: forma,
        value: Number(plano.preco),
        nextDueDate: hojeISO(),
        cycle: "MONTHLY",
        description: `NODSystems - ${plano.nome}`,
        externalReference: `empresa:${empresaId}`
    });

    const [resultado] = await pool.execute<any>(
        `INSERT INTO assinaturas (empresa_id, plano_id, gateway_subscription_id, status) VALUES (?, ?, ?, 'pendente')`,
        [empresaId, plano.id, assinatura.id]
    );

    // A primeira cobrança é gerada na hora; o link dela é onde a pessoa paga
    let linkPagamento: string | null = null;
    try {
        const cobrancas = await asaas<{ data: { id: string; invoiceUrl?: string; value: number; billingType: string }[] }>(
            "GET", `/subscriptions/${encodeURIComponent(assinatura.id)}/payments`
        );
        const primeira = cobrancas.data?.[0];
        if (primeira) {
            linkPagamento = primeira.invoiceUrl ?? null;
            await registrarPagamento(empresaId, resultado.insertId, primeira.id, primeira.value, "pendente", primeira.billingType, null);
        }
    } catch {
        // Sem o link agora: ele chega pelo webhook PAYMENT_CREATED e por e-mail do Asaas
    }

    return {
        mensagem: "Assinatura criada. Pague a primeira fatura para ativar o plano.",
        assinaturaId: resultado.insertId,
        linkPagamento
    };
}

export async function cancelar(empresaId: number, usuarioId: number) {
    await garantirDono(empresaId, usuarioId);

    const atual = await assinaturaAtual(empresaId);
    if (!atual?.gateway_subscription_id) throw new AppError("A empresa não tem assinatura paga.", 404);

    await asaas("DELETE", `/subscriptions/${encodeURIComponent(atual.gateway_subscription_id)}`);
    await encerrarAssinatura(atual.id, empresaId);

    return { mensagem: "Assinatura cancelada. A empresa voltou para o plano gratuito." };
}

// Antes de apagar a empresa: para a cobrança no Asaas. Se o Asaas
// falhar, a exclusão é bloqueada (senão a empresa seguiria sendo cobrada).
export async function cancelarAntesDeApagar(empresaId: number, usuarioId: number) {
    const atual = await assinaturaAtual(empresaId);
    if (!atual?.gateway_subscription_id) return;
    await garantirDono(empresaId, usuarioId);
    await asaas("DELETE", `/subscriptions/${encodeURIComponent(atual.gateway_subscription_id)}`);
}

async function encerrarAssinatura(assinaturaId: number, empresaId: number) {
    await pool.execute(`UPDATE assinaturas SET status = 'cancelada', periodo_fim = NOW() WHERE id = ?`, [assinaturaId]);
    await pool.execute(`UPDATE empresas SET plano_id = ? WHERE id = ?`, [PLANO_GRATUITO, empresaId]);
}

async function registrarPagamento(
    empresaId: number,
    assinaturaId: number | null,
    gatewayPaymentId: string,
    valor: number,
    status: "pago" | "pendente" | "recusado" | "reembolsado",
    metodo: string | null,
    dataPagamento: string | null
) {
    const [existentes] = await pool.execute<RowDataPacket[]>(
        `SELECT id FROM pagamentos WHERE gateway_payment_id = ?`,
        [gatewayPaymentId]
    );

    if (existentes[0]) {
        await pool.execute(
            `UPDATE pagamentos SET status = ?, valor = ?, metodo_pagamento = COALESCE(?, metodo_pagamento),
                    data_pagamento = COALESCE(?, data_pagamento)
             WHERE id = ?`,
            [status, valor, metodo, dataPagamento, existentes[0].id]
        );
        return;
    }

    await pool.execute(
        `INSERT INTO pagamentos (empresa_id, assinatura_id, gateway_payment_id, valor, status, metodo_pagamento, data_pagamento)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [empresaId, assinaturaId, gatewayPaymentId, valor, status, metodo, dataPagamento]
    );
}

// ---------------------------------------------------------------------
// Webhook
// ---------------------------------------------------------------------

export function tokenWebhookValido(recebido: unknown): boolean {
    const esperado = process.env.ASAAS_WEBHOOK_TOKEN;
    if (!esperado || typeof recebido !== "string") return false;
    const a = Buffer.from(recebido);
    const b = Buffer.from(esperado);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const STATUS_PAGAMENTO: Record<string, "pago" | "pendente" | "recusado" | "reembolsado"> = {
    PAYMENT_CREATED: "pendente",
    PAYMENT_UPDATED: "pendente",
    PAYMENT_CONFIRMED: "pago",
    PAYMENT_RECEIVED: "pago",
    PAYMENT_OVERDUE: "pendente",
    PAYMENT_DELETED: "recusado",
    PAYMENT_REFUNDED: "reembolsado",
    PAYMENT_CREDIT_CARD_CAPTURE_REFUSED: "recusado"
};

// Processa um evento. Devolve o que foi feito (para log e testes).
export async function processarWebhook(corpo: any): Promise<string> {
    const evento = String(corpo?.event ?? "");
    const idEvento = String(corpo?.id ?? "");

    if (!evento) throw new AppError("Evento inválido.", 400);

    // Idempotência: o Asaas reenvia o mesmo evento se não receber 200
    if (idEvento) {
        try {
            await pool.execute(
                `INSERT INTO webhook_eventos (id, gateway, evento, referencia) VALUES (?, 'asaas', ?, ?)`,
                [idEvento, evento, corpo?.payment?.id ?? corpo?.subscription?.id ?? null]
            );
        } catch (erro: any) {
            if (erro?.code === "ER_DUP_ENTRY") return "duplicado";
            throw erro;
        }
    }

    // Eventos da assinatura
    if (evento === "SUBSCRIPTION_DELETED" || evento === "SUBSCRIPTION_INACTIVATED") {
        const idAssinatura = corpo?.subscription?.id;
        const [linhas] = await pool.execute<RowDataPacket[]>(
            `SELECT id, empresa_id, status FROM assinaturas WHERE gateway_subscription_id = ?`,
            [idAssinatura ?? ""]
        );
        if (!linhas[0]) return "assinatura desconhecida";
        if (linhas[0].status !== "cancelada") await encerrarAssinatura(linhas[0].id, linhas[0].empresa_id);
        return "assinatura cancelada";
    }

    return aplicarEventoPagamento(evento, corpo?.payment);
}

// Aplica um evento de cobrança (vindo do webhook ou da rotina de sincronização)
export async function aplicarEventoPagamento(evento: string, pagamento: any): Promise<string> {
    const status = STATUS_PAGAMENTO[evento];
    if (!status || !pagamento?.id) return "ignorado";

    // Só nos interessam cobranças das nossas assinaturas
    const [assinaturas] = await pool.execute<RowDataPacket[]>(
        `SELECT id, empresa_id, plano_id FROM assinaturas WHERE gateway_subscription_id = ?`,
        [pagamento.subscription ?? ""]
    );
    const assinatura = assinaturas[0];
    if (!assinatura) return "cobrança sem assinatura conhecida";

    const dataPagamento = status === "pago" ? (pagamento.clientPaymentDate || pagamento.paymentDate || hojeISO()) : null;

    await registrarPagamento(
        assinatura.empresa_id, assinatura.id, pagamento.id, Number(pagamento.value ?? 0),
        status, pagamento.billingType ?? null, dataPagamento
    );

    if (status === "pago") {
        await pool.execute(
            `UPDATE assinaturas
             SET status = 'ativa',
                 periodo_inicio = COALESCE(periodo_inicio, NOW()),
                 periodo_fim = DATE_ADD(?, INTERVAL 1 MONTH)
             WHERE id = ?`,
            [pagamento.dueDate || hojeISO(), assinatura.id]
        );
        await pool.execute(`UPDATE empresas SET plano_id = ? WHERE id = ?`, [assinatura.plano_id, assinatura.empresa_id]);
        return "pagamento confirmado";
    }

    if (evento === "PAYMENT_OVERDUE") {
        await pool.execute(`UPDATE assinaturas SET status = 'atrasada' WHERE id = ? AND status <> 'cancelada'`, [assinatura.id]);
        return "assinatura atrasada";
    }

    return `pagamento ${status}`;
}
