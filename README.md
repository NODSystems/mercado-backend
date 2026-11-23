# NODSystems — Mercado Backend

Backend do **NODSystems**, um SaaS de gestão para mercados locais.

## Tecnologias utilizadas

- Node.js e TypeScript
- Express
- MySQL
- JWT e bcrypt
- Nodemailer (SMTP)
- Node.js Crypto

## Funcionalidades

- Cadastro e autenticação de usuários.
- Login com JWT e gerenciamento de sessões.
- Consulta e edição de perfil.
- Alteração de senha e reautenticação.
- Envio automático de e-mail após o cadastro.
- Confirmação de e-mail com token válido por 30 minutos.
- Armazenamento do hash SHA-256 do token.
- Bloqueio de login para usuários com e-mail não verificado.

## Banco de Dados

O projeto utiliza **MySQL 8.0**.

O arquivo `database.sql` cria o banco `noddatabase`, todas as tabelas e os dados iniciais (plano gratuito, cargos padrão e permissões). Ele pode ser executado mais de uma vez sem apagar dados:

```bash
mysql -u root -p < database.sql
```

Tabelas criadas:

| Grupo | Tabelas |
|-------|---------|
| Usuários e autenticação | `usuarios`, `sessions`, `verificacao_email` |
| Planos e cobrança | `planos`, `assinaturas`, `pagamentos` |
| Empresas | `empresas`, `usuarios_empresas` |
| Cargos e permissões | `cargos`, `permissoes`, `cargos_permissoes` |
| Funcionários | `funcionarios`, `convites_empresa`, `pagamentos_funcionarios` |
| Produtos e estoque | `produtos`, `movimentacoes_estoque` |
| Vendas (PDV) | `vendas`, `itens_venda` |

**Importante:** não versione dumps com dados reais (usuários, senhas, sessões). Mudanças na estrutura devem ser feitas no `database.sql`.

### Gerenciamento de sessões

Cada login cria uma sessão de 7 dias na tabela `sessions`. O cookie `token` dura o mesmo tempo, e a cada requisição o backend confere no banco se a sessão continua ativa, então logout e revogação valem imediatamente.

## Variáveis de Ambiente

Crie um arquivo `.env` na raiz do backend, utilizando o `.env.example` como referência.

```env
PORT=3333
NODE_ENV=development

FRONTEND_URL=http://localhost:5173
API_URL=http://localhost:3333

DB_HOST=localhost
DB_USER=root
DB_PASSWORD=sua_senha
DB_NAME=noddatabase

JWT_SECRET=sua_chave_secreta

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=seu_email@gmail.com
SMTP_PASS=sua_senha_de_app

# Opcional: base pública usada para sugerir o nome pelo código de barras
OPEN_FOOD_FACTS_URL=https://world.openfoodfacts.org
```

### Descrição das variáveis


| Variável       | Descrição                      |
|----------------|--------------------------------|
| `PORT`         | Porta do servidor              |
| `NODE_ENV`     | `production` ativa cookies seguros (HTTPS) |
| `FRONTEND_URL` | Endereço do frontend (CORS, convites e redirecionamentos) |
| `API_URL`      | Endereço público da API (link de verificação de e-mail) |
| `DB_HOST`      | Endereço do MySQL              |
| `DB_USER`      | Usuário do MySQL               |
| `DB_PASSWORD`  | Senha do MySQL                 |
| `DB_NAME`      | Nome do banco                  |
| `JWT_SECRET`   | Chave de autenticação JWT      |
| `SMTP_HOST`    | Servidor de e-mail             |
| `SMTP_PORT`    | Porta SMTP                     |
| `SMTP_USER`    | E-mail remetente               |
| `SMTP_PASS`    | Senha de app do e-mail         |
| `OPEN_FOOD_FACTS_URL` | Opcional. Base pública de produtos consultada no cadastro por código de barras |


**Importante:** o arquivo `.env` contém credenciais privadas e não deve ser enviado ao GitHub. O `.env.example` deve conter as mesmas variáveis, mas sem senhas reais.

Para utilizar o Gmail no envio de e-mails, é necessário ativar a verificação em duas etapas e gerar uma senha de app.

## Como executar o projeto

Clone o repositório:

```bash
git clone https://github.com/NODSystems/mercado-backend.git
```

Entre na pasta:

```bash
cd mercado-backend
```

Instale as dependências:

```bash
npm install
```

Configure o banco de dados e o arquivo `.env`.

Inicie o servidor:

```bash
npm run dev
```

Por padrão, o backend estará disponível em:

`http://localhost:3333`

## Verificação de E-mail

Após realizar o cadastro, o usuário recebe automaticamente um e-mail com um link de confirmação.

A confirmação é realizada pela rota:

`GET /auth/verificar-email?token=TOKEN`

O link expira após **30 minutos** e não pode ser reutilizado depois da confirmação.

Enquanto o e-mail não for confirmado, a API bloqueia o login com o status **403 Forbidden**.

Se o link expirar ou o e-mail não chegar, o usuário pode pedir um novo:

`POST /auth/reenviar-verificacao` com `{ "email": "..." }`

A resposta é sempre a mesma, exista ou não o e-mail, para não revelar quem está cadastrado. É preciso esperar 60 segundos entre dois pedidos, e cada reenvio invalida os links anteriores.

Os tokens são gerados com Node.js Crypto, e apenas seus hashes SHA-256 são armazenados no MySQL.

## Funcionários

Todas as rotas ficam em `/empresas/:empresaId/...`, exigem login e vínculo ativo com a empresa. O proprietário pode tudo; os outros cargos dependem das permissões do cargo.

| Método | Rota | Permissão | O que faz |
|--------|------|-----------|-----------|
| POST | `/funcionarios/convidar` | `funcionarios.convidar` | Envia convite por e-mail |
| POST | `/funcionarios/cancelar` | `funcionarios.convidar` | Cancela convite pendente: `{ "conviteId": 1 }` ou `{ "funcionarioId": 1 }` |
| GET | `/funcionarios` | `funcionarios.visualizar` | Lista a equipe (`?status=ATIVO`, `INATIVO` ou `CONVIDADO`) |
| GET | `/funcionarios/:funcionarioId` | `funcionarios.visualizar` | Dados de um funcionário |
| PUT | `/funcionarios/:funcionarioId` | `funcionarios.editar` | Edita `nome`, `telefone`, `cpf`, `salario`, `dataAdmissao` (campos não enviados ficam como estão) |
| PATCH | `/funcionarios/:funcionarioId/cargo` | `funcionarios.editar` | Muda o cargo: `{ "cargoId": 2 }` |
| PATCH | `/funcionarios/:funcionarioId/status` | `funcionarios.remover` | `{ "status": "INATIVO" }` tira o acesso; `"ATIVO"` devolve |
| DELETE | `/funcionarios/:funcionarioId` | `funcionarios.remover` | Remove de vez (bloqueado se tiver pagamentos: inative em vez disso) |
| POST | `/funcionarios/:funcionarioId/pagamentos` | `funcionarios.pagar` | Registra pagamento |
| GET | `/funcionarios/:funcionarioId/pagamentos` | `funcionarios.pagar` | Histórico e total pago |
| DELETE | `/funcionarios/:funcionarioId/pagamentos/:pagamentoId` | `funcionarios.pagar` | Apaga pagamento lançado por engano |
| GET | `/cargos` | — | Cargos disponíveis para a empresa |

Regras:

- Ninguém altera o próprio cargo, status ou cadastro de funcionário.
- Mudar o cargo de quem ainda está convidado altera o convite: o cargo novo vale quando a pessoa aceitar.
- Cancelar o convite de quem nunca entrou na empresa tira a pessoa da lista. Quem já foi funcionário volta para `INATIVO`.
- Convidado não pode ser pago nem inativado (cancele o convite).
- Rotas que alteram dados exigem empresa `ATIVA`.

Exemplo de pagamento:

```json
{
  "tipo": "SALARIO",
  "valor": 2500.50,
  "referencia": "2026-11",
  "dataPagamento": "2026-11-05",
  "metodoPagamento": "PIX",
  "observacao": "Salário de novembro"
}
```

`tipo`: `SALARIO` (padrão), `ADIANTAMENTO`, `BONUS`, `COMISSAO` ou `OUTRO`. Sem `dataPagamento`, usa a data de hoje. Os pagamentos ficam na tabela `pagamentos_funcionarios` (a tabela `pagamentos` é a cobrança do plano).

## Produtos e estoque

Rotas em `/empresas/:empresaId/produtos`.

| Método | Rota | Permissão | O que faz |
|--------|------|-----------|-----------|
| GET | `/produtos` | `produtos.visualizar` | Lista (`?busca=`, `?inativos=1`, `?estoqueBaixo=1`) |
| GET | `/produtos/codigo/:codigo` | `produtos.visualizar` | Busca pelo código de barras (usado pelo PDV) |
| GET | `/produtos/consulta-codigo/:codigo` | `produtos.cadastrar` | Consulta o código no Open Food Facts para sugerir o nome |
| GET | `/produtos/:produtoId` | `produtos.visualizar` | Dados de um produto |
| POST | `/produtos` | `produtos.cadastrar` | Cadastra |
| PUT | `/produtos/:produtoId` | `produtos.editar` | Edita os dados (o estoque só muda por movimentação) |
| PATCH | `/produtos/:produtoId/ativo` | `produtos.editar` | `{ "ativo": false }` desativa; `true` reativa |
| DELETE | `/produtos/:produtoId` | `produtos.excluir` | Apaga; se já foi vendido, só desativa |
| POST | `/produtos/:produtoId/movimentacoes` | `estoque.movimentar` | Entrada, saída ou ajuste |
| GET | `/produtos/:produtoId/movimentacoes` | `estoque.visualizar` | Histórico do produto |

Cadastro:

```json
{
  "nome": "Arroz Tio João 5kg",
  "codigoBarras": "7893500020110",
  "categoria": "Mercearia",
  "unidade": "UN",
  "precoVenda": 27.90,
  "precoCusto": 21.50,
  "estoqueMinimo": 5,
  "estoqueInicial": 20
}
```

- `unidade`: `UN`, `KG`, `L` ou `CX`. `UN` e `CX` só aceitam quantidades inteiras; `KG` e `L` aceitam até 3 casas.
- Sem `codigoBarras`, o sistema gera um EAN-13 interno começando com `2` (faixa reservada para uso da loja), que pode ser impresso em etiqueta.
- O código é único por empresa. O plano limita a quantidade de produtos ativos (`planos.limite_produtos`).

Movimentação: `{ "tipo": "ENTRADA" | "SAIDA" | "AJUSTE", "quantidade": 10, "custoUnitario": 21.50, "motivo": "..." }`. `AJUSTE` define o valor contado; `SAIDA` e `AJUSTE` exigem motivo; entrada com custo atualiza o preço de custo. Toda mudança fica registrada em `movimentacoes_estoque`, inclusive as vendas e os cancelamentos.

## Vendas (PDV)

| Método | Rota | Permissão | O que faz |
|--------|------|-----------|-----------|
| POST | `/vendas` | `vendas.realizar` | Registra a venda |
| GET | `/vendas` | `vendas.visualizar` | Lista (`?inicio=AAAA-MM-DD&fim=AAAA-MM-DD&status=`; padrão: hoje) |
| GET | `/vendas/:vendaId` | `vendas.visualizar` | Venda com os itens |
| POST | `/vendas/:vendaId/cancelar` | `vendas.cancelar` | `{ "motivo": "..." }` cancela e devolve ao estoque |

```json
{
  "itens": [{ "produtoId": 1, "quantidade": 2 }, { "produtoId": 7, "quantidade": 0.75 }],
  "formaPagamento": "DINHEIRO",
  "desconto": 1.00,
  "valorRecebido": 100
}
```

- O preço vem do cadastro, nunca da tela. O total e o troco são calculados no backend.
- Tudo acontece numa transação com os produtos travados: se faltar estoque de um item, nada é gravado. Duas vendas ao mesmo tempo não vendem a mesma unidade duas vezes.
- `formaPagamento`: `DINHEIRO` (exige `valorRecebido`), `PIX`, `DEBITO` ou `CREDITO`.
- Quem não tem `relatorios.visualizar` (ex.: vendedor) vê só as próprias vendas.

## Próximas melhorias

- [x] Reenvio de e-mail de confirmação.
- [x] Tratamento de falhas no envio de e-mails.
- [ ] Nova verificação após alteração do e-mail.
- [ ] Testes completos do fluxo de autenticação.
- [ ] Integração da confirmação com o frontend.
- [x] Documentação SQL das tabelas de sessões.

---

**NODSystems — Sistema de gestão para mercados locais.**