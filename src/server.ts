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
    
//impotando Middleware
    import { errorMiddleware } from "./middlewares/errorMiddleware";

// Configurações
    // Configurando o CORS
        app.use(cors({
            origin: "http://localhost:5173",
            credentials: true
        }));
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

// adicionando Middleware
    app.use(errorMiddleware);

// Iniciando o servidor
const PORT = process.env.PORT || 3333;

app.listen(PORT, () => {
    console.log(`Backend rodando em http://localhost:${PORT}`);
});