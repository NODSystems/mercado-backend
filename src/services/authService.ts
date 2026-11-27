import * as usuarioDAO from "../dao/usuarioDAO";
import { criptografar, compararSenhas } from "../utils/senhaUtil"
import * as sessionService from "./sessionService";
import { gerarTokenEmail } from "../utils/tokenEmailUtil";
import * as verificacaoEmailDAO from "../dao/verificacaoEmailDAO";
import { enviarEmail } from "./emailService";
// Importando a biblioteca responsável por criar e verificar tokens JWT
import jwt from 'jsonwebtoken';

//o AppError permite declarar um erro e um status code e tambem enviar um arrey com os erros emcontrados 
import { AppError } from "../config/AppError";
import { API_URL } from "../config/urls";
import { bytes, LIMITES } from "../utils/validacao";
//se voce der um thow error normal ele ainda vai funcionar 

export async function criar(nome: string, email: string, senha: string) {

    const erros = [];

    if (typeof nome !== "string" || typeof email !== "string" || typeof senha !== "string") {
        throw new AppError("Todos os campos são obrigatórios", 400);
    }

    // 1. Verificar campos obrigatórios
    if (!nome?.trim() || !email?.trim() || !senha) {
        erros.push({
            campo: "campos",
            mensagem: "Todos os campos são obrigatórios"
        });
    }

    // 2. Verificar tamanho do nome
    if (nome.trim().length < 3) {
        erros.push({
            campo: "nome",
            mensagem: "Nome deve ter no mínimo 3 caracteres"
        });
    } else if (nome.trim().length > LIMITES.nomeUsuario) {
        erros.push({
            campo: "nome",
            mensagem: `Nome deve ter no máximo ${LIMITES.nomeUsuario} caracteres`
        });
    }

    // 3. Verificar formato do email
    const emailNormalizado = email.trim().toLowerCase();

    const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!formatoEmail.test(emailNormalizado)) {
        erros.push({
            campo: "email",
            mensagem: "Informe um email válido"
        });
    } else if (emailNormalizado.length > LIMITES.email) {
        erros.push({
            campo: "email",
            mensagem: `E-mail deve ter no máximo ${LIMITES.email} caracteres`
        });
    }

    // 4. Verificar tamanho da senha
    if (senha.length < 8) {
        erros.push({
            campo: "senha",
            mensagem: "A senha deve ter pelo menos 8 caracteres"
        });
    } else if (bytes(senha) > LIMITES.senhaBytes) {
        // Acima disso o bcrypt ignora o resto da senha sem avisar
        erros.push({
            campo: "senha",
            mensagem: `A senha deve ter no máximo ${LIMITES.senhaBytes} caracteres`
        });
    }

    if (erros.length > 0) {
        throw new AppError("Erro ao cadastrar", 400, erros);
    }

    // 5. Verificar se o email já está cadastrado
    const usuarioExistente =
        await usuarioDAO.buscarPorEmail(emailNormalizado);

    if (usuarioExistente) {
        throw new AppError("Este email já está cadastrado", 400, [
            { campo: "email", mensagem: "Este e-mail já está cadastrado" }
        ]);
    }

    // Criptografando a senha antes de mandar para o banco de dados
    const senhaHash = await criptografar(senha);

    // 6. Cadastrar usuário
    const resultado = await usuarioDAO.criar(
        nome.trim(),
        emailNormalizado,
        senhaHash
    );

    // Gera, salva e envia o link de confirmação.
    // Se o envio falhar, o cadastro continua válido: o usuário
    // pode pedir um novo link em /auth/reenviar-verificacao.
    const emailEnviado = await gerarEEnviarVerificacao(
        resultado.insertId,
        nome.trim(),
        emailNormalizado
    );

    return { resultado, emailEnviado };

}

// Gera um novo token de verificação, salva o hash e envia o e-mail.
// Retorna false se o e-mail não puder ser enviado.
async function gerarEEnviarVerificacao(
    usuarioId: number,
    nome: string,
    email: string
): Promise<boolean> {
    const { token, tokenHash } = gerarTokenEmail();

    await verificacaoEmailDAO.salvarToken(usuarioId, tokenHash);

    const linkConfirmacao =
        `${API_URL}/auth/verificar-email?token=${token}`;

    try {
        await enviarEmail(
            email,
            "Confirme seu e-mail - NODSystems",
            `Olá, ${nome}!

Bem-vindo ao NODSystems!

Clique no link abaixo para confirmar seu e-mail:

${linkConfirmacao}

Este link expira em 30 minutos.

Se você não realizou esse cadastro, ignore esta mensagem.`
        );

        return true;
    } catch (erro) {
        console.error("Falha ao enviar e-mail de verificação:", erro);
        return false;
    }
}

