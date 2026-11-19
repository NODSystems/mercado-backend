import { AppError } from "../config/AppError";
import * as funcionarioDAO from "../dao/funcionarioDAO";
import * as cargoDAO from "../dao/cargoDAO";

type ErroCampo = { campo: string; mensagem: string };

const STATUS_VALIDOS = ["CONVIDADO", "ATIVO", "INATIVO"] as const;
const TIPOS_PAGAMENTO = ["SALARIO", "ADIANTAMENTO", "BONUS", "COMISSAO", "OUTRO"] as const;

function validarId(valor: unknown, nome: string): number {
    const id = Number(valor);

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new AppError(`${nome} inválido.`, 400);
    }

    return id;
}

// Texto opcional: devolve null se vier vazio
function textoOpcional(valor: unknown): string | null {
    if (valor === undefined || valor === null) return null;
    if (typeof valor !== "string") return null;

    const texto = valor.trim();
    return texto.length > 0 ? texto : null;
}

// Data no formato AAAA-MM-DD e que exista no calendário
function dataValida(valor: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;

    const data = new Date(`${valor}T00:00:00Z`);
    return !Number.isNaN(data.getTime()) && data.toISOString().startsWith(valor);
}

// Valida os dígitos verificadores do CPF
function cpfValido(cpf: string): boolean {
    if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;

    for (const tamanho of [9, 10]) {
        let soma = 0;

        for (let i = 0; i < tamanho; i++) {
            soma += Number(cpf[i]) * (tamanho + 1 - i);
        }

        const digito = ((soma * 10) % 11) % 10;

        if (digito !== Number(cpf[tamanho])) return false;
    }

    return true;
}

async function buscarOuFalhar(empresaId: number, funcionarioId: number) {
    const funcionario = await funcionarioDAO.buscarPorId(empresaId, funcionarioId);

    if (!funcionario) {
        throw new AppError("Funcionário não encontrado.", 404);
    }

    return funcionario;
}

// Ninguém altera o próprio cargo, status ou cadastro de funcionário
function impedirAlterarASiMesmo(
    funcionario: funcionarioDAO.Funcionario,
    usuarioId: number,
    acao: string
) {
    if (funcionario.usuario_id === usuarioId) {
        throw new AppError(`Você não pode ${acao} de si mesmo.`, 403);
    }
}

// ---------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------

export async function listar(empresaId: number, status?: unknown) {
    let filtro: funcionarioDAO.StatusFuncionario | undefined;

    if (status !== undefined && status !== "") {
        const statusTexto = String(status).toUpperCase();

        if (!STATUS_VALIDOS.includes(statusTexto as any)) {
            throw new AppError("Status inválido. Use CONVIDADO, ATIVO ou INATIVO.", 400);
        }

        filtro = statusTexto as funcionarioDAO.StatusFuncionario;
    }

    return funcionarioDAO.listarPorEmpresa(empresaId, filtro);
}

export async function buscar(empresaId: number, funcionarioIdBruto: unknown) {
    const funcionarioId = validarId(funcionarioIdBruto, "Funcionário");
    return buscarOuFalhar(empresaId, funcionarioId);
}

export async function listarCargos(empresaId: number) {
    return cargoDAO.listarPorEmpresa(empresaId);
}

// ---------------------------------------------------------------------
// Edição
// ---------------------------------------------------------------------

