// Importando express
    import express from "express";
    const app = express();

// Importando o CORS
    import cors from "cors";
// Importando as variáveis de ambiente
    import "dotenv/config";
// Importando cookieParser
    import cookieParser from "cookie-parser";
// Importando as rotas
    import authRoutes from "./routes/authRoutes";
    import empresaRoutes from "./routes/empresaRoutes"
    import adminRoutes from "./routes/adminRoutes"
    import webhookRoutes from "./routes/webhookRoutes"
    import rotinaRoutes from "./routes/rotinaRoutes"
    import { agendarRotinas } from "./rotinas/rotinas";
    import { criarBanco } from "./config/criarBanco";
    import { criarDemonstracao, demonstracaoExiste } from "./demo/dadosApresentacao";

//impotando Middleware
    import { errorMiddleware } from "./middlewares/errorMiddleware";
// Importando os endereços configurados no .env
    import { FRONTEND_URL } from "./config/urls";

// Configurações
    // Configurando o CORS
        app.use(cors({
            origin: FRONTEND_URL,
            credentials: true
        }));
    // Atrás do proxy da hospedagem (Render) e da Vercel: confia no IP repassado
        app.set("trust proxy", true);
    // Respostas da API nunca ficam em cache (dados de login e da empresa)
        app.use((req, res, next) => {
            res.set("Cache-Control", "no-store");
            next();
        });
    // Configurando o recebimento de JSON
        app.use(express.json({ limit: "1mb" }));
    // Configurando cookieParser
        app.use(cookieParser());


// Rotas
    // Rota principal inicial do sistema
        app.get("/", (req, res) => {
            res.json({
            message: "Backend NODSystems rodando"
            });
        });
    // Rotas de autenticação
        app.use("/auth", authRoutes);
        app.use("/empresas", empresaRoutes);
        app.use("/admin", adminRoutes); 
        app.use("/webhooks", webhookRoutes);
        app.use("/rotinas", rotinaRoutes);

        
// adicionando Middleware
    app.use(errorMiddleware);

// Iniciando o servidor
const PORT = process.env.PORT || 3333;

// Na hospedagem: DB_AUTO_INIT=true cria/atualiza as tabelas ao subir e
// DEMO_AUTO=true cria a empresa de demonstração se ela ainda não existir.
async function prepararBanco() {
    if (process.env.DB_AUTO_INIT === "true") {
        console.log(await criarBanco());
    }
    if (process.env.DEMO_AUTO === "true" && !(await demonstracaoExiste())) {
        console.log(await criarDemonstracao());
    }
}

// Sobe o servidor na hora (a hospedagem espera a porta abrir) e prepara
// o banco em seguida. Na nuvem, criar a demonstração leva ~1 minuto.
app.listen(PORT, () => {
    console.log(`Backend rodando em http://localhost:${PORT}`);
    prepararBanco()
        .catch((erro) => console.error("Não foi possível preparar o banco:", erro?.message ?? erro))
        .finally(() => agendarRotinas());
});