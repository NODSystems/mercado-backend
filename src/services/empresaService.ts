
import * as empresaDAO from "../dao/empresaDAO";
import type { DadosEmpresa, EmpresaResumo } from "../dao/empresaDAO";
import { AppError } from "../config/AppError";
import { cancelarAntesDeApagar } from "./assinaturaService";
import {
    cnpjValido,
    ESTADOS_VALIDOS,
    LIMITES,
    REGEX_EMAIL,
    somenteDigitos,
    telefoneValido,
    type ErroCampo
} from "../utils/validacao";

const LIMITE_EMPRESAS_FREE = 2;

function validarId(id: number, mensagem: string): void {
    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new AppError(mensagem, 400);
    }
}

// Nome amigável de cada campo, usado nas mensagens de erro
const NOMES_CAMPOS: Record<string, string> = {
    razao_social: "Razão social",
    nome_fantasia: "Nome fantasia",
    cnpj: "CNPJ",
    tipo_negocio: "Tipo de negócio",
    telefone: "Telefone",
    email_comercial: "E-mail comercial",
    cep: "CEP",
    estado: "Estado",
    cidade: "Cidade",
    rua: "Rua",
    numero: "Número"
};

// Valida todos os campos de uma vez e devolve TODOS os erros, cada um
// com o campo correspondente, para o frontend marcar o campo certo.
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

    const erros: ErroCampo[] = [];

    const texto = (campo: keyof DadosEmpresa): string => {
        const valor = dados[campo];
        return typeof valor === "string" ? valor.trim() : "";
    };

    const obrigatorio = (campo: keyof DadosEmpresa, limite: number): string => {
        const valor = texto(campo);

        if (!valor) {
            erros.push({ campo, mensagem: `${NOMES_CAMPOS[campo]} é obrigatório` });
        } else if (valor.length > limite) {
            erros.push({ campo, mensagem: `${NOMES_CAMPOS[campo]} deve ter no máximo ${limite} caracteres` });
        }

        return valor;
    };

    const razao_social = obrigatorio("razao_social", LIMITES.razaoSocial);
    const tipo_negocio = obrigatorio("tipo_negocio", LIMITES.tipoNegocio);
    const cidade = obrigatorio("cidade", LIMITES.cidade);
    const rua = obrigatorio("rua", LIMITES.rua);
    const numero = obrigatorio("numero", LIMITES.numero);

    // Opcionais
    if (dados.nome_fantasia != null && typeof dados.nome_fantasia !== "string") {
        erros.push({ campo: "nome_fantasia", mensagem: "Nome fantasia inválido" });
    }

    const nome_fantasia = texto("nome_fantasia") || null;

    if (nome_fantasia && nome_fantasia.length > LIMITES.nomeFantasia) {
        erros.push({ campo: "nome_fantasia", mensagem: `Nome fantasia deve ter no máximo ${LIMITES.nomeFantasia} caracteres` });
    }

    if (dados.cnpj != null && typeof dados.cnpj !== "string") {
        erros.push({ campo: "cnpj", mensagem: "CNPJ inválido" });
    }

    const cnpjDigitos = somenteDigitos(texto("cnpj"));
    const cnpj = cnpjDigitos || null;

    if (texto("cnpj") && cnpj === null) {
        erros.push({ campo: "cnpj", mensagem: "O CNPJ deve ter 14 dígitos" });
    } else if (cnpj !== null) {
        if (cnpj.length !== 14) {
            erros.push({ campo: "cnpj", mensagem: "O CNPJ deve ter 14 dígitos" });
        } else if (!cnpjValido(cnpj)) {
            erros.push({ campo: "cnpj", mensagem: "CNPJ inválido. Confira os números" });
        }
    }

    // Contato
    const telefoneTexto = texto("telefone");
    const telefone = somenteDigitos(telefoneTexto);

    if (!telefoneTexto) {
        erros.push({ campo: "telefone", mensagem: "Telefone é obrigatório" });
    } else if (!telefoneValido(telefone)) {
        erros.push({ campo: "telefone", mensagem: "Telefone inválido. Informe DDD + número (10 ou 11 dígitos)" });
    }

    const email = texto("email_comercial").toLowerCase();

    if (!email) {
        erros.push({ campo: "email_comercial", mensagem: "E-mail comercial é obrigatório" });
    } else if (email.length > LIMITES.email) {
        erros.push({ campo: "email_comercial", mensagem: `E-mail deve ter no máximo ${LIMITES.email} caracteres` });
    } else if (!REGEX_EMAIL.test(email)) {
        erros.push({ campo: "email_comercial", mensagem: "E-mail comercial inválido" });
    }

    // Endereço
    const cepTexto = texto("cep");
    const cep = somenteDigitos(cepTexto);

    if (!cepTexto) {
        erros.push({ campo: "cep", mensagem: "CEP é obrigatório" });
    } else if (!/^\d{8}$/.test(cep)) {
        erros.push({ campo: "cep", mensagem: "CEP inválido. Informe 8 dígitos" });
    }

    const estado = texto("estado").toUpperCase();

    if (!estado) {
        erros.push({ campo: "estado", mensagem: "Estado é obrigatório" });
    } else if (!ESTADOS_VALIDOS.includes(estado)) {
        erros.push({ campo: "estado", mensagem: "Estado inválido. Escolha uma UF válida" });
    }

    if (erros.length > 0) {
        throw new AppError("Verifique os campos destacados", 400, erros);
    }

    return {
        razao_social,
        nome_fantasia,
        cnpj,
        tipo_negocio,
        telefone,
        email_comercial: email,
        cep,
        estado,
        cidade,
        rua,
        numero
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

    // Para a cobrança do plano pago antes de apagar
    await cancelarAntesDeApagar(empresaId, usuarioId);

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
