import { AppError } from "../config/AppError";
import pool from "../config/database";
import * as produtoDAO from "../dao/produtoDAO";
import type { DadosProduto, Unidade } from "../dao/produtoDAO";
import type { ErroCampo } from "../utils/validacao";

const UNIDADES: Unidade[] = ["UN", "KG", "L", "CX"];

function validarId(valor: unknown, nome: string): number {
    const id = Number(valor);
    if (!Number.isSafeInteger(id) || id <= 0) throw new AppError(`${nome} inválido.`, 400);
    return id;
}

function texto(valor: unknown): string {
    return typeof valor === "string" ? valor.trim() : "";
}

function numero(valor: unknown): number {
    if (typeof valor === "number") return valor;
    if (typeof valor !== "string" || !valor.trim()) return NaN;
    return Number(valor.replace(",", "."));
}

// Só dígitos, de 8 a 14 (EAN-8, UPC-A, EAN-13, DUN-14)
export function normalizarCodigo(valor: unknown): string {
    return texto(valor).replace(/\s/g, "");
}

function codigoValido(codigo: string): boolean {
    return /^\d{8,14}$/.test(codigo);
}

// Quantidade inteira para UN/CX, até 3 casas para KG/L
export function quantidadeValida(qtd: number, unidade: Unidade): boolean {
    if (!Number.isFinite(qtd)) return false;
    if (unidade === "UN" || unidade === "CX") return Number.isInteger(qtd);
    return Math.abs(qtd * 1000 - Math.round(qtd * 1000)) < 1e-6;
}

function validarDados(corpo: any, atual?: produtoDAO.Produto): { dados: DadosProduto; estoqueInicial: number } {
    if (!corpo || typeof corpo !== "object") {
        throw new AppError("O corpo da requisição é obrigatório.", 400);
    }

    const erros: ErroCampo[] = [];
    const pegar = (campo: string, valorAtual: unknown) =>
        corpo[campo] !== undefined ? corpo[campo] : valorAtual;

    const nome = texto(pegar("nome", atual?.nome));
    if (nome.length < 2 || nome.length > 150) {
        erros.push({ campo: "nome", mensagem: "O nome deve ter entre 2 e 150 caracteres" });
    }

    const codigoBruto = normalizarCodigo(pegar("codigoBarras", atual?.codigo_barras));
    const codigoBarras = codigoBruto || null;
    if (codigoBarras && !codigoValido(codigoBarras)) {
        erros.push({ campo: "codigoBarras", mensagem: "O código de barras deve ter de 8 a 14 números" });
    }

    const categoria = texto(pegar("categoria", atual?.categoria)) || null;
    if (categoria && categoria.length > 80) {
        erros.push({ campo: "categoria", mensagem: "Máximo de 80 caracteres" });
    }

    const unidade = String(pegar("unidade", atual?.unidade ?? "UN")).toUpperCase() as Unidade;
    if (!UNIDADES.includes(unidade)) {
        erros.push({ campo: "unidade", mensagem: "Use UN, KG, L ou CX" });
    }

    const precoVenda = numero(pegar("precoVenda", atual?.preco_venda));
    if (!Number.isFinite(precoVenda) || precoVenda <= 0 || precoVenda > 99999999.99) {
        erros.push({ campo: "precoVenda", mensagem: "Informe um preço de venda maior que zero" });
    }

    const custoBruto = pegar("precoCusto", atual?.preco_custo);
    const precoCusto = custoBruto === null || custoBruto === "" || custoBruto === undefined ? null : numero(custoBruto);
    if (precoCusto !== null && (!Number.isFinite(precoCusto) || precoCusto < 0)) {
        erros.push({ campo: "precoCusto", mensagem: "Preço de custo inválido" });
    }

    const minimoBruto = pegar("estoqueMinimo", atual?.estoque_minimo ?? 0);
    const estoqueMinimo = minimoBruto === "" || minimoBruto === null ? 0 : numero(minimoBruto);
    if (!Number.isFinite(estoqueMinimo) || estoqueMinimo < 0) {
        erros.push({ campo: "estoqueMinimo", mensagem: "Estoque mínimo inválido" });
    }

    // Estoque inicial só existe no cadastro
    let estoqueInicial = 0;
    if (!atual) {
        const inicial = corpo.estoqueInicial;
        estoqueInicial = inicial === undefined || inicial === null || inicial === "" ? 0 : numero(inicial);
        if (!Number.isFinite(estoqueInicial) || estoqueInicial < 0) {
            erros.push({ campo: "estoqueInicial", mensagem: "Estoque inicial inválido" });
        } else if (UNIDADES.includes(unidade) && !quantidadeValida(estoqueInicial, unidade)) {
            erros.push({ campo: "estoqueInicial", mensagem: unidade === "UN" || unidade === "CX" ? "Use um número inteiro para unidades" : "Use até 3 casas decimais" });
        }
    }

    if (erros.length > 0) throw new AppError("Verifique os campos destacados", 400, erros);

    return {
        dados: {
            nome,
            codigoBarras,
            categoria,
            unidade,
            precoVenda: Math.round(precoVenda * 100) / 100,
            precoCusto: precoCusto === null ? null : Math.round(precoCusto * 100) / 100,
            estoqueMinimo
        },
        estoqueInicial
    };
}

