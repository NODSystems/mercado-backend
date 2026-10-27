export class Empresa {
    id: number;
    plano_id: number;
    razao_social: string;
    nome_fantasia?: string;
    cnpj?: string;
    tipo_negocio: string;
    telefone: string;
    email_comercial: string;
    cep: string;
    estado: string;
    cidade: string;
    rua: string;
    numero: string;
    status: 'ATIVA' | 'SUSPENSA'; // Restrito apenas aos estados operacionais de acesso
    data_criacao: Date;
    data_atualizacao?: Date;

    constructor(data: any) {
        this.id = data.id;
        this.plano_id = data.plano_id;
        this.razao_social = data.razao_social;
        this.nome_fantasia = data.nome_fantasia;
        this.cnpj = data.cnpj;
        this.tipo_negocio = data.tipo_negocio;
        this.telefone = data.telefone;
        this.email_comercial = data.email_comercial;
        this.cep = data.cep;
        this.estado = data.estado;
        this.cidade = data.cidade;
        this.rua = data.rua;
        this.numero = data.numero;
        this.status = data.status;
        this.data_criacao = data.data_criacao;
        this.data_atualizacao = data.data_atualizacao;
    }
}