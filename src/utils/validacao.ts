// Regras de validação usadas em mais de um lugar.
// Os limites de tamanho seguem as colunas do database.sql: sem essa
// checagem, um texto longo demais virava "Erro interno do servidor".

export type ErroCampo = { campo: string; mensagem: string };

export const LIMITES = {
    nomeUsuario: 120,
    email: 120,
    // O bcrypt só considera os primeiros 72 bytes da senha
    senhaBytes: 72,
    razaoSocial: 150,
    nomeFantasia: 150,
    tipoNegocio: 100,
    cidade: 100,
    rua: 150,
    numero: 20,
    nomeFuncionario: 120
} as const;

export const ESTADOS_VALIDOS = [
    "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES",
    "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR",
    "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC",
    "SP", "SE", "TO"
];

export const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function somenteDigitos(valor: string): string {
    return valor.replace(/\D/g, "");
}

// Telefone brasileiro com DDD: 10 (fixo) ou 11 (celular) dígitos
export function telefoneValido(digitos: string): boolean {
    return /^\d{10,11}$/.test(digitos) && !/^0/.test(digitos);
}

// Confere os dígitos verificadores do CNPJ
export function cnpjValido(cnpj: string): boolean {
    if (!/^\d{14}$/.test(cnpj) || /^(\d)\1{13}$/.test(cnpj)) return false;

    const calcular = (base: string, pesos: number[]) => {
        const soma = base
            .split("")
            .reduce((total, digito, i) => total + Number(digito) * pesos[i], 0);
        const resto = soma % 11;
        return resto < 2 ? 0 : 11 - resto;
    };

    const pesos1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const pesos2 = [6, ...pesos1];

    const digito1 = calcular(cnpj.slice(0, 12), pesos1);
    const digito2 = calcular(cnpj.slice(0, 12) + digito1, pesos2);

    return cnpj.endsWith(`${digito1}${digito2}`);
}

// Confere os dígitos verificadores do CPF
export function cpfValido(cpf: string): boolean {
    if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
    const digito = (base: string, pesoInicial: number) => {
        const soma = base.split("").reduce((t, d, i) => t + Number(d) * (pesoInicial - i), 0);
        const resto = (soma * 10) % 11;
        return resto === 10 ? 0 : resto;
    };
    const d1 = digito(cpf.slice(0, 9), 10);
    const d2 = digito(cpf.slice(0, 9) + d1, 11);
    return cpf.endsWith(`${d1}${d2}`);
}

export function bytes(texto: string): number {
    return Buffer.byteLength(texto, "utf8");
}
