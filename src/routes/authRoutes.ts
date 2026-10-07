// mportando o Express
    import express from 'express';
//Importando funçoes
    import { criarUsuario,login,logout,me,editar, reauth, alterarSenha} from '../controllers/authController';
//Importando authMiddleware.js
    import {authMiddleware} from '../middlewares/authMiddleware'
    import {reauthMiddleware} from "../middlewares/reauthMiddleware"
// Configurações
    // Extraindo o express.Router
    const router = express.Router();

    //Rotas 
        //rota de cadastro 
        router.post("/cadastrar", criarUsuario);
        //rota de login 
        router.post("/login", login);
        //rota de logout 
        router.post("/logout", logout);
        //rota para pegar os dados do usuário, serve para o front-end conferir se o usuario esta logado 
        router.get("/me", authMiddleware,  me);
        //rota para editar dados do perfil nome , email 
        router.put("/editar", authMiddleware, editar);

        //rota para realtenticaçao nessesaria para alterar a senha 
        router.post("/reauth", authMiddleware, reauth );
        //rota para mudar a senha 
        router.put("/alterar-senha", authMiddleware, reauthMiddleware,alterarSenha );
export default router
