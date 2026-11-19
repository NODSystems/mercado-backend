
import * as empresaDAO from "../dao/empresaDAO";
import type { DadosEmpresa, EmpresaResumo } from "../dao/empresaDAO";
import { AppError } from "../config/AppError";

const LIMITE_EMPRESAS_FREE = 2;

const ESTADOS_VALIDOS = [
    "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES",
    "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR",
    "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC",
    "SP", "SE", "TO"
];

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validarId(id: number, mensagem: string): void {
    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new AppError(mensagem, 400);
    }
}

function validarDadosObrigatorios(dados: DadosEmpresa): void {
    const camposObrigatorios: (keyof DadosEmpresa)[] = [
        "razao_social",
        "tipo_negocio",
        "telefone",
        "email_comercial",
        "cep",
        "estado",
        "cidade",
        "rua",
        "numero"
    ];

    const erros: { campo: string; mensagem: string }[] = [];

    for (const campo of camposObrigatorios) {
        const valor = dados[campo];

        if (typeof valor !== "string" || !valor.trim()) {
            erros.push({
                campo,
                mensagem: `O campo ${campo} é obrigatório`
            });
        }
    }

    if (erros.length > 0) {
        throw new AppError(
            "Verifique os campos obrigatórios",
            400,
            erros
        );
    }

    if (
        dados.nome_fantasia != null &&
        typeof dados.nome_fantasia !== "string"
    ) {
        throw new AppError("Nome fantasia inválido", 400);
    }

    if (
        dados.cnpj != null &&
        typeof dados.cnpj !== "string"
    ) {
        throw new AppError("CNPJ inválido", 400);
    }
}

function normalizarEValidarDados(
    dados: DadosEmpresa
): DadosEmpresa {
    if (
        !dados ||
        typeof dados !== "object" ||
        Array.isArray(dados)
    ) {
        throw new AppError("Dados da empresa inválidos", 400);
    }

    validarDadosObrigatorios(dados);

    const email = dados.email_comercial.trim().toLowerCase();

    if (!REGEX_EMAIL.test(email)) {
        throw new AppError("E-mail comercial inválido", 400);
    }

    const cnpjInformado = dados.cnpj?.trim() ?? "";
    const cnpj = cnpjInformado
        ? cnpjInformado.replace(/\D/g, "")
        : null;

    if (cnpj !== null && !/^\d{14}$/.test(cnpj)) {
        throw new AppError(
            "O CNPJ deve conter 14 dígitos",
            400
        );
    }

    const cep = dados.cep.replace(/\D/g, "");

    if (!/^\d{8}$/.test(cep)) {
        throw new AppError(
            "CEP inválido. Informe 8 dígitos",
            400
        );
    }

    const estado = dados.estado.trim().toUpperCase();

    if (!ESTADOS_VALIDOS.includes(estado)) {
        throw new AppError(
            "Estado inválido. Informe uma UF válida",
            400
        );
    }

    const telefone = dados.telefone.replace(/\D/g, "");

    if (telefone.length < 10 || telefone.length > 11) {
        throw new AppError(
            "Telefone inválido. Informe DDD e número válido",
            400
        );
    }

    return {
        razao_social: dados.razao_social.trim(),
        nome_fantasia: dados.nome_fantasia?.trim() || null,
        cnpj,
        tipo_negocio: dados.tipo_negocio.trim(),
        telefone,
        email_comercial: email,
        cep,
        estado,
        cidade: dados.cidade.trim(),
        rua: dados.rua.trim(),
        numero: dados.numero.trim()
    };
}

export async function criar(
    dados: DadosEmpresa,
    usuarioId: number
): Promise<number> {
    validarId(usuarioId, "Usuário inválido");

    const dadosValidados = normalizarEValidarDados(dados);

    // O DAO verifica o limite dentro da transação.
    return empresaDAO.criar(
        dadosValidados,
        usuarioId,
        LIMITE_EMPRESAS_FREE
    );
}

// Lista os resumos das empresas vinculadas ao usuário,
// incluindo o cargo que ele possui em cada empresa.
export async function listarPorUsuario(
    usuarioId: number
): Promise<EmpresaResumo[]> {
    validarId(usuarioId, "Usuário inválido");

    return empresaDAO.listarPorUsuario(usuarioId);
}

// Retorna os dados completos de uma empresa vinculada ao usuário.
export async function buscarPorUsuario(
    empresaId: number,
    usuarioId: number
) {
    validarId(empresaId, "Empresa inválida");
    validarId(usuarioId, "Usuário inválido");

    const resultado = await empresaDAO.buscarPorUsuario(
        empresaId,
        usuarioId
    );

    if (!resultado) {
        throw new AppError("Empresa não encontrada", 404);
    }

    return resultado;
}

export async function editar(
    empresaId: number,
    usuarioId: number,
    dados: DadosEmpresa
) {
    validarId(empresaId, "Empresa inválida");
    validarId(usuarioId, "Usuário inválido");

    const dadosValidados = normalizarEValidarDados(dados);

    // O DAO permite editar somente se o usuário for proprietário.
    const atualizada = await empresaDAO.editar(
        empresaId,
        usuarioId,
        dadosValidados
    );

    if (!atualizada) {
        throw new AppError(
            "Empresa não encontrada ou você não tem autorização para editá-la",
            404
        );
    }

    const empresaAtualizada = await empresaDAO.buscarPorUsuario(
        empresaId,
        usuarioId
    );

    if (!empresaAtualizada) {
        throw new AppError(
            "Empresa não encontrada após a atualização",
            404
        );
    }

    return empresaAtualizada;
}

export async function apagar(
    empresaId: number,
    usuarioId: number
): Promise<boolean> {
    validarId(empresaId, "Empresa inválida");
    validarId(usuarioId, "Usuário inválido");

    const resultado = await empresaDAO.apagar(
        empresaId,
        usuarioId
    );

    if (!resultado) {
        throw new AppError(
            "Empresa não encontrada ou você não tem autorização para excluí-la",
            404
        );
    }

    return resultado;
}
