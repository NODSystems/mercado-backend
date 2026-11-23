import pool from "../config/database";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { PoolConnection } from "mysql2/promise";
import { Empresa } from "../models/empresa";
import { AppError } from "../config/AppError";

export interface DadosEmpresa {
    razao_social: string;
    nome_fantasia?: string | null;
    cnpj?: string | null;
    tipo_negocio: string;
    telefone: string;
    email_comercial: string;
    cep: string;
    estado: string;
    cidade: string;
    rua: string;
    numero: string;
}

export interface EmpresaResumo extends RowDataPacket {
    id: number;
    razao_social: string;
    nome_fantasia: string | null;
    status: "ATIVA" | "SUSPENSA";
    cargo: "PROPRIETARIO" | "ADMINISTRADOR" | "FUNCIONARIO";
    cargo_nome: string | null;
}

interface ContagemEmpresas extends RowDataPacket {
    total: number;
}

interface StatusEmpresa extends RowDataPacket {
    status: "ATIVA" | "SUSPENSA";
}

// Criar empresa, vínculo do proprietário e assinatura gratuita.
export async function criar(
    dados: DadosEmpresa,
    usuarioId: number,
    limiteEmpresasFree: number
): Promise<number> {
    const conexao: PoolConnection = await pool.getConnection();

    try {
        await conexao.beginTransaction();

        // Bloquear o registro do usuário durante a verificação
        // do limite, serializando as criações desse usuário.
        const [usuarios] = await conexao.execute<RowDataPacket[]>(
            `SELECT id
             FROM usuarios
             WHERE id = ?
             FOR UPDATE`,
            [usuarioId]
        );

        if (usuarios.length === 0) {
            throw new AppError("Usuário não encontrado", 404);
        }

        // Contar as empresas gratuitas de propriedade do usuário.
        const [contagem] = await conexao.execute<ContagemEmpresas[]>(
            `SELECT COUNT(DISTINCT e.id) AS total
             FROM empresas e
             INNER JOIN usuarios_empresas ue
                 ON ue.empresa_id = e.id
             INNER JOIN planos p
                 ON p.id = e.plano_id
             WHERE ue.usuario_id = ?
               AND ue.cargo = 'PROPRIETARIO'
               AND p.slug = 'gratuito'`,
            [usuarioId]
        );

        const totalEmpresasFree = Number(contagem[0].total);

        if (totalEmpresasFree >= limiteEmpresasFree) {
            throw new AppError(
                `Você atingiu o limite de ${limiteEmpresasFree} empresas no plano gratuito. Faça upgrade ou exclua uma empresa para liberar uma vaga.`,
                409
            );
        }

        // Cadastrar a empresa usando o plano gratuito (ID 1).
        const [resultadoEmpresa] = await conexao.execute<ResultSetHeader>(
            `INSERT INTO empresas (
                plano_id,
                razao_social,
                nome_fantasia,
                cnpj,
                tipo_negocio,
                telefone,
                email_comercial,
                cep,
                estado,
                cidade,
                rua,
                numero,
                status
            )
            VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ATIVA')`,
            [
                dados.razao_social,
                dados.nome_fantasia ?? null,
                dados.cnpj ?? null,
                dados.tipo_negocio,
                dados.telefone,
                dados.email_comercial,
                dados.cep,
                dados.estado,
                dados.cidade,
                dados.rua,
                dados.numero
            ]
        );

        const empresaId = resultadoEmpresa.insertId;

        // Vincular o usuário como proprietário.
        await conexao.execute<ResultSetHeader>(
            `INSERT INTO usuarios_empresas (
                usuario_id,
                empresa_id,
                cargo
            )
            VALUES (?, ?, 'PROPRIETARIO')`,
            [usuarioId, empresaId]
        );

        // Criar a assinatura gratuita.
        await conexao.execute<ResultSetHeader>(
            `INSERT INTO assinaturas (
                empresa_id,
                plano_id,
                status
            )
            VALUES (?, 1, 'ativa')`,
            [empresaId]
        );

        await conexao.commit();

        return empresaId;
    } catch (erro) {
        await conexao.rollback();

        if (erro instanceof AppError) {
            throw erro;
        }

        console.error("Erro ao criar empresa no DAO:", erro);
        throw erro;
    } finally {
        conexao.release();
    }
}

