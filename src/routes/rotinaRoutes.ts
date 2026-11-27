// Dispara as rotinas por um agendador externo (ex.: cron-job.org), útil
// quando a hospedagem gratuita "dorme". Precisa do header
// x-rotinas-token igual à variável ROTINAS_TOKEN.
import crypto from "crypto";
import express from "express";
import { executarRotinas } from "../rotinas/rotinas";

const router = express.Router();

router.post("/executar", async (req, res, next) => {
    try {
        const esperado = process.env.ROTINAS_TOKEN;
        const recebido = req.header("x-rotinas-token") ?? "";
        const ok = Boolean(esperado) && recebido.length === esperado!.length &&
            crypto.timingSafeEqual(Buffer.from(recebido), Buffer.from(esperado!));
        if (!ok) return res.status(401).json({ mensagem: "Token das rotinas inválido" });

        const resultado = await executarRotinas();
        return res.status(200).json(resultado ?? { mensagem: "As rotinas já estão rodando" });
    } catch (erro) {
        return next(erro);
    }
});

export default router;
