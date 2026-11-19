export class AppError extends Error {
    statusCode: number;

    erros: {
        campo: string;
        mensagem: string;
    }[];

    constructor(
        message: string,
        statusCode: number,
        erros: {
            campo: string;
            mensagem: string;
        }[] = []
    ) {
        super(message);
        this.statusCode = statusCode;
        this.erros = erros;
    }
}