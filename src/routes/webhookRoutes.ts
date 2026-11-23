import express from "express";
import { webhook } from "../controllers/assinaturaController";

const router = express.Router();

// Notificações do Asaas (configure esta URL no painel do Asaas)
router.post("/asaas", webhook);

export default router;