// Tempo mínimo entre dois pedidos de reenvio para o mesmo usuário
const INTERVALO_REENVIO_SEGUNDOS = 60;

export async function reenviarVerificacao(email: string) {
    if (typeof email !== "string" || !email.trim()) {
        throw new AppError("Informe o e-mail", 400, [
            { campo: "email", mensagem: "Informe o e-mail do cadastro" }
        ]);
    }

    const emailNormalizado = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalizado)) {
        throw new AppError("Informe um email válido", 400, [
            { campo: "email", mensagem: "Informe um email válido" }
        ]);
    }

    // A resposta é sempre a mesma, exista ou não o e-mail,
    // para não revelar quais e-mails estão cadastrados.
    const respostaPadrao = {
        mensagem: "Se este e-mail estiver cadastrado e ainda não confirmado, enviaremos um novo link de verificação."
    };

    const usuario = await usuarioDAO.buscarPorEmail(emailNormalizado);

    if (!usuario || usuario.email_verificado) {
        return respostaPadrao;
    }

    const segundos =
        await verificacaoEmailDAO.segundosDesdeUltimoToken(usuario.id);

    if (segundos !== null && segundos < INTERVALO_REENVIO_SEGUNDOS) {
        throw new AppError(
            `Aguarde ${INTERVALO_REENVIO_SEGUNDOS - segundos} segundos para pedir um novo e-mail.`,
            429
        );
    }

    // Invalida os links antigos: só o novo passa a funcionar.
    await verificacaoEmailDAO.apagarTokensDoUsuario(usuario.id);

    const enviado = await gerarEEnviarVerificacao(
        usuario.id,
        usuario.nome,
        emailNormalizado
    );

    if (!enviado) {
        throw new AppError(
            "Não foi possível enviar o e-mail agora. Tente novamente em alguns minutos.",
            502
        );
    }

    return respostaPadrao;
}

export async function login(email: string, senha: string, userAgent?: string) {

    if (typeof email !== "string" || typeof senha !== "string") {
        throw new AppError("Email e senha são obrigatórios", 400);
    }

    if (!email || !senha) {
        throw new AppError("todos os campos sao obrigatorios", 400);
    }

    const emailNormalizado = email.trim().toLowerCase();

    const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!formatoEmail.test(emailNormalizado)) {
        throw new AppError("Email invalido", 400)
    }

    const usuarios = await usuarioDAO.login(emailNormalizado);

    if (usuarios.length === 0) {
        throw new AppError("Email ou senha invalidos", 400);
    }

    const usuario = usuarios[0];

    if (!usuario.senha) {
        throw new AppError("Usuário sem senha cadastrada", 500);
    }


    const senhaValida = await compararSenhas(senha, usuario.senha)

    if (!senhaValida) {
        throw new AppError("Email ou senha invalidos", 400);
    }

    if (usuario.status === false) {
        throw new AppError("Usuario inativo", 403);
    }
    // Impede login antes da confirmação do e-mail
    if (!usuario.email_verificado) {
        throw new AppError(
            "Confirme seu e-mail antes de realizar o login",
            403
        );
    }

    const secret = process.env.JWT_SECRET;

    if (!secret) {
        throw new Error("JWT_SECRET não configurado");
    }
    const sessao = await sessionService.criar(usuario.id, userAgent);

    const token = jwt.sign(
        {
            id: usuario.id,
            email: usuario.email,
            tipo: usuario.tipo,
            sessionId: sessao.id
        },
        secret,
        {
            // O token vale o mesmo tempo que a sessão. A cada requisição
            // o authMiddleware confere no banco se a sessão segue ativa,
            // então logout e revogação continuam funcionando na hora.
            expiresIn: Math.floor(
                (sessao.expiresAt.getTime() - Date.now()) / 1000
            )
        }
    );

    return { token, expiresAt: sessao.expiresAt };
}


