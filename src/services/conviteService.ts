
import * as conviteDAO from "../dao/conviteDAO";
import * as usuariosDAO from "../dao/usuarioDAO";
import { gerarTokenEmail } from "../utils/tokenEmailUtil";
import { enviarEmail } from "./emailService";
import { createHash } from "node:crypto";
import * as empresaDAO from "../dao/empresaDAO";
import * as cargoDAO from "../dao/cargoDAO";
import { AppError } from "../config/AppError";
import { LIMITES, somenteDigitos, telefoneValido } from "../utils/validacao";
import { FRONTEND_URL } from "../config/urls";

export async function enviarConvite(
    empresaId: number,
    nome: string,
    email: string,
    telefone: string | null,
    cargoId: number,
    convidadoPor: number
) {
    // Validar os dados recebidos
    if (!Number.isInteger(empresaId) || empresaId <= 0) {
        throw new AppError("Empresa inválida.", 400);
    }

    if (!Number.isInteger(convidadoPor) || convidadoPor <= 0) {
        throw new AppError("Usuário responsável pelo convite inválido.", 400);
    }

    if (typeof nome !== "string" || nome.trim().length === 0) {
        throw new AppError("O nome do funcionário é obrigatório.", 400, [
            { campo: "nome", mensagem: "Informe o nome do funcionário." }
        ]);
    }

    if (nome.trim().length < 3 || nome.trim().length > LIMITES.nomeFuncionario) {
        throw new AppError(`O nome deve ter entre 3 e ${LIMITES.nomeFuncionario} caracteres.`, 400, [
            { campo: "nome", mensagem: `O nome deve ter entre 3 e ${LIMITES.nomeFuncionario} caracteres.` }
        ]);
    }

    // Telefone é opcional; se vier, guarda só os dígitos
    let telefoneNormalizado: string | null = null;

    if (telefone !== null && telefone !== undefined && String(telefone).trim() !== "") {
        telefoneNormalizado = somenteDigitos(String(telefone));

        if (!telefoneValido(telefoneNormalizado)) {
            throw new AppError("Telefone inválido.", 400, [
                { campo: "telefone", mensagem: "Informe DDD + número (10 ou 11 dígitos)." }
            ]);
        }
    }

    if (typeof email !== "string" || email.trim().length === 0) {
        throw new AppError("O e-mail é obrigatório.", 400, [
            { campo: "email", mensagem: "Informe o e-mail do funcionário." }
        ]);
    }

    const emailNormalizado = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalizado) || emailNormalizado.length > LIMITES.email) {
        throw new AppError("O e-mail informado é inválido.", 400, [
            { campo: "email", mensagem: "Informe um e-mail válido." }
        ]);
    }

    if (!Number.isInteger(cargoId) || cargoId <= 0) {
        throw new AppError("O cargo informado é inválido.", 400, [
            { campo: "cargoId", mensagem: "Selecione um cargo válido." }
        ]);
    }

    // Verifica se a empresa existe e está ativa
    const statusEmpresa = await empresaDAO.buscarStatus(empresaId);

    if (statusEmpresa === null) {
        throw new AppError("Empresa não encontrada.", 404);
    }

    if (statusEmpresa !== "ATIVA") {
        throw new AppError(
            "Esta empresa está suspensa e não pode convidar funcionários.",
            403
        );
    }

    // Verifica se o cargo pertence à empresa ou é global
    const cargoValido = await cargoDAO.buscarCargoValido(
        cargoId,
        empresaId
    );

    if (!cargoValido) {
        throw new AppError(
            "O cargo informado não é válido para esta empresa.",
            400,
            [{ campo: "cargoId", mensagem: "Selecione um cargo válido." }]
        );
    }

    // Verifica se já existe um convite pendente
    const conviteExistente = await conviteDAO.buscarPendentePorEmail(
        empresaId,
        emailNormalizado
    );

    if (conviteExistente) {
        throw new AppError(
            "Já existe um convite pendente para este e-mail.",
            409
        );
    }

    // Verifica se o e-mail pertence a um usuário já cadastrado
    const usuarioExistente = await usuariosDAO.buscarPorEmail(
        emailNormalizado
    );

    // Se já tem conta, não pode ser alguém que já faz parte da empresa
    if (usuarioExistente) {
        const vinculo = await empresaDAO.buscarStatusPorUsuario(
            empresaId,
            usuarioExistente.id
        );

        if (vinculo !== null) {
            throw new AppError(
                "Esta pessoa já faz parte da empresa.",
                409
            );
        }
    }

    // Verifica o limite de usuários do plano
    const plano = await empresaDAO.buscarPlanoDaEmpresa(empresaId);

    if (!plano) {
        throw new AppError("Plano da empresa não encontrado.", 404);
    }

    const totalUsuarios =
        await empresaDAO.contarUsuariosAtivosPorEmpresa(empresaId);

    const convitesPendentes =
        await conviteDAO.contarPendentesPorEmpresa(empresaId);

    const totalOcupado = totalUsuarios + convitesPendentes;

    if (totalOcupado >= plano.limite_usuarios) {
        throw new AppError(
            "Sua empresa atingiu o limite de usuários do plano atual.",
            409
        );
    }

    // Gera o token e seu hash
    const { token, tokenHash } = gerarTokenEmail();

    // Define validade de 24 horas
    const expiraEm = new Date(Date.now() + 24 * 60 * 60 * 1000);

    // Salva o convite e cria o funcionário como CONVIDADO
    const conviteId = await conviteDAO.criar(
        empresaId,
        nome.trim(),
        emailNormalizado,
        telefoneNormalizado,
        cargoId,
        tokenHash,
        convidadoPor,
        expiraEm
    );

    // Monta o link de aceitação
    const link = `${FRONTEND_URL}/aceitar-convite?token=${token}`;

    const mensagem = `
Olá, ${nome.trim()}!

Você recebeu um convite para fazer parte de uma empresa no NodSystem.

${usuarioExistente
            ? "Entre na sua conta NodSystem e aceite o convite."
            : "Crie sua conta no NodSystem, confirme seu e-mail e depois aceite o convite."
        }

Para continuar, acesse o link abaixo:

${link}

Este convite expira em 24 horas.

Se você não esperava este convite, pode ignorar este e-mail.
    `;

    try {
        await enviarEmail(
            emailNormalizado,
            "Convite para participar de uma empresa - NodSystem",
            mensagem
        );
    } catch (erro) {
        console.error("Falha ao enviar e-mail de convite:", erro);

        // Cancela o convite para que possa ser reenviado na hora,
        // em vez de ficar bloqueado por 24 horas.
        await conviteDAO.cancelar(conviteId);

        throw new AppError(
            "Não foi possível enviar o e-mail do convite. Tente novamente.",
            502
        );
    }

    return {
        mensagem: "Convite enviado com sucesso."
    };
}