export async function editar(
    empresaId: number,
    funcionarioIdBruto: unknown,
    corpo: any,
    usuarioId: number
) {
    const funcionarioId = validarId(funcionarioIdBruto, "Funcionário");
    const funcionario = await buscarOuFalhar(empresaId, funcionarioId);

    impedirAlterarASiMesmo(funcionario, usuarioId, "editar o cadastro");

    if (!corpo || typeof corpo !== "object") {
        throw new AppError("O corpo da requisição é obrigatório.", 400);
    }

    const erros: ErroCampo[] = [];

    // Campos não enviados mantêm o valor atual
    const nome = corpo.nome !== undefined ? textoOpcional(corpo.nome) : funcionario.nome;

    if (!nome || nome.length < 3 || nome.length > 120) {
        erros.push({ campo: "nome", mensagem: "O nome deve ter entre 3 e 120 caracteres" });
    }

    let telefone = corpo.telefone !== undefined ? textoOpcional(corpo.telefone) : funcionario.telefone;

    if (telefone !== null) {
        telefone = telefone.replace(/\D/g, "");

        if (telefone.length < 10 || telefone.length > 11) {
            erros.push({ campo: "telefone", mensagem: "O telefone deve ter 10 ou 11 dígitos" });
        }
    }

    let cpf = corpo.cpf !== undefined ? textoOpcional(corpo.cpf) : funcionario.cpf;

    if (cpf !== null) {
        cpf = cpf.replace(/\D/g, "");

        if (!cpfValido(cpf)) {
            erros.push({ campo: "cpf", mensagem: "Informe um CPF válido" });
        }
    }

    let salario: number | null =
        funcionario.salario !== null ? Number(funcionario.salario) : null;

    if (corpo.salario !== undefined) {
        if (corpo.salario === null || corpo.salario === "") {
            salario = null;
        } else {
            salario = Number(corpo.salario);

            if (!Number.isFinite(salario) || salario < 0 || salario > 99999999.99) {
                erros.push({ campo: "salario", mensagem: "Informe um salário válido" });
            } else {
                salario = Math.round(salario * 100) / 100;
            }
        }
    }

    const dataAdmissao = corpo.dataAdmissao !== undefined
        ? textoOpcional(corpo.dataAdmissao)
        : funcionario.data_admissao;

    if (dataAdmissao !== null && !dataValida(dataAdmissao)) {
        erros.push({ campo: "dataAdmissao", mensagem: "Use a data no formato AAAA-MM-DD" });
    }

    if (erros.length > 0) {
        throw new AppError("Dados inválidos", 400, erros);
    }

    await funcionarioDAO.editar(empresaId, funcionarioId, {
        nome: nome!,
        telefone,
        cpf,
        salario,
        dataAdmissao
    });

    return buscarOuFalhar(empresaId, funcionarioId);
}

export async function alterarCargo(
    empresaId: number,
    funcionarioIdBruto: unknown,
    cargoIdBruto: unknown,
    usuarioId: number
) {
    const funcionarioId = validarId(funcionarioIdBruto, "Funcionário");
    const cargoId = validarId(cargoIdBruto, "Cargo");
    const funcionario = await buscarOuFalhar(empresaId, funcionarioId);

    impedirAlterarASiMesmo(funcionario, usuarioId, "alterar o cargo");

    if (funcionario.status === "INATIVO") {
        throw new AppError("Ative o funcionário antes de mudar o cargo.", 409);
    }

    const cargoValido = await cargoDAO.buscarCargoValido(cargoId, empresaId);

    if (!cargoValido) {
        throw new AppError("Cargo inválido.", 400, [
            { campo: "cargoId", mensagem: "Selecione um cargo válido" }
        ]);
    }

    await funcionarioDAO.alterarCargo(funcionario, cargoId);

    return buscarOuFalhar(empresaId, funcionarioId);
}

export async function alterarStatus(
    empresaId: number,
    funcionarioIdBruto: unknown,
    statusBruto: unknown,
    usuarioId: number
) {
    const funcionarioId = validarId(funcionarioIdBruto, "Funcionário");
    const status = String(statusBruto ?? "").toUpperCase();

    if (status !== "ATIVO" && status !== "INATIVO") {
        throw new AppError("Status inválido. Use ATIVO ou INATIVO.", 400, [
            { campo: "status", mensagem: "Use ATIVO ou INATIVO" }
        ]);
    }

    const funcionario = await buscarOuFalhar(empresaId, funcionarioId);

    impedirAlterarASiMesmo(funcionario, usuarioId, "alterar o status");

    if (funcionario.status === "CONVIDADO") {
        throw new AppError(
            "Este funcionário ainda não aceitou o convite. Para desistir, cancele o convite.",
            409
        );
    }

    // Reativar só faz sentido para quem já tem conta vinculada
    if (status === "ATIVO" && funcionario.usuario_id === null) {
        throw new AppError(
            "Este funcionário nunca entrou na empresa. Envie um novo convite.",
            409
        );
    }

    if (funcionario.status === status) {
        throw new AppError(`O funcionário já está ${status === "ATIVO" ? "ativo" : "inativo"}.`, 409);
    }

    await funcionarioDAO.alterarStatus(empresaId, funcionarioId, status);

    return buscarOuFalhar(empresaId, funcionarioId);
}