async function buscarOuFalhar(empresaId: number, produtoId: number) {
    const produto = await produtoDAO.buscarPorId(empresaId, produtoId);
    if (!produto) throw new AppError("Produto não encontrado.", 404);
    return produto;
}

async function garantirCodigoLivre(empresaId: number, codigo: string | null, ignorarId?: number) {
    if (!codigo) return;
    const existente = await produtoDAO.buscarPorCodigo(empresaId, codigo);
    if (existente && existente.id !== ignorarId) {
        throw new AppError("Já existe um produto com este código de barras.", 409, [
            { campo: "codigoBarras", mensagem: `Este código já é do produto "${existente.nome}"` }
        ]);
    }
}

// ---------------------------------------------------------------------

export async function listar(empresaId: number, query: any) {
    return produtoDAO.listar(empresaId, {
        busca: texto(query?.busca) || undefined,
        incluirInativos: query?.inativos === "1" || query?.inativos === "true",
        somenteEstoqueBaixo: query?.estoqueBaixo === "1" || query?.estoqueBaixo === "true"
    });
}

export async function buscar(empresaId: number, produtoIdBruto: unknown) {
    return buscarOuFalhar(empresaId, validarId(produtoIdBruto, "Produto"));
}

// Usado pelo PDV e pelo leitor: acha o produto pelo código lido
export async function buscarPorCodigo(empresaId: number, codigoBruto: unknown) {
    const codigo = normalizarCodigo(codigoBruto);
    if (!codigo) throw new AppError("Informe o código.", 400);

    const produto = await produtoDAO.buscarPorCodigo(empresaId, codigo);
    if (!produto) throw new AppError("Nenhum produto cadastrado com este código.", 404);
    if (!produto.ativo) throw new AppError(`"${produto.nome}" está desativado.`, 409);

    return produto;
}

export async function criar(empresaId: number, corpo: any, usuarioId: number) {
    const { dados, estoqueInicial } = validarDados(corpo);

    // Limite de produtos do plano (ex.: plano gratuito)
    const limite = await produtoDAO.limiteDoPlano(empresaId);
    if (limite !== null && (await produtoDAO.contarAtivos(empresaId)) >= limite) {
        throw new AppError(
            `Seu plano permite até ${limite} produtos ativos. Desative algum produto ou mude de plano.`,
            409
        );
    }

    await garantirCodigoLivre(empresaId, dados.codigoBarras);

    try {
        const id = await produtoDAO.criar(empresaId, dados, estoqueInicial, usuarioId);
        return buscarOuFalhar(empresaId, id);
    } catch (erro: any) {
        if (erro?.code === "ER_DUP_ENTRY") {
            throw new AppError("Já existe um produto com este código de barras.", 409, [
                { campo: "codigoBarras", mensagem: "Código já cadastrado" }
            ]);
        }
        throw erro;
    }
}

export async function editar(empresaId: number, produtoIdBruto: unknown, corpo: any) {
    const produtoId = validarId(produtoIdBruto, "Produto");
    const atual = await buscarOuFalhar(empresaId, produtoId);
    const { dados } = validarDados(corpo, atual);

    // Se apagarem o código, mantém o atual (todo produto tem código)
    if (!dados.codigoBarras) dados.codigoBarras = atual.codigo_barras;

    await garantirCodigoLivre(empresaId, dados.codigoBarras, produtoId);
    await produtoDAO.editar(empresaId, produtoId, dados);

    return buscarOuFalhar(empresaId, produtoId);
}

export async function alterarAtivo(empresaId: number, produtoIdBruto: unknown, ativoBruto: unknown) {
    const produtoId = validarId(produtoIdBruto, "Produto");
    const produto = await buscarOuFalhar(empresaId, produtoId);

    if (typeof ativoBruto !== "boolean") {
        throw new AppError("Informe ativo: true ou false.", 400);
    }

    if (ativoBruto && !produto.ativo) {
        const limite = await produtoDAO.limiteDoPlano(empresaId);
        if (limite !== null && (await produtoDAO.contarAtivos(empresaId)) >= limite) {
            throw new AppError(`Seu plano permite até ${limite} produtos ativos.`, 409);
        }
    }

    await produtoDAO.alterarAtivo(empresaId, produtoId, ativoBruto);
    return buscarOuFalhar(empresaId, produtoId);
}

// Apaga se nunca foi vendido; se já foi, desativa (o histórico fica)
export async function remover(empresaId: number, produtoIdBruto: unknown) {
    const produtoId = validarId(produtoIdBruto, "Produto");
    await buscarOuFalhar(empresaId, produtoId);

    const apagado = await produtoDAO.apagarSeNuncaVendido(empresaId, produtoId);

    if (!apagado) {
        await produtoDAO.alterarAtivo(empresaId, produtoId, false);
        return { apagado: false, mensagem: "O produto já tem vendas, então foi desativado em vez de apagado." };
    }

    return { apagado: true, mensagem: "Produto apagado." };
}

// ---------------------------------------------------------------------
// Estoque
// ---------------------------------------------------------------------

export async function movimentar(empresaId: number, produtoIdBruto: unknown, corpo: any, usuarioId: number) {
    const produtoId = validarId(produtoIdBruto, "Produto");
    const produto = await buscarOuFalhar(empresaId, produtoId);

    const tipo = String(corpo?.tipo ?? "").toUpperCase();
    if (!["ENTRADA", "SAIDA", "AJUSTE"].includes(tipo)) {
        throw new AppError("Tipo inválido. Use ENTRADA, SAIDA ou AJUSTE.", 400, [
            { campo: "tipo", mensagem: "Use ENTRADA, SAIDA ou AJUSTE" }
        ]);
    }

    const quantidade = numero(corpo?.quantidade);
    const erros: ErroCampo[] = [];

    if (!Number.isFinite(quantidade) || quantidade < 0 || (tipo !== "AJUSTE" && quantidade === 0)) {
        erros.push({
            campo: "quantidade",
            mensagem: tipo === "AJUSTE" ? "Informe a quantidade contada (0 ou mais)" : "Informe uma quantidade maior que zero"
        });
    } else if (!quantidadeValida(quantidade, produto.unidade)) {
        erros.push({ campo: "quantidade", mensagem: produto.unidade === "UN" || produto.unidade === "CX" ? "Use um número inteiro" : "Use até 3 casas decimais" });
    }

    const motivo = texto(corpo?.motivo) || null;
    if (motivo && motivo.length > 255) erros.push({ campo: "motivo", mensagem: "Máximo de 255 caracteres" });
    if ((tipo === "SAIDA" || tipo === "AJUSTE") && !motivo) {
        erros.push({ campo: "motivo", mensagem: "Informe o motivo (ex.: perda, vencido, contagem)" });
    }

    const custoBruto = corpo?.custoUnitario;
    const custo = custoBruto === undefined || custoBruto === null || custoBruto === "" ? null : numero(custoBruto);
    if (custo !== null && (!Number.isFinite(custo) || custo < 0)) {
        erros.push({ campo: "custoUnitario", mensagem: "Custo inválido" });
    }

    if (erros.length > 0) throw new AppError("Verifique os campos destacados", 400, erros);

    const conexao = await pool.getConnection();

    try {
        await conexao.beginTransaction();

        const resultado = await produtoDAO.movimentar(conexao, {
            empresaId,
            produtoId,
            tipo: tipo as produtoDAO.TipoMovimentacao,
            quantidade: tipo === "SAIDA" ? -quantidade : quantidade,
            custoUnitario: custo,
            motivo,
            usuarioId
        });

        // Entrada com custo novo atualiza o preço de custo do produto
        if (tipo === "ENTRADA" && custo !== null) {
            await conexao.execute(`UPDATE produtos SET preco_custo = ? WHERE id = ?`, [custo, produtoId]);
        }

        await conexao.commit();

        return { anterior: resultado.anterior, atual: resultado.posterior };

    } catch (erro: any) {
        await conexao.rollback();

        if (erro?.message === "ESTOQUE_INSUFICIENTE") {
            throw new AppError(`Estoque insuficiente: há ${Number(erro.disponivel)} ${produto.unidade.toLowerCase()} de "${produto.nome}".`, 409);
        }

        throw erro;

    } finally {
        conexao.release();
    }
}

export async function listarMovimentacoes(empresaId: number, produtoIdBruto: unknown) {
    const produtoId = validarId(produtoIdBruto, "Produto");
    await buscarOuFalhar(empresaId, produtoId);
    return produtoDAO.listarMovimentacoes(empresaId, produtoId);
}

// ---------------------------------------------------------------------
// Consulta pública pelo código de barras (preenche o cadastro)
// ---------------------------------------------------------------------

// Busca o nome do produto na Open Food Facts (base aberta e gratuita, com
// muitos produtos brasileiros). Não é obrigatória: se não achar ou se o
// serviço estiver fora, o cadastro continua normalmente, só sem sugestão.
export async function consultarCodigoPublico(codigoBruto: unknown) {
    const codigo = normalizarCodigo(codigoBruto);

    if (!codigoValido(codigo)) {
        throw new AppError("O código de barras deve ter de 8 a 14 números.", 400);
    }

    const base = (process.env.OPEN_FOOD_FACTS_URL || "https://world.openfoodfacts.org").replace(/\/+$/, "");
    const controle = new AbortController();
    const tempo = setTimeout(() => controle.abort(), 5000);

    try {
        const resposta = await fetch(
            `${base}/api/v2/product/${codigo}.json?fields=product_name,product_name_pt,brands,quantity,categories_tags_pt,categories`,
            {
                signal: controle.signal,
                headers: { "User-Agent": "NODSystems/1.0 (sistema de gestao para comercio)" }
            }
        );

        if (!resposta.ok) {
            return { encontrado: false as const, codigo };
        }

        const dados: any = await resposta.json();
        const p = dados?.product;

        if (dados?.status !== 1 || !p) {
            return { encontrado: false as const, codigo };
        }

        const nomeBase = (p.product_name_pt || p.product_name || "").trim();
        const marca = String(p.brands || "").split(",")[0].trim();
        const quantidade = String(p.quantity || "").trim();

        // Ex.: "Arroz Tipo 1" + "Tio João" + "5 kg" → "Arroz Tipo 1 Tio João 5 kg"
        const partes = [nomeBase];
        if (marca && !nomeBase.toLowerCase().includes(marca.toLowerCase())) partes.push(marca);
        if (quantidade && !nomeBase.toLowerCase().includes(quantidade.toLowerCase())) partes.push(quantidade);

        const nome = partes.filter(Boolean).join(" ").slice(0, 150);

        return {
            encontrado: Boolean(nome),
            codigo,
            nome: nome || null,
            marca: marca || null,
            quantidade: quantidade || null,
            fonte: "Open Food Facts"
        };

    } catch {
        return { encontrado: false as const, codigo, indisponivel: true };

    } finally {
        clearTimeout(tempo);
    }
}