export async function me(id: number) {

    if (!id) {
        throw new AppError("id não informado", 400);
    }

    const usuarios = await usuarioDAO.me(id)

    if (usuarios.length === 0) {
        throw new AppError("Usuário não encontrado", 400);
    }

    const usuario = {
        id: usuarios[0].id,
        nome: usuarios[0].nome,
        email: usuarios[0].email,
        tipo: usuarios[0].tipo,
        status: usuarios[0].status,
        data_criacao: usuarios[0].data_criacao,
        data_atualizacao: usuarios[0].data_atualizacao
    }

    return usuario
}

export async function editar(nome: string, id: number) {
    if (typeof nome !== "string") {
        throw new AppError("Nome e email são obrigatórios", 400);
    }

    if (!nome.trim()) {
        throw new AppError("Todos os dados são obrigatorios", 400);
    }

    if (nome.trim().length < 3) {
        throw new AppError("Nome deve ter no mínimo 3 caracteres", 400, [
            { campo: "nome", mensagem: "Nome deve ter no mínimo 3 caracteres" }
        ]);
    }

    if (nome.trim().length > LIMITES.nomeUsuario) {
        throw new AppError(`Nome deve ter no máximo ${LIMITES.nomeUsuario} caracteres`, 400, [
            { campo: "nome", mensagem: `Nome deve ter no máximo ${LIMITES.nomeUsuario} caracteres` }
        ]);
    }


    const resultado = await usuarioDAO.editar(nome.trim(), id)

    return resultado
}


export async function reauth(senhaAtual: string, id: number) {

    if (typeof senhaAtual !== "string") {
        throw new AppError("Senha atual é obrigatória", 400);
    }

    if (!id) {
        throw new AppError("ID não informado", 400);
    }

    if (!senhaAtual) {
        throw new AppError("Senha atual é obrigatória", 400);
    }

    const usuarios = await usuarioDAO.me(id);

    if (usuarios.length === 0) {
        throw new AppError("Usuário não encontrado", 404);
    }

    const usuario = usuarios[0]

    if (!usuario.senha) {
        throw new AppError("Usuário sem senha cadastrada", 500);
    }

    const senhaValida = await compararSenhas(
        senhaAtual,
        usuario.senha
    );

    if (!senhaValida) {
        throw new AppError("Senha atual inválida", 401);
    }

    const secret = process.env.JWT_SECRET;

    if (!secret) {
        throw new Error("JWT_SECRET não configurado");
    }

    const reauthToken = jwt.sign(
        {
            id: usuario.id,
            tipo: "REAUTH"
        },
        secret,
        {
            expiresIn: "5m"
        }
    );

    return reauthToken
}


export async function alterarSenha(senhaNova: string, id: number, sessaoAtual: string) {
    if (typeof senhaNova !== "string") {
        throw new AppError("Nova senha é obrigatoria para auteraçao", 400);
    }


    if (!id) {
        throw new AppError("ID não informado", 400);
    }

    if (!senhaNova) {
        throw new AppError("Nova senha é obrigatoria para auteraçao", 400);
    }

    if (senhaNova.length < 8) {
        throw new AppError("Senha deve ter no mínimo 8 caracteres", 400);
    }

    if (bytes(senhaNova) > LIMITES.senhaBytes) {
        throw new AppError(`Senha deve ter no máximo ${LIMITES.senhaBytes} caracteres`, 400);
    }

    const usuarios = await usuarioDAO.me(id)

    if (usuarios.length === 0) {
        throw new AppError("Usuário não encontrado", 404);
    }

    const usuario = usuarios[0];

    if (!usuario.senha) {
        throw new AppError("Usuário sem senha cadastrada", 500);
    }

    const senhaValida = await compararSenhas(senhaNova, usuario.senha);

    if (senhaValida) {
        throw new AppError("A nova senha não pode ser igual à senha atual", 400);
    }

    const senha = await criptografar(senhaNova)

    const resultado = await usuarioDAO.alterarSenha(senha, id, sessaoAtual);

    return resultado
}