export async function remover(
    empresaId: number,
    funcionarioIdBruto: unknown,
    usuarioId: number
) {
    const funcionarioId = validarId(funcionarioIdBruto, "Funcionário");
    const funcionario = await buscarOuFalhar(empresaId, funcionarioId);

    impedirAlterarASiMesmo(funcionario, usuarioId, "remover o cadastro");

    await funcionarioDAO.remover(funcionario);
}

// ---------------------------------------------------------------------
// Pagamentos
// ---------------------------------------------------------------------

export async function registrarPagamento(
    empresaId: number,
    funcionarioIdBruto: unknown,
    corpo: any,
    usuarioId: number
) {
    const funcionarioId = validarId(funcionarioIdBruto, "Funcionário");
    const funcionario = await buscarOuFalhar(empresaId, funcionarioId);

    if (funcionario.status === "CONVIDADO") {
        throw new AppError(
            "Só é possível pagar funcionários que já aceitaram o convite.",
            409
        );
    }

    if (!corpo || typeof corpo !== "object") {
        throw new AppError("O corpo da requisição é obrigatório.", 400);
    }

    const erros: ErroCampo[] = [];

    const tipo = String(corpo.tipo ?? "SALARIO").toUpperCase();

    if (!TIPOS_PAGAMENTO.includes(tipo as any)) {
        erros.push({
            campo: "tipo",
            mensagem: "Use SALARIO, ADIANTAMENTO, BONUS, COMISSAO ou OUTRO"
        });
    }

    const valor = Number(corpo.valor);

    if (!Number.isFinite(valor) || valor <= 0 || valor > 99999999.99) {
        erros.push({ campo: "valor", mensagem: "Informe um valor maior que zero" });
    }

    const referencia = textoOpcional(corpo.referencia);

    if (referencia !== null && !/^\d{4}-(0[1-9]|1[0-2])$/.test(referencia)) {
        erros.push({ campo: "referencia", mensagem: "Use o mês no formato AAAA-MM" });
    }

    // Sem data, considera hoje
    const hoje = new Date();
    const hojeTexto = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
    const dataPagamento = textoOpcional(corpo.dataPagamento) ?? hojeTexto;

    if (!dataValida(dataPagamento)) {
        erros.push({ campo: "dataPagamento", mensagem: "Use a data no formato AAAA-MM-DD" });
    }

    const metodoPagamento = textoOpcional(corpo.metodoPagamento);

    if (metodoPagamento !== null && metodoPagamento.length > 50) {
        erros.push({ campo: "metodoPagamento", mensagem: "Máximo de 50 caracteres" });
    }

    const observacao = textoOpcional(corpo.observacao);

    if (observacao !== null && observacao.length > 255) {
        erros.push({ campo: "observacao", mensagem: "Máximo de 255 caracteres" });
    }

    if (erros.length > 0) {
        throw new AppError("Dados inválidos", 400, erros);
    }

    const pagamentoId = await funcionarioDAO.registrarPagamento(
        empresaId,
        funcionarioId,
        {
            tipo: tipo as funcionarioDAO.TipoPagamento,
            valor: Math.round(valor * 100) / 100,
            referencia,
            dataPagamento,
            metodoPagamento,
            observacao
        },
        usuarioId
    );

    return pagamentoId;
}

export async function listarPagamentos(empresaId: number, funcionarioIdBruto: unknown) {
    const funcionarioId = validarId(funcionarioIdBruto, "Funcionário");
    await buscarOuFalhar(empresaId, funcionarioId);

    const pagamentos = await funcionarioDAO.listarPagamentos(empresaId, funcionarioId);

    const total = pagamentos.reduce((soma, p) => soma + Number(p.valor), 0);

    return {
        pagamentos,
        total: Math.round(total * 100) / 100
    };
}

export async function apagarPagamento(
    empresaId: number,
    funcionarioIdBruto: unknown,
    pagamentoIdBruto: unknown
) {
    const funcionarioId = validarId(funcionarioIdBruto, "Funcionário");
    const pagamentoId = validarId(pagamentoIdBruto, "Pagamento");

    const resultado = await funcionarioDAO.apagarPagamento(
        empresaId,
        funcionarioId,
        pagamentoId
    );

    if (resultado.affectedRows === 0) {
        throw new AppError("Pagamento não encontrado.", 404);
    }
}
