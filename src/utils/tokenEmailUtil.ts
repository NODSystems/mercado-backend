
import { randomBytes, createHash } from "node:crypto";

export function gerarTokenEmail() {
    const token = randomBytes(32).toString("hex");

    const tokenHash = createHash("sha256")
        .update(token)
        .digest("hex");

    return {
        token,
        tokenHash
    };
}