// Listar dados resumidos das empresas às quais o usuário está vinculado,
// incluindo o cargo específico dele em cada empresa.
export async function listarPorUsuario(
    usuarioId: number
): Promise<EmpresaResumo[]> {
    const [rows] = await pool.execute<EmpresaResumo[]>(
        `SELECT
            e.id,
            e.razao_social,
            e.nome_fantasia,
            e.status,
            ue.cargo,
            c.nome AS cargo_nome
         FROM empresas e
         INNER JOIN usuarios_empresas ue
             ON ue.empresa_id = e.id
         LEFT JOIN cargos c
             ON c.id = ue.cargo_id
         WHERE ue.usuario_id = ?
           AND (
                ue.cargo = 'PROPRIETARIO'
                OR EXISTS (
                    SELECT 1
                    FROM funcionarios f
                    WHERE f.empresa_id = e.id
                      AND f.usuario_id = ue.usuario_id
                      AND f.status = 'ATIVO'
                )
           )
         ORDER BY e.data_criacao DESC`,
        [usuarioId]
    );

    return rows;
}

// Buscar os dados completos de uma empresa vinculada ao usuário.
export async function buscarPorUsuario(
    empresaId: number,
    usuarioId: number
): Promise<Empresa | null> {
    const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT e.*
         FROM empresas e
         INNER JOIN usuarios_empresas ue
             ON ue.empresa_id = e.id
         WHERE e.id = ?
           AND ue.usuario_id = ?
         LIMIT 1`,
        [empresaId, usuarioId]
    );

    if (rows.length === 0) {
        return null;
    }

    return new Empresa(rows[0]);
}

// Editar somente se o usuário for proprietário da empresa.
export async function editar(
    empresaId: number,
    usuarioId: number,
    dados: DadosEmpresa
): Promise<boolean> {
    const [resultado] = await pool.execute<ResultSetHeader>(
        `UPDATE empresas e
         INNER JOIN usuarios_empresas ue
             ON ue.empresa_id = e.id
         SET
             e.razao_social = ?,
             e.nome_fantasia = ?,
             e.cnpj = ?,
             e.tipo_negocio = ?,
             e.telefone = ?,
             e.email_comercial = ?,
             e.cep = ?,
             e.estado = ?,
             e.cidade = ?,
             e.rua = ?,
             e.numero = ?
         WHERE e.id = ?
           AND ue.usuario_id = ?
           AND ue.cargo = 'PROPRIETARIO'`,
        [
            dados.razao_social,
            dados.nome_fantasia ?? null,
            dados.cnpj ?? null,
            dados.tipo_negocio,
            dados.telefone,
            dados.email_comercial,
            dados.cep,
            dados.estado,
            dados.cidade,
            dados.rua,
            dados.numero,
            empresaId,
            usuarioId
        ]
    );

    if (resultado.affectedRows > 0) {
        return true;
    }

    // O UPDATE pode não alterar linhas porque os dados são iguais.
    // Nesse caso, confirmar se o solicitante é o proprietário.
    const [vinculos] = await pool.execute<RowDataPacket[]>(
        `SELECT 1
         FROM usuarios_empresas
         WHERE empresa_id = ?
           AND usuario_id = ?
           AND cargo = 'PROPRIETARIO'
         LIMIT 1`,
        [empresaId, usuarioId]
    );

    return vinculos.length > 0;
}

// Excluir somente se o usuário for proprietário.
// Exclusões relacionadas dependem das FKs e regras do banco.
// Apaga a empresa e tudo que pertence a ela, numa transação.
// Os dados são apagados em ordem (dos "filhos" para a empresa): um DELETE
// direto falhava quando havia pagamentos de funcionário, porque esses
// pagamentos impedem apagar o funcionário (fk_pf_funcionario RESTRICT).
export async function apagar(
    empresaId: number,
    usuarioId: number
): Promise<boolean> {
    const conexao = await pool.getConnection();

    try {
        await conexao.beginTransaction();

        // Só o proprietário pode apagar (trava a linha durante a exclusão)
        const [donos] = await conexao.execute<RowDataPacket[]>(
            `SELECT e.id
             FROM empresas e
             INNER JOIN usuarios_empresas ue
                 ON ue.empresa_id = e.id
             WHERE e.id = ?
               AND ue.usuario_id = ?
               AND ue.cargo = 'PROPRIETARIO'
             FOR UPDATE`,
            [empresaId, usuarioId]
        );

        if (donos.length === 0) {
            await conexao.rollback();
            return false;
        }

        const tabelas = [
            "pagamentos_funcionarios",
            "convites_empresa",
            "funcionarios",
            "usuarios_empresas",
            "pagamentos",
            "assinaturas",
            "movimentacoes_estoque",
            "vendas", // itens_venda saem junto (CASCADE)
            "produtos",
            "lancamentos_financeiros",
        ];

        for (const tabela of tabelas) {
            await conexao.execute(`DELETE FROM ${tabela} WHERE empresa_id = ?`, [empresaId]);
        }

        // Cargos criados pela própria empresa (as permissões deles caem junto)
        await conexao.execute(`DELETE FROM cargos WHERE empresa_id = ?`, [empresaId]);

        const [resultado] = await conexao.execute<ResultSetHeader>(
            `DELETE FROM empresas WHERE id = ?`,
            [empresaId]
        );

        await conexao.commit();

        return resultado.affectedRows > 0;

    } catch (erro) {
        await conexao.rollback();
        throw erro;

    } finally {
        conexao.release();
    }
}

// Contar empresas gratuitas pertencentes ao usuário.
export async function contarEmpresasFreePorUsuario(
    usuarioId: number
): Promise<number> {
    const [rows] = await pool.execute<ContagemEmpresas[]>(
        `SELECT COUNT(DISTINCT e.id) AS total
         FROM empresas e
         INNER JOIN usuarios_empresas ue
             ON ue.empresa_id = e.id
         INNER JOIN planos p
             ON p.id = e.plano_id
         WHERE ue.usuario_id = ?
           AND ue.cargo = 'PROPRIETARIO'
           AND p.slug = 'gratuito'`,
        [usuarioId]
    );

    return Number(rows[0].total);
}



export async function buscarStatusPorUsuario(
    empresaId: number,
    usuarioId: number
): Promise<{
    status: "ATIVA" | "SUSPENSA";
    cargo: string;
    usuarioAtivo: boolean;
} | null> {
    const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT
            e.status,
            ue.cargo,
            CASE
                WHEN ue.cargo = 'PROPRIETARIO' THEN 1
                WHEN EXISTS (
                    SELECT 1
                    FROM funcionarios f
                    WHERE f.empresa_id = e.id
                      AND f.usuario_id = ue.usuario_id
                      AND f.status = 'ATIVO'
                ) THEN 1
                ELSE 0
            END AS usuarioAtivo
         FROM empresas e
         INNER JOIN usuarios_empresas ue
             ON ue.empresa_id = e.id
         WHERE e.id = ?
           AND ue.usuario_id = ?
         LIMIT 1`,
        [empresaId, usuarioId]
    );

    if (rows.length === 0) {
        return null;
    }

    return {
        status: rows[0].status,
        cargo: rows[0].cargo,
        usuarioAtivo: Boolean(rows[0].usuarioAtivo)
    };
}

