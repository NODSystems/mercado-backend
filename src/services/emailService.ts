
import nodemailer from "nodemailer";

// Configura a conexão com o servidor SMTP
const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: false,
    requireTLS: true,
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    }
});
// Hospedagens gratuitas (Render, Railway) bloqueiam as portas SMTP.
// Com BREVO_API_KEY o e-mail sai pela API HTTPS da Brevo (plano grátis),
// usando EMAIL_REMETENTE (um remetente verificado na Brevo).
const BREVO_API_KEY = process.env.BREVO_API_KEY;

async function enviarPelaBrevo(destinatario: string, assunto: string, mensagem: string) {
    const remetente = process.env.EMAIL_REMETENTE || process.env.SMTP_USER;

    const resposta = await fetch(process.env.BREVO_API_URL || "https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            accept: "application/json",
            "api-key": BREVO_API_KEY as string
        },
        body: JSON.stringify({
            sender: { email: remetente, name: "NODSystems" },
            to: [{ email: destinatario }],
            subject: assunto,
            textContent: mensagem
        }),
        signal: AbortSignal.timeout(15000)
    });

    if (!resposta.ok) {
        throw new Error(`Brevo recusou o e-mail (${resposta.status}): ${await resposta.text()}`);
    }

    return resposta.json();
}

export async function verificarConexaoEmail() {
    if (BREVO_API_KEY) {
        console.log("E-mails pela API da Brevo.");
        return;
    }
    await transporter.verify();

    console.log("SMTP conectado com sucesso!");
}

// Função responsável por enviar e-mails
export async function enviarEmail(
    destinatario: string,
    assunto: string,
    mensagem: string
) {
    if (BREVO_API_KEY) {
        return enviarPelaBrevo(destinatario, assunto, mensagem);
    }

    const resultado = await transporter.sendMail({
        from: process.env.SMTP_USER,
        to: destinatario,
        subject: assunto,
        text: mensagem
    });

    return resultado;
}
