
export class Usuario{
    id:number;
    nome:string;
    email:string;
    senha?:string
    tipo: 'ADMIN' | 'DONO';
    status:boolean;
    email_verificado: boolean;
    data_criacao:Date;
    data_atualizacao?:Date;

    constructor(data:any){
        this.id = data.id;
        this.nome = data.nome;
        this.email = data.email;
        this.senha = data.senha;
        this.tipo = data.tipo;
        this.status =  Boolean(data.status);
        this.email_verificado = Boolean(data.email_verificado);
        this.data_criacao = data.data_criacao;
        this.data_atualizacao = data.data_atualizacao;

    }
}