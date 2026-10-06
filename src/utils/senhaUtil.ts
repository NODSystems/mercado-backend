// Importando a biblioteca de criptografia
import bcrypt from 'bcrypt';

async function criptografar(senha:string){
        const senhaHash = await bcrypt.hash(senha,10);

        return senhaHash
}

async function compararSenhas(senha:string, usuarioSenha:string) {
    const senhaValida = await bcrypt.compare(
            senha,
            usuarioSenha
        );

        return senhaValida;
}

export{
    criptografar, 
    compararSenhas
}