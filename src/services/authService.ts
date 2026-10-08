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
    }

    // 3. Verificar formato do email
    const emailNormalizado = email.trim().toLowerCase();

    const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!formatoEmail.test(emailNormalizado)) {
        erros.push({
            campo: "email",
            mensagem: "Informe um email válido"
        });
    }

    // 4. Verificar tamanho da senha
    if (senha.length < 8) {
        erros.push({
            campo: "senha",
            mensagem: "A senha deve ter pelo menos 8 caracteres"
        });
    }

    if (erros.length > 0) {
        throw new AppError("Erro ao cadastrar", 400, erros);
    }

    // 5. Verificar se o email já está cadastrado
    const usuarioExistente =
        await usuarioDAO.buscarPorEmail(emailNormalizado);

    if (usuarioExistente) {
        throw new AppError("Este email já está cadastrado", 400);
    }

    // Criptografando a senha antes de mandar para o banco de dados
    const senhaHash = await criptografar(senha);

    // 6. Cadastrar usuário
    const resultado = await usuarioDAO.criar(
        nome.trim(),
        emailNormalizado,
        senhaHash
    );

    // Gera o token de confirmação
    const { token, tokenHash } = gerarTokenEmail();

    // Salva o hash do token no banco

    await verificacaoEmailDAO.salvarToken(
        resultado.insertId,
        tokenHash
    );

    // Monta o link de confirmação
    const linkConfirmacao =
        `http://localhost:3333/auth/verificar-email?token=${token}`;

    // Envia o e-mail de confirmação
    await enviarEmail(
        emailNormalizado,
        "Confirme seu e-mail - NODSystems",
        `Olá, ${nome.trim()}!

Bem-vindo ao NODSystems!

Clique no link abaixo para confirmar seu e-mail:

${linkConfirmacao}

Este link expira em 30 minutos.

Se você não realizou esse cadastro, ignore esta mensagem.`
    );

    return resultado;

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
            expiresIn: "1h"
        }
    );

    return token;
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

export async function editar(nome: string, email: string, id: number) {
    if (typeof nome !== "string" || typeof email !== "string") {
        throw new AppError("Nome e email são obrigatórios", 400);
    }

    if (!nome.trim() || !email.trim()) {
        throw new AppError("Todos os dados são obrigatorios", 400);
    }

    if (nome.trim().length < 3) {
        throw new AppError("Nome deve ter mais de 3 letras", 400);
    }

    const emailNormalizado = email.trim().toLowerCase();

    const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!formatoEmail.test(emailNormalizado)) {
        throw new AppError("Email invalido", 400)
    }

    const emailVerificado = await usuarioDAO.buscarPorEmail(emailNormalizado, id)

    if (emailVerificado) {
        throw new AppError("email já cadastrado", 400);
    }

    const resultado = await usuarioDAO.editar(nome.trim(), emailNormalizado, id)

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


export async function alterarSenha(senhaNova: string, id: number) {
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

    const resultado = await usuarioDAO.alterarSenha(senha, id);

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