export async function buscarStatus(
    empresaId: number
): Promise<"ATIVA" | "SUSPENSA" | null> {
    const [rows] = await pool.execute<StatusEmpresa[]>(
        `SELECT status
         FROM empresas
         WHERE id = ?
         LIMIT 1`,
        [empresaId]
    );

    if (rows.length === 0) {
        return null;
    }

    return rows[0].status;
}

//buscar plano dessa empresa 
export async function buscarPlanoDaEmpresa(empresaId: number) {
    const [resultado] = await pool.execute<RowDataPacket[]>(
        `SELECT 
            p.id,
            p.nome,
            p.slug,
            p.preco,
            p.limite_usuarios,
            p.limite_produtos
        FROM empresas e
        INNER JOIN planos p ON p.id = e.plano_id
        WHERE e.id = ?
        LIMIT 1`,
        [empresaId]
    );

    return resultado[0] ?? null;
}

//consultar todos os usuarios ativos da empresa contando o proprietario 
export async function contarUsuariosAtivosPorEmpresa(
    empresaId: number
): Promise<number> {
    const [resultado] = await pool.execute<RowDataPacket[]>(
        `SELECT COUNT(*) AS total
         FROM usuarios_empresas ue
         LEFT JOIN funcionarios f
            ON f.usuario_id = ue.usuario_id
            AND f.empresa_id = ue.empresa_id
         WHERE ue.empresa_id = ?
         AND (
             ue.cargo = 'PROPRIETARIO'
             OR f.status = 'ATIVO'
         )`,
        [empresaId]
    );

    return Number(resultado[0].total);
}


export async function buscarStatusEmpresaPorUsuario(
    empresaId: number,
    usuarioId: number
): Promise<"ATIVA" | "SUSPENSA" | null> {
    const [rows] = await pool.execute<StatusEmpresa[]>(
        `SELECT e.status
         FROM empresas e
         INNER JOIN usuarios_empresas ue
             ON ue.empresa_id = e.id
         WHERE e.id = ?
           AND ue.usuario_id = ?
         LIMIT 1`,
        [empresaId, usuarioId]
    );

    if (rows.length === 0) {
        return null;
    }

    return rows[0].status;
}