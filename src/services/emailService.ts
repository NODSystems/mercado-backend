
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
export async function verificarConexaoEmail() {
    await transporter.verify();

    console.log("SMTP conectado com sucesso!");
}

// Função responsável por enviar e-mails
export async function enviarEmail(
    destinatario: string,
    assunto: string,
    mensagem: string
) {
    const resultado = await transporter.sendMail({
        from: process.env.SMTP_USER,
        to: destinatario,
        subject: assunto,
        text: mensagem
    });

    return resultado;
}