// Aceitar um convite pelo token ou pelo ID

export async function aceitarConvite(identificador: { token?: string; conviteId?: number }, usuarioId: number) {
    if (!Number.isInteger(usuarioId) || usuarioId <= 0) {
        throw new AppError("Usuário inválido.", 400);
    }

    let convite;

    // Busca pelo token do e-mail
    if (
        typeof identificador.token === "string" &&
        identificador.token.trim().length > 0
    ) {
        const tokenHash = createHash("sha256")
            .update(identificador.token)
            .digest("hex");

        convite = await conviteDAO.buscarPorToken(tokenHash);

        // Busca pelo ID da notificação
    } else if (
        Number.isSafeInteger(identificador.conviteId) &&
        identificador.conviteId! > 0
    ) {
        convite = await conviteDAO.buscarPorId(
            identificador.conviteId!
        );

    } else {
        throw new AppError(
            "Informe um token ou o ID do convite.",
            400
        );
    }

    if (!convite) {
        throw new AppError("Convite não encontrado.", 404);
    }

    if (convite.status !== "PENDENTE") {
        throw new AppError(
            "Este convite não está mais disponível.",
            409
        );
    }


    //fazer com que os convites espirados tenhao o status mudado no banco 
    if (new Date(convite.expira_em).getTime() <= Date.now()) {
        //mudando o status do convite manualmente se ele estiver EXPIRADO
        await conviteDAO.atualizarStatus(convite.id, "EXPIRADO");
        throw new AppError("Este convite expirou.", 410);
    }

    // Busca o usuário autenticado
    const usuarios = await usuariosDAO.me(usuarioId);
    const usuario = usuarios[0];

    if (!usuario) {
        throw new AppError("Usuário não encontrado.", 404);
    }

    if (!usuario.email_verificado) {
        throw new AppError(
            "Confirme seu e-mail antes de aceitar o convite.",
            403
        );
    }

    // Confere se o e-mail corresponde ao convite
    if (
        usuario.email.trim().toLowerCase() !==
        convite.email.trim().toLowerCase()
    ) {
        throw new AppError(
            "Este convite pertence a outro endereço de e-mail.",
            403
        );
    }

    // Verifica se a empresa está ativa
    const statusEmpresa = await empresaDAO.buscarStatus(
        convite.empresa_id
    );

    if (statusEmpresa === null) {
        throw new AppError("Empresa não encontrada.", 404);
    }

    if (statusEmpresa !== "ATIVA") {
        throw new AppError(
            "Esta empresa está suspensa e não pode receber funcionários.",
            403
        );
    }

    // Verifica se o cargo é válido
    const cargoValido = await cargoDAO.buscarCargoValido(
        convite.cargo_id,
        convite.empresa_id
    );

    if (!cargoValido) {
        throw new AppError(
            "O cargo deste convite não é válido para esta empresa.",
            400
        );
    }

    // Realiza a aceitação
    const resultado = await conviteDAO.aceitar(
        convite.id,
        convite.empresa_id,
        usuario.id,
        convite.email
    );

    if (!resultado) {
        throw new AppError(
            "Não foi possível aceitar o convite. Ele pode já ter sido utilizado ou você já pertence a esta empresa.",
            409
        );
    }

    return {
        mensagem: "Convite aceito com sucesso."
    };
}


// Cancelar um convite pendente (pelo ID do convite ou do funcionário)
export async function cancelarConvite(
    empresaId: number,
    identificador: { conviteId?: unknown; funcionarioId?: unknown }
) {
    const conviteId = identificador.conviteId === undefined || identificador.conviteId === null
        ? undefined
        : Number(identificador.conviteId);

    const funcionarioId = identificador.funcionarioId === undefined || identificador.funcionarioId === null
        ? undefined
        : Number(identificador.funcionarioId);

    const valido = (id: number | undefined) =>
        id !== undefined && Number.isSafeInteger(id) && id > 0;

    if (!valido(conviteId) && !valido(funcionarioId)) {
        throw new AppError("Informe o ID do convite ou do funcionário.", 400, [
            { campo: "conviteId", mensagem: "Informe conviteId ou funcionarioId" }
        ]);
    }

    const convite = await conviteDAO.cancelarDaEmpresa(
        empresaId,
        valido(conviteId) ? { conviteId } : { funcionarioId }
    );

    return {
        mensagem: "Convite cancelado com sucesso.",
        conviteId: convite.id
    };
}
