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
        app.use(express.json());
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

        
// adicionando Middleware
    app.use(errorMiddleware);

// Iniciando o servidor
const PORT = process.env.PORT || 3333;

app.listen(PORT, () => {
    console.log(`Backend rodando em http://localhost:${PORT}`);
});