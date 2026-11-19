import { AppError } from "../config/AppError";
import * as adminDAO from "../dao/adminDAO";

interface DadosPlano {
    nome: unknown;
    slug: unknown;
    preco: unknown;
    limite_usuarios: unknown;
    limite_produtos: unknown;
}

export async function criarPlano(dados: DadosPlano) {

    // Nome
    if (typeof dados.nome !== "string" || !dados.nome.trim()) {
        throw new AppError("O nome do plano é obrigatório", 400);
    }

    const nome = dados.nome.trim();

    if (nome.length > 80) {
        throw new AppError("O nome do plano deve ter no máximo 80 caracteres", 400);
    }

    // Slug
    if (typeof dados.slug !== "string" || !dados.slug.trim()) {
        throw new AppError("O slug do plano é obrigatório", 400);
    }

    const slug = dados.slug.trim();

    if (slug.length > 50) {
        throw new AppError("O slug deve ter no máximo 50 caracteres", 400);
    }

    // Permite apenas letras minúsculas, números e hífens.
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        throw new AppError(
            "O slug deve conter apenas letras minúsculas, números e hífens",
            400
        );
    }

    // Preço
    if (
        typeof dados.preco !== "number" ||
        !Number.isFinite(dados.preco) ||
        dados.preco < 0 ||
        dados.preco > 99999999.99 ||
        Math.abs(dados.preco * 100 - Math.round(dados.preco * 100)) > 0.000001
    ) {
        throw new AppError(
            "O preço deve ser um número válido, positivo e com no máximo duas casas decimais",
            400
        );
    }

    // Limite de usuários
    if (
        !Number.isSafeInteger(dados.limite_usuarios) ||
        (dados.limite_usuarios as number) < 1
    ) {
        throw new AppError(
            "O limite de usuários deve ser um número inteiro maior que zero",
            400
        );
    }

    // Limite de produtos
    let limite_produtos: number | null = null;

    if (dados.limite_produtos !== undefined && dados.limite_produtos !== null) {

        if (
            !Number.isSafeInteger(dados.limite_produtos) ||
            (dados.limite_produtos as number) < 1
        ) {
            throw new AppError(
                "O limite de produtos deve ser um número inteiro maior que zero ou null",
                400
            );
        }

        limite_produtos = dados.limite_produtos as number;
    }

    try {
        const resultado = await adminDAO.criarPlano({
            nome,
            slug,
            preco: dados.preco,
            limite_usuarios: dados.limite_usuarios as number,
            limite_produtos
        });

        return resultado.insertId;

    } catch (error: any) {

        // Verifica se o slug já existe.
        if (error.code === "ER_DUP_ENTRY") {
            throw new AppError("Já existe um plano com esse slug", 409);
        }

        throw error;
    }
}


export async function listarPlanos() {
    const planos = await adminDAO.listarPlanos();

    return planos;
}

export async function buscarPlanoPorId(id: number) {

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new AppError("ID do plano inválido", 400);
    }

    const plano = await adminDAO.buscarPlanoPorId(id);

    if (!plano) {
        throw new AppError("Plano não encontrado", 404);
    }

    return plano;
}


interface DadosEdicaoPlano {
    nome: unknown;
    slug: unknown;
    preco: unknown;
    limite_usuarios: unknown;
    limite_produtos: unknown;
}


export async function editarPlano(id: number, dados: DadosEdicaoPlano) {

    // Validação do ID
    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new AppError("ID do plano inválido", 400);
    }

    // Verifica se o plano existe
    const planoExistente = await adminDAO.buscarPlanoPorId(id);

    if (!planoExistente) {
        throw new AppError("Plano não encontrado", 404);
    }

    // Verifica se todos os campos foram enviados
    const camposObrigatorios = [
        "nome",
        "slug",
        "preco",
        "limite_usuarios",
        "limite_produtos"
    ];

    for (const campo of camposObrigatorios) {
        if (!Object.prototype.hasOwnProperty.call(dados, campo)) {
            throw new AppError(`O campo ${campo} é obrigatório`, 400);
        }
    }

    // Nome
    if (typeof dados.nome !== "string" || !dados.nome.trim()) {
        throw new AppError("O nome do plano é obrigatório", 400);
    }

    const nome = dados.nome.trim();

    if (nome.length > 80) {
        throw new AppError("O nome deve ter no máximo 80 caracteres", 400);
    }

    // Slug
    if (typeof dados.slug !== "string" || !dados.slug.trim()) {
        throw new AppError("O slug do plano é obrigatório", 400);
    }

    const slug = dados.slug.trim();

    if (slug.length > 50 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        throw new AppError("Slug inválido", 400);
    }

    // Preço
    if (
        typeof dados.preco !== "number" ||
        !Number.isFinite(dados.preco) ||
        dados.preco < 0 ||
        dados.preco > 99999999.99 ||
        Math.abs(dados.preco * 100 - Math.round(dados.preco * 100)) > 0.000001
    ) {
        throw new AppError(
            "O preço deve ser um número válido, não negativo e com no máximo duas casas decimais",
            400
        );
    }

    // Limite de usuários
    if (
        !Number.isSafeInteger(dados.limite_usuarios) ||
        (dados.limite_usuarios as number) < 1
    ) {
        throw new AppError(
            "O limite de usuários deve ser um número inteiro maior que zero",
            400
        );
    }

    // Limite de produtos
    if (
        !Number.isSafeInteger(dados.limite_produtos) ||
        (dados.limite_produtos as number) < 1
    ) {
        throw new AppError(
            "O limite de produtos deve ser um número inteiro maior que zero",
            400
        );
    }

    const limite_produtos = dados.limite_produtos as number;

    try {
        await adminDAO.editarPlano(id, {
            nome,
            slug,
            preco: dados.preco,
            limite_usuarios: dados.limite_usuarios as number,
            limite_produtos
        });

    } catch (error: any) {

        if (error.code === "ER_DUP_ENTRY") {
            throw new AppError("Já existe outro plano com esse slug", 409);
        }

        throw error;
    }
}


export async function alterarStatusPlano(id: number, ativo: unknown) {

    // Validação do ID
    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new AppError("ID do plano inválido", 400);
    }

    // Validação do status
    if (typeof ativo !== "boolean") {
        throw new AppError("O campo ativo deve ser true ou false", 400);
    }

    // Verifica se o plano existe
    const planoExistente = await adminDAO.buscarPlanoPorId(id);

    if (!planoExistente) {
        throw new AppError("Plano não encontrado", 404);
    }

    await adminDAO.alterarStatusPlano(id, ativo);
}