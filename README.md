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

Para criar o banco e as tabelas de usuários e verificação de e-mail, execute:

```sql
CREATE DATABASE IF NOT EXISTS noddatabase
CHARACTER SET utf8mb4
COLLATE utf8mb4_0900_ai_ci;

USE noddatabase;

CREATE TABLE usuarios (
    id INT NOT NULL AUTO_INCREMENT,
    nome VARCHAR(120) NOT NULL,
    email VARCHAR(120) NOT NULL,
    senha VARCHAR(255) NOT NULL,
    tipo ENUM('ADMIN', 'DONO') NOT NULL DEFAULT 'DONO',
    status TINYINT(1) NOT NULL DEFAULT 1,
    email_verificado BOOLEAN NOT NULL DEFAULT FALSE,
    data_criacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao DATETIME DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uk_usuarios_email (email)
) ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE verificacao_email (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    expira_em DATETIME NOT NULL,
    criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (usuario_id)
        REFERENCES usuarios(id)
        ON DELETE CASCADE
);
```

### Estrutura da tabela `usuarios`


### Estrutura da tabela `usuarios`

| Campo              | Tipo         | Descrição                           |
|--------------------|--------------|-------------------------------------|
| `id`               | INT          | Identificador único do usuário      |
| `nome`             | VARCHAR(120) | Nome do usuário                     |
| `email`            | VARCHAR(120) | E-mail único do usuário             |
| `senha`            | VARCHAR(255) | Senha armazenada em formato hash    |
| `tipo`             | ENUM         | Tipo de usuário: `ADMIN` ou `DONO`  |
| `status`           | TINYINT(1)   | Indica se o usuário está ativo      |
| `email_verificado` | BOOLEAN      | Indica se confirmou o e-mail        |
| `data_criacao`     | DATETIME     | Data de criação do usuário          |
| `data_atualizacao` | DATETIME     | Data da última atualização          |

### Estrutura da tabela `verificacao_email`

| Campo        | Tipo     | Descrição                         |
|--------------|----------|-----------------------------------|
| `id`         | INT      | Identificador único do registro   |
| `usuario_id` | INT      | ID do usuário associado           |
| `token_hash` | CHAR(64) | Hash SHA-256 do token             |
| `expira_em`  | DATETIME | Data de expiração do token        |
| `criado_em`  | DATETIME | Data de criação do registro       |


### Gerenciamento de sessões

O backend possui gerenciamento de sessões para autenticação de usuários.

**Observação:** o SQL das tabelas de sessões ainda precisa ser adicionado após conferir a estrutura utilizada no projeto.

## Variáveis de Ambiente

Crie um arquivo `.env` na raiz do backend, utilizando o `.env.example` como referência.

```env
PORT=3333

DB_HOST=localhost
DB_USER=root
DB_PASSWORD=sua_senha
DB_NAME=noddatabase

JWT_SECRET=sua_chave_secreta

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=seu_email@gmail.com
SMTP_PASS=sua_senha_de_app
```

### Descrição das variáveis


| Variável       | Descrição                      |
|----------------|--------------------------------|
| `PORT`         | Porta do servidor              |
| `DB_HOST`      | Endereço do MySQL              |
| `DB_USER`      | Usuário do MySQL               |
| `DB_PASSWORD`  | Senha do MySQL                 |
| `DB_NAME`      | Nome do banco                  |
| `JWT_SECRET`   | Chave de autenticação JWT      |
| `SMTP_HOST`    | Servidor de e-mail             |
| `SMTP_PORT`    | Porta SMTP                     |
| `SMTP_USER`    | E-mail remetente               |
| `SMTP_PASS`    | Senha de app do e-mail         |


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

Os tokens são gerados com Node.js Crypto, e apenas seus hashes SHA-256 são armazenados no MySQL.

## Próximas melhorias

- [ ] Reenvio de e-mail de confirmação.
- [ ] Tratamento de falhas no envio de e-mails.
- [ ] Nova verificação após alteração do e-mail.
- [ ] Testes completos do fluxo de autenticação.
- [ ] Integração da confirmação com o frontend.
- [ ] Documentação SQL das tabelas de sessões.

---

**NODSystems — Sistema de gestão para mercados locais.**