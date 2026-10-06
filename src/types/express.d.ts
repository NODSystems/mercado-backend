import { PayloadToken } from "../middlewares/authMiddleware";

declare global {
    namespace Express {
        interface Request {
            usuario: PayloadToken;
        }
    }
}