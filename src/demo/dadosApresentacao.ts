// Cria uma empresa de DEMONSTRAÇÃO com 30 dias de movimento, para
// apresentar o sistema com gráficos e relatórios preenchidos.
//
//   npm run demo                (no computador)
//   DEMO_AUTO=true no servidor  (cria uma vez ao subir, se não existir)
//
// Pode rodar de novo: apaga a demonstração anterior e cria outra.
// Todos os dados são fictícios. Contas criadas (senha: demo12345):
//   dono@demo.nod  ·  gerente@demo.nod  ·  vendedor@demo.nod  ·  estoque@demo.nod
import { RowDataPacket } from "../config/database";
import pool from "../config/database";
import { criptografar } from "../utils/senhaUtil";
import * as produtoDAO from "../dao/produtoDAO";

const SENHA = "demo12345";
const DIAS = 30;

const CONTAS = [
    { nome: "Ana Souza", email: "dono@demo.nod", cargoId: null, salario: null },
    { nome: "Gilberto Lima", email: "gerente@demo.nod", cargoId: 1, salario: 3200 },
    { nome: "Bruna Costa", email: "vendedor@demo.nod", cargoId: 2, salario: 1900 },
    { nome: "Edu Martins", email: "estoque@demo.nod", cargoId: 3, salario: 1850 },
] as const;

// nome, categoria, unidade, venda, custo, estoque inicial, mínimo, "popularidade"
const PRODUTOS: [string, string, "UN" | "KG" | "L" | "CX", number, number, number, number, number][] = [
    ["Arroz branco 5 kg", "Mercearia", "UN", 27.9, 21.5, 60, 10, 6],
    ["Feijão carioca 1 kg", "Mercearia", "UN", 8.99, 6.2, 80, 15, 7],
    ["Açúcar refinado 1 kg", "Mercearia", "UN", 4.99, 3.4, 50, 10, 4],
    ["Café torrado 500 g", "Mercearia", "UN", 18.9, 13.8, 40, 8, 5],
    ["Óleo de soja 900 ml", "Mercearia", "UN", 7.49, 5.6, 50, 10, 4],
    ["Macarrão espaguete 500 g", "Mercearia", "UN", 4.29, 2.9, 70, 12, 5],
    ["Farinha de trigo 1 kg", "Mercearia", "UN", 5.49, 3.9, 30, 8, 2],
    ["Leite integral 1 L", "Laticínios", "UN", 5.79, 4.3, 120, 24, 9],
    ["Manteiga 200 g", "Laticínios", "UN", 12.9, 9.1, 25, 6, 2],
    ["Queijo muçarela", "Frios", "KG", 49.9, 36, 8, 2, 3],
    ["Presunto cozido", "Frios", "KG", 39.9, 28, 6, 2, 2],
    ["Pão francês", "Padaria", "KG", 18.9, 9.5, 25, 5, 10],
    ["Banana prata", "Hortifrúti", "KG", 6.99, 4.2, 30, 8, 6],
    ["Tomate", "Hortifrúti", "KG", 8.49, 5.1, 20, 6, 5],
    ["Refrigerante cola 2 L", "Bebidas", "UN", 9.99, 6.8, 48, 12, 6],
    ["Água mineral 1,5 L", "Bebidas", "UN", 3.49, 1.9, 60, 12, 5],
    ["Suco de uva 1 L", "Bebidas", "UN", 11.9, 8.2, 20, 6, 2],
    ["Cerveja lata 350 ml", "Bebidas", "CX", 42.9, 33, 15, 4, 3],
    ["Detergente 500 ml", "Limpeza", "UN", 2.79, 1.7, 40, 10, 3],
    ["Sabão em pó 1,6 kg", "Limpeza", "UN", 21.9, 15.5, 20, 5, 2],
    ["Papel higiênico 12 rolos", "Higiene", "UN", 19.9, 14, 25, 6, 3],
    ["Creme dental 90 g", "Higiene", "UN", 4.59, 2.8, 30, 8, 2],
];

const FORMAS = ["PIX", "PIX", "PIX", "DEBITO", "DEBITO", "CREDITO", "DINHEIRO", "DINHEIRO"] as const;

// Números "aleatórios" que se repetem a cada execução
function gerador(semente: number) {
    let estado = semente;
    return () => {
        estado = (estado * 1664525 + 1013904223) % 4294967296;
        return estado / 4294967296;
    };
}
const aleatorio = gerador(2026);
const escolher = <T,>(lista: readonly T[]) => lista[Math.floor(aleatorio() * lista.length)];
const centavos = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

function diaAtras(dias: number, hora: number, minuto: number) {
    const d = new Date();
    d.setDate(d.getDate() - dias);
    d.setHours(hora, minuto, Math.floor(aleatorio() * 60), 0);
    return d;
}

async function apagarDemonstracaoAnterior() {
    const [empresas] = await pool.query<RowDataPacket[]>(
        `SELECT DISTINCT ue.empresa_id FROM usuarios_empresas ue
         INNER JOIN usuarios u ON u.id = ue.usuario_id
         WHERE u.email LIKE '%@demo.nod'`
    );
    for (const { empresa_id } of empresas) {
        // A FK com CASCADE apaga produtos, vendas, equipe etc.
        await pool.execute(`DELETE FROM pagamentos_funcionarios WHERE empresa_id = ?`, [empresa_id]);
        await pool.execute(`DELETE FROM movimentacoes_estoque WHERE empresa_id = ?`, [empresa_id]);
        await pool.execute(`DELETE FROM empresas WHERE id = ?`, [empresa_id]);
    }
    await pool.execute(`DELETE FROM usuarios WHERE email LIKE '%@demo.nod'`);
}

export async function demonstracaoExiste(): Promise<boolean> {
    const [linhas] = await pool.query<RowDataPacket[]>(`SELECT 1 FROM usuarios WHERE email = 'dono@demo.nod' LIMIT 1`);
    return linhas.length > 0;
}

// Devolve um resumo do que foi criado
export async function criarDemonstracao(): Promise<string> {
    await apagarDemonstracaoAnterior();

    const hash = await criptografar(SENHA);
    const ids: Record<string, number> = {};
    for (const c of CONTAS) {
        const [r] = await pool.execute<any>(
            `INSERT INTO usuarios (nome, email, senha, email_verificado) VALUES (?, ?, ?, 1)`,
            [c.nome, c.email, hash]
        );
        ids[c.email] = r.insertId;
    }
    const dono = ids["dono@demo.nod"];

    const [emp] = await pool.execute<any>(
        `INSERT INTO empresas (plano_id, razao_social, nome_fantasia, cnpj, tipo_negocio, telefone, email_comercial,
                               cep, estado, cidade, rua, numero)
         VALUES (1, 'Mercado Demonstração LTDA', 'Mercado Demonstração', NULL, 'Mercadinho / Mercado',
                 '12999990000', 'contato@demo.nod', '12500000', 'SP', 'Guaratinguetá', 'Rua Exemplo', '100')`
    );
    const empresaId: number = emp.insertId;
    await pool.execute(`INSERT INTO usuarios_empresas (usuario_id, empresa_id, cargo) VALUES (?, ?, 'PROPRIETARIO')`, [dono, empresaId]);
    await pool.execute(`INSERT INTO assinaturas (empresa_id, plano_id, status) VALUES (?, 1, 'ativa')`, [empresaId]);

    const funcionarios: { id: number; nome: string; salario: number }[] = [];
    for (const c of CONTAS) {
        if (!c.cargoId) continue;
        const uid = ids[c.email];
        await pool.execute(
            `INSERT INTO usuarios_empresas (usuario_id, empresa_id, cargo, cargo_id) VALUES (?, ?, 'FUNCIONARIO', ?)`,
            [uid, empresaId, c.cargoId]
        );
        const [f] = await pool.execute<any>(
            `INSERT INTO funcionarios (empresa_id, usuario_id, nome, email, salario, data_admissao, status)
             VALUES (?, ?, ?, ?, ?, ?, 'ATIVO')`,
            [empresaId, uid, c.nome, c.email, c.salario, diaAtras(120, 9, 0)]
        );
        funcionarios.push({ id: f.insertId, nome: c.nome, salario: c.salario! });
    }

    // Produtos (código interno gerado pelo próprio sistema)
    type P = { id: number; nome: string; codigo: string; unidade: string; preco: number; estoque: number; peso: number };
    const produtos: P[] = [];
    for (const [nome, categoria, unidade, venda, custo, inicial, minimo, peso] of PRODUTOS) {
        const id = await produtoDAO.criar(empresaId, {
            nome, codigoBarras: null, categoria, unidade, precoVenda: venda, precoCusto: custo, estoqueMinimo: minimo
        }, inicial, dono);
        const [linhas] = await pool.execute<RowDataPacket[]>(`SELECT codigo_barras FROM produtos WHERE id = ?`, [id]);
        produtos.push({ id, nome, codigo: linhas[0].codigo_barras, unidade, preco: venda, estoque: inicial, peso });
    }
    // O cadastro foi "há 31 dias"
    await pool.execute(`UPDATE movimentacoes_estoque SET data_criacao = ? WHERE empresa_id = ?`, [diaAtras(DIAS + 1, 8, 0), empresaId]);

    const sorteio = produtos.flatMap((p) => Array(p.peso).fill(p) as P[]);
    const vendedores = [ids["vendedor@demo.nod"], ids["vendedor@demo.nod"], ids["gerente@demo.nod"], dono];
    let totalVendas = 0;

    async function movimento(p: P, tipo: string, qtd: number, quando: Date, motivo: string, vendaId: number | null, usuario: number, custo: number | null = null) {
        const anterior = p.estoque;
        p.estoque = Math.round((p.estoque + qtd) * 1000) / 1000;
        await pool.execute(
            `INSERT INTO movimentacoes_estoque (empresa_id, produto_id, tipo, quantidade, estoque_anterior, estoque_posterior,
                                                custo_unitario, motivo, venda_id, usuario_id, data_criacao)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [empresaId, p.id, tipo, qtd, anterior, p.estoque, custo, motivo, vendaId, usuario, quando]
        );
    }

    for (let dia = DIAS; dia >= 0; dia--) {
        const data = diaAtras(dia, 12, 0);
        const fimDeSemana = data.getDay() === 0 || data.getDay() === 6;
        const agora = new Date();

        // Reposição semanal (segunda-feira)
        if (data.getDay() === 1 && dia > 0) {
            for (const p of produtos) {
                const [linha] = PRODUTOS.filter((x) => x[0] === p.nome);
                if (p.estoque < linha[5] * 0.5) {
                    const qtd = Math.round(linha[5] * 0.8);
                    await movimento(p, "ENTRADA", qtd, diaAtras(dia, 7, 30), "Reposição semanal – fornecedor", null, ids["estoque@demo.nod"], linha[4]);
                }
            }
        }

        const quantidade = Math.floor(aleatorio() * 8) + (fimDeSemana ? 16 : 10);
        for (let i = 0; i < quantidade; i++) {
            const hora = 7 + Math.floor((i / quantidade) * 13);
            const minuto = Math.floor(aleatorio() * 60);
            const quando = diaAtras(dia, hora, minuto);
            if (quando > agora) break;

            const itens = new Map<number, { p: P; qtd: number }>();
            const nItens = 1 + Math.floor(aleatorio() * 4);
            for (let k = 0; k < nItens; k++) {
                const p = escolher(sorteio);
                const qtd = p.unidade === "KG" ? Math.round((0.2 + aleatorio() * 1.3) * 1000) / 1000
                    : 1 + Math.floor(aleatorio() * (p.unidade === "CX" ? 1 : 3));
                const atual = itens.get(p.id)?.qtd ?? 0;
                if (p.estoque - atual - qtd < 0) continue;
                itens.set(p.id, { p, qtd: Math.round((atual + qtd) * 1000) / 1000 });
            }
            if (itens.size === 0) continue;

            const linhas = [...itens.values()].map(({ p, qtd }) => ({ p, qtd, subtotal: centavos(p.preco * qtd) }));
            const subtotal = centavos(linhas.reduce((t, l) => t + l.subtotal, 0));
            const desconto = aleatorio() < 0.06 ? centavos(Math.min(5, subtotal * 0.05)) : 0;
            const total = centavos(subtotal - desconto);
            const forma = escolher(FORMAS);
            const recebido = forma === "DINHEIRO" ? Math.max(total, Math.ceil(total / 10) * 10) : null;
            const vendedor = escolher(vendedores);

            const [v] = await pool.execute<any>(
                `INSERT INTO vendas (empresa_id, usuario_id, subtotal, desconto, total, forma_pagamento, valor_recebido, troco, data_criacao)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [empresaId, vendedor, subtotal, desconto, total, forma, recebido, recebido === null ? null : centavos(recebido - total), quando]
            );
            for (const l of linhas) {
                await pool.execute(
                    `INSERT INTO itens_venda (venda_id, produto_id, nome_produto, codigo_barras, unidade, quantidade, preco_unitario, subtotal)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [v.insertId, l.p.id, l.p.nome, l.p.codigo, l.p.unidade, l.qtd, l.p.preco, l.subtotal]
                );
                await movimento(l.p, "VENDA", -l.qtd, quando, `Venda #${v.insertId}`, v.insertId, vendedor);
            }
            totalVendas++;
        }
    }

    for (const p of produtos) {
        await pool.execute(`UPDATE produtos SET estoque_atual = ? WHERE id = ?`, [p.estoque, p.id]);
    }

    // Salários (dia 5) e contas do mês
    const hoje = new Date();
    for (const mesAtras of [1, 0]) {
        const ref = new Date(hoje.getFullYear(), hoje.getMonth() - mesAtras, 5, 10, 0, 0);
        if (ref > hoje) continue;
        // Salário pago no dia 5 é o do mês anterior
        const competencia = new Date(ref.getFullYear(), ref.getMonth() - 1, 1);
        const referencia = `${competencia.getFullYear()}-${String(competencia.getMonth() + 1).padStart(2, "0")}`;
        for (const f of funcionarios) {
            await pool.execute(
                `INSERT INTO pagamentos_funcionarios (empresa_id, funcionario_id, tipo, valor, referencia, data_pagamento, metodo_pagamento, registrado_por)
                 VALUES (?, ?, 'SALARIO', ?, ?, ?, 'PIX', ?)`,
                [empresaId, f.id, f.salario, referencia, ref, dono]
            );
        }
        const contas: [number, string, string, number][] = [
            [3, "Aluguel", "Aluguel do ponto", 2200],
            [8, "Energia e água", "Conta de energia", 412.35],
            [10, "Internet e telefone", "Internet + telefone fixo", 129.9],
            [12, "Compra de mercadorias", "Distribuidora – pedido quinzenal", 3180.4],
            [26, "Compra de mercadorias", "Distribuidora – pedido quinzenal", 2945.1],
        ];
        for (const [diaMes, categoria, descricao, valor] of contas) {
            const quando = new Date(hoje.getFullYear(), hoje.getMonth() - mesAtras, diaMes);
            if (quando > hoje) continue;
            await pool.execute(
                `INSERT INTO lancamentos_financeiros (empresa_id, tipo, categoria, descricao, valor, data_lancamento, usuario_id)
                 VALUES (?, 'SAIDA', ?, ?, ?, ?, ?)`,
                [empresaId, categoria, descricao, valor, quando, dono]
            );
        }
    }

    const linhas = [
        `Empresa "Mercado Demonstração" criada (id ${empresaId}) com ${produtos.length} produtos e ${totalVendas} vendas em ${DIAS} dias.`,
        `Entre com uma destas contas (senha ${SENHA}):`,
        ...CONTAS.map((c) => `  ${c.email.padEnd(20)} ${c.cargoId ? ["", "Gerente", "Vendedor", "Estoquista"][c.cargoId] : "Proprietário"}`),
    ];
    return linhas.join("\n");
}
