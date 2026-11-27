// Importando o Express
import express from "express";

// Importando funções
import {
    criarUsuario,
    login,
    logout,
    me,
    editar,
    reauth,
    alterarSenha,
    listarSessoes,
    verificarEmail,
    sessoes_logout_todas,
    desativarSessao,
    removerSessao,
    reenviarVerificacao,
    encerrarOutrasSessoes,
    apagarSessoesEncerradas,
    recuperarSenha,
    conferirRecuperacao,
    redefinirSenha
} from "../controllers/authController";

// Importando middlewares
import { authMiddleware } from "../middlewares/authMiddleware";
import { reauthMiddleware } from "../middlewares/reauthMiddleware";

// Configurações
const router = express.Router();

// Rotas

// Cadastro
router.post("/cadastrar", criarUsuario);
// Login
router.post("/login", login);
// Esqueci minha senha
router.post("/recuperar-senha", recuperarSenha);
router.get("/redefinir-senha", conferirRecuperacao);
router.post("/redefinir-senha", redefinirSenha);
// Logout da sessão atual
router.post("/logout", authMiddleware, logout);
// Dados do usuário
router.get("/me", authMiddleware, me);
// Editar dados do perfil
router.put("/editar", authMiddleware, editar);
// Reautenticação
router.post("/reauth", authMiddleware, reauth);
// Alterar senha
router.put("/alterar-senha", authMiddleware, reauthMiddleware, alterarSenha);
// Listar sessões
router.get("/sessoes", authMiddleware, listarSessoes);
// Logout de todas as sessões
router.post("/sessoes/logout-todas", authMiddleware, sessoes_logout_todas);
// Desativar sessao 
router.post("/sessoes/desativar/:id", authMiddleware, desativarSessao);
// Rota para deletar sessao 
// Encerra as sessões dos outros aparelhos
router.post("/sessoes/encerrar-outras", authMiddleware, encerrarOutrasSessoes);
// Apaga do histórico as sessões encerradas/vencidas
router.delete("/sessoes/encerradas", authMiddleware, apagarSessoesEncerradas);
router.delete("/sessoes/:id",authMiddleware,removerSessao);


// Verificar e-mail
router.get("/verificar-email", verificarEmail);

// Reenviar e-mail caso o usuario ainda não tiver comfirmado ele.
router.post("/reenviar-verificacao", reenviarVerificacao);


export default router;