# mercado-backend
Backend do SaaS de gestão para mercados locais

## Banco de Dados

O projeto utiliza **MySQL**. Para criar o banco de dados e a tabela de usuários, execute o script abaixo:

```sql
CREATE DATABASE `noddatabase`
    /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci */
    /*!80016 DEFAULT ENCRYPTION='N' */;

USE noddatabase;

CREATE TABLE `usuarios` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `nome` VARCHAR(120) NOT NULL,
    `email` VARCHAR(120) NOT NULL,
    `senha` VARCHAR(255) NOT NULL,
    `tipo` ENUM('ADMIN', 'DONO') NOT NULL DEFAULT 'DONO',
    `status` TINYINT(1) NOT NULL DEFAULT '1',
    `data_criacao` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `data_atualizacao` DATETIME DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_usuarios_email` (`email`)
) ENGINE=InnoDB
  AUTO_INCREMENT=2
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_0900_ai_ci;
```

### Estrutura da tabela `usuarios`

| Campo              | Tipo         | Descrição                          |
| ------------------ | ------------ | ---------------------------------- |
| `id`               | INT          | Identificador único do usuário     |
| `nome`             | VARCHAR(120) | Nome do usuário                    |
| `email`            | VARCHAR(120) | Email único do usuário             |
| `senha`            | VARCHAR(255) | Senha armazenada em formato hash   |
| `tipo`             | ENUM         | Tipo de usuário: `ADMIN` ou `DONO` |
| `status`           | TINYINT(1)   | Indica se o usuário está ativo     |
| `data_criacao`     | DATETIME     | Data de criação do usuário         |
| `data_atualizacao` | DATETIME     | Data da última atualização         |

## Variáveis de Ambiente

Crie um arquivo `.env` na raiz do projeto e configure as seguintes variáveis:

```env
PORT=3333

DB_HOST=localhost
DB_USER=root
DB_PASSWORD=sua_senha
DB_NAME=noddatabase

JWT_SECRET=uma_chave_muito_secreta
```

### Descrição das variáveis

| Variável      | Descrição                                          |
| ------------- | -------------------------------------------------- |
| `PORT`        | Porta utilizada pelo servidor                      |
| `DB_HOST`     | Endereço do servidor MySQL                         |
| `DB_USER`     | Usuário do MySQL                                   |
| `DB_PASSWORD` | Senha do usuário do MySQL                          |
| `DB_NAME`     | Nome do banco de dados                             |
| `JWT_SECRET`  | Chave secreta utilizada para assinar os tokens JWT |

> **Importante:** o arquivo `.env` não deve ser enviado para o GitHub. Ele já está incluído no `.gitignore` do projeto.