export async function verificarEmail(token: string) {
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
        throw new AppError("Token inválido", 400);
    }

    // Gera o hash do token recebido
    const { createHash } = await import("node:crypto");

    const tokenHash = createHash("sha256")
        .update(token)
        .digest("hex");

    // Procura o token no banco
    const registro = await verificacaoEmailDAO.buscarToken(tokenHash);

    if (!registro) {
        throw new AppError("Token inválido", 400);
    }

    // Verifica se o token expirou

    // Verifica se o token expirou
    if (new Date(registro.expira_em).getTime() <= Date.now()) {
        throw new AppError("Token expirado", 400);
    }

    // Confirma o e-mail e invalida o token utilizado
    const confirmado = await verificacaoEmailDAO.confirmarEmail(tokenHash);

    if (!confirmado) {
        throw new AppError("Token inválido, expirado ou já utilizado", 400);
    }

    return {
        mensagem: "E-mail confirmado com sucesso!"
    };

}

// ---------- Esqueci minha senha ----------
import * as recuperacaoSenhaDAO from "../dao/recuperacaoSenhaDAO";
import { FRONTEND_URL } from "../config/urls";
import { createHash } from "node:crypto";

const RESPOSTA_RECUPERACAO = {
    mensagem: "Se este e-mail estiver cadastrado, enviaremos um link para criar uma nova senha."
};

// Sempre responde igual, exista ou não a conta, para não revelar
// quais e-mails estão cadastrados.
export async function solicitarRecuperacao(email: unknown) {
    if (typeof email !== "string" || !email.trim()) {
        throw new AppError("Informe o e-mail", 400, [{ campo: "email", mensagem: "Informe o e-mail do cadastro" }]);
    }
    const emailNormalizado = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalizado) || emailNormalizado.length > LIMITES.email) {
        throw new AppError("Informe um email válido", 400, [{ campo: "email", mensagem: "Informe um email válido" }]);
    }

    const usuario = await usuarioDAO.buscarPorEmail(emailNormalizado);
    if (!usuario) return RESPOSTA_RECUPERACAO;

    // No máximo um e-mail por minuto para a mesma conta (sem avisar, para não vazar quem existe)
    const segundos = await recuperacaoSenhaDAO.segundosDesdeUltimo(usuario.id);
    if (segundos !== null && segundos < INTERVALO_REENVIO_SEGUNDOS) return RESPOSTA_RECUPERACAO;

    await recuperacaoSenhaDAO.apagarDoUsuario(usuario.id);
    const { token, tokenHash } = gerarTokenEmail();
    await recuperacaoSenhaDAO.salvarToken(usuario.id, tokenHash);

    const link = `${FRONTEND_URL}/redefinir-senha?token=${token}`;
    try {
        await enviarEmail(
            emailNormalizado,
            "Redefinir sua senha - NODSystems",
            `Olá, ${usuario.nome}!

Recebemos um pedido para redefinir a senha da sua conta no NODSystems.

Clique no link abaixo para criar uma nova senha:

${link}

Este link expira em ${recuperacaoSenhaDAO.VALIDADE_MINUTOS} minutos e só pode ser usado uma vez.

Se você não pediu isso, ignore esta mensagem: sua senha continua a mesma.`
        );
    } catch (erro) {
        console.error("Falha ao enviar e-mail de recuperação de senha:", erro);
    }

    return RESPOSTA_RECUPERACAO;
}

function hashDoToken(token: unknown): string {
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
        throw new AppError("Link inválido ou expirado. Peça um novo.", 400);
    }
    return createHash("sha256").update(token).digest("hex");
}

export async function conferirTokenRecuperacao(token: unknown) {
    const valido = await recuperacaoSenhaDAO.tokenValido(hashDoToken(token));
    if (!valido) throw new AppError("Link inválido ou expirado. Peça um novo.", 400);
    return { valido: true };
}

export async function redefinirSenha(token: unknown, senha: unknown) {
    const tokenHash = hashDoToken(token);

    if (typeof senha !== "string" || senha.length < 8) {
        throw new AppError("Senha inválida", 400, [{ campo: "senha", mensagem: "A senha deve ter pelo menos 8 caracteres" }]);
    }
    if (bytes(senha) > LIMITES.senhaBytes) {
        throw new AppError("Senha inválida", 400, [{ campo: "senha", mensagem: `A senha deve ter no máximo ${LIMITES.senhaBytes} caracteres` }]);
    }

    const ok = await recuperacaoSenhaDAO.redefinir(tokenHash, await criptografar(senha));
    if (!ok) throw new AppError("Link inválido ou expirado. Peça um novo.", 400);

    return { mensagem: "Senha alterada! Entre com a nova senha." };
}
