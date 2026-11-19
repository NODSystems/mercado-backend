import { Request, Response, NextFunction } from "express";

export function adminMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
) {
    if (!req.usuario) {
        return res.status(401).json({
            mensagem: "Não autenticado"
        });
    }

    if (req.usuario.tipo !== "ADMIN") {
        return res.status(403).json({
            mensagem: "Acesso permitido somente aos administradores do sistema"
        });
    }

    return next();
}
