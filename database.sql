-- =====================================================================
-- NODSystems — estrutura do banco de dados (MySQL 8.0)
--
-- Seguro para rodar mais de uma vez: só cria o que ainda não existe
-- e não apaga nenhum dado. Contém apenas a estrutura e os dados
-- iniciais do sistema (plano gratuito, cargos e permissões).
-- =====================================================================

CREATE DATABASE IF NOT EXISTS noddatabase
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_0900_ai_ci;

USE noddatabase;

-- ---------------------------------------------------------------------
-- Usuários e autenticação
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS usuarios (
    id INT NOT NULL AUTO_INCREMENT,
    nome VARCHAR(120) NOT NULL,
    email VARCHAR(120) NOT NULL,
    senha VARCHAR(255) NOT NULL,
    tipo ENUM('ADMIN', 'DONO') NOT NULL DEFAULT 'DONO',
    status TINYINT(1) NOT NULL DEFAULT 1,
    email_verificado TINYINT(1) NOT NULL DEFAULT 0,
    data_criacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao DATETIME DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_usuarios_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS sessions (
    id VARCHAR(36) NOT NULL,
    user_id INT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME NOT NULL,
    revoked_at DATETIME DEFAULT NULL,
    user_agent TEXT,
    PRIMARY KEY (id),
    KEY idx_sessions_user_id (user_id),
    CONSTRAINT fk_sessions_user FOREIGN KEY (user_id)
        REFERENCES usuarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS verificacao_email (
    id INT NOT NULL AUTO_INCREMENT,
    usuario_id INT NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expira_em DATETIME NOT NULL,
    criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY token_hash (token_hash),
    KEY usuario_id (usuario_id),
    CONSTRAINT verificacao_email_ibfk_1 FOREIGN KEY (usuario_id)
        REFERENCES usuarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Links de "esqueci minha senha" (só o hash do token fica salvo)
CREATE TABLE IF NOT EXISTS recuperacao_senha (
    id INT NOT NULL AUTO_INCREMENT,
    usuario_id INT NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expira_em DATETIME NOT NULL,
    usado_em DATETIME DEFAULT NULL,
    criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY token_hash (token_hash),
    KEY usuario_id (usuario_id),
    CONSTRAINT recuperacao_senha_ibfk_1 FOREIGN KEY (usuario_id)
        REFERENCES usuarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Planos, empresas e cobrança
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS planos (
    id INT NOT NULL AUTO_INCREMENT,
    nome VARCHAR(80) NOT NULL,
    slug VARCHAR(50) NOT NULL,
    preco DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    limite_usuarios INT NOT NULL DEFAULT 1,
    limite_produtos INT DEFAULT NULL,
    ativo TINYINT(1) NOT NULL DEFAULT 1,
    data_criacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_planos_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS empresas (
    id INT NOT NULL AUTO_INCREMENT,
    plano_id INT NOT NULL DEFAULT 1,
    razao_social VARCHAR(150) NOT NULL,
    nome_fantasia VARCHAR(150) DEFAULT NULL,
    cnpj VARCHAR(20) DEFAULT NULL,
    tipo_negocio VARCHAR(100) NOT NULL,
    telefone VARCHAR(20) NOT NULL,
    email_comercial VARCHAR(120) NOT NULL,
    cep VARCHAR(10) NOT NULL,
    estado CHAR(2) NOT NULL,
    cidade VARCHAR(100) NOT NULL,
    rua VARCHAR(150) NOT NULL,
    numero VARCHAR(20) NOT NULL,
    status ENUM('ATIVA', 'SUSPENSA') NOT NULL DEFAULT 'ATIVA',
    data_criacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao DATETIME DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_empresas_plano_id (plano_id),
    CONSTRAINT fk_empresas_planos FOREIGN KEY (plano_id) REFERENCES planos (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS assinaturas (
    id INT NOT NULL AUTO_INCREMENT,
    empresa_id INT NOT NULL,
    plano_id INT NOT NULL,
    gateway_subscription_id VARCHAR(150) DEFAULT NULL,
    status ENUM('pendente', 'ativa', 'atrasada', 'cancelada') NOT NULL DEFAULT 'pendente',
    periodo_inicio DATETIME DEFAULT NULL,
    periodo_fim DATETIME DEFAULT NULL,
    data_criacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao DATETIME DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_assinaturas_empresa (empresa_id),
    KEY idx_assinaturas_plano (plano_id),
    CONSTRAINT fk_assinaturas_empresa FOREIGN KEY (empresa_id)
        REFERENCES empresas (id) ON DELETE CASCADE,
    CONSTRAINT fk_assinaturas_plano FOREIGN KEY (plano_id) REFERENCES planos (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS pagamentos (
    id INT NOT NULL AUTO_INCREMENT,
    empresa_id INT NOT NULL,
    assinatura_id INT DEFAULT NULL,
    gateway_payment_id VARCHAR(150) DEFAULT NULL,
    valor DECIMAL(10,2) NOT NULL,
    status ENUM('pago', 'pendente', 'recusado', 'reembolsado') NOT NULL DEFAULT 'pendente',
    metodo_pagamento VARCHAR(50) DEFAULT NULL,
    data_pagamento DATETIME DEFAULT NULL,
    data_criacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_pagamentos_empresa (empresa_id),
    KEY idx_pagamentos_assinatura (assinatura_id),
    CONSTRAINT fk_pagamentos_assinatura FOREIGN KEY (assinatura_id)
        REFERENCES assinaturas (id) ON DELETE SET NULL,
    CONSTRAINT fk_pagamentos_empresa FOREIGN KEY (empresa_id)
        REFERENCES empresas (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Cargos e permissões
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS cargos (
    id INT NOT NULL AUTO_INCREMENT,
    empresa_id INT DEFAULT NULL, -- NULL = cargo padrão do sistema
    nome VARCHAR(100) NOT NULL,
    descricao VARCHAR(255) DEFAULT NULL,
    predefinido TINYINT(1) NOT NULL DEFAULT 0,
    data_criacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_cargos_empresa (empresa_id),
    CONSTRAINT fk_cargos_empresa FOREIGN KEY (empresa_id)
        REFERENCES empresas (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS permissoes (
    id INT NOT NULL AUTO_INCREMENT,
    chave VARCHAR(100) NOT NULL,
    nome VARCHAR(120) NOT NULL,
    descricao VARCHAR(255) DEFAULT NULL,
    modulo VARCHAR(60) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_permissoes_chave (chave),
    KEY idx_permissoes_modulo (modulo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS cargos_permissoes (
    id INT NOT NULL AUTO_INCREMENT,
    cargo_id INT NOT NULL,
    permissao_id INT NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_cargo_permissao (cargo_id, permissao_id),
    KEY idx_cp_permissao (permissao_id),
    CONSTRAINT fk_cp_cargo FOREIGN KEY (cargo_id)
        REFERENCES cargos (id) ON DELETE CASCADE,
    CONSTRAINT fk_cp_permissao FOREIGN KEY (permissao_id)
        REFERENCES permissoes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Vínculos, funcionários e convites
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS usuarios_empresas (
    id INT NOT NULL AUTO_INCREMENT,
    usuario_id INT NOT NULL,
    empresa_id INT NOT NULL,
    cargo ENUM('PROPRIETARIO', 'ADMINISTRADOR', 'FUNCIONARIO') NOT NULL DEFAULT 'PROPRIETARIO',
    cargo_id INT DEFAULT NULL,
    data_vinculo DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_usuario_empresa (usuario_id, empresa_id),
    KEY idx_ue_empresa (empresa_id),
    KEY fk_ue_cargo (cargo_id),
    CONSTRAINT fk_ue_cargo FOREIGN KEY (cargo_id)
        REFERENCES cargos (id) ON DELETE RESTRICT,
    CONSTRAINT fk_ue_empresa FOREIGN KEY (empresa_id)
        REFERENCES empresas (id) ON DELETE CASCADE,
    CONSTRAINT fk_ue_usuario FOREIGN KEY (usuario_id)
        REFERENCES usuarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS funcionarios (
    id INT NOT NULL AUTO_INCREMENT,
    empresa_id INT NOT NULL,
    usuario_id INT DEFAULT NULL,
    nome VARCHAR(120) NOT NULL,
    email VARCHAR(120) NOT NULL,
    telefone VARCHAR(20) DEFAULT NULL,
    cpf VARCHAR(14) DEFAULT NULL,
    salario DECIMAL(10,2) DEFAULT NULL,
    data_admissao DATE DEFAULT NULL,
    status ENUM('CONVIDADO', 'ATIVO', 'INATIVO') NOT NULL DEFAULT 'CONVIDADO',
    data_criacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao DATETIME DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_funcionario_empresa_email (empresa_id, email),
    KEY idx_funcionario_usuario (usuario_id),
    CONSTRAINT fk_funcionario_empresa FOREIGN KEY (empresa_id)
        REFERENCES empresas (id) ON DELETE CASCADE,
    CONSTRAINT fk_funcionario_usuario FOREIGN KEY (usuario_id)
        REFERENCES usuarios (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS convites_empresa (
    id INT NOT NULL AUTO_INCREMENT,
    empresa_id INT NOT NULL,
    nome VARCHAR(120) NOT NULL,
    email VARCHAR(120) NOT NULL,
    telefone VARCHAR(20) DEFAULT NULL,
    cargo_id INT NOT NULL,
    token_hash VARCHAR(255) NOT NULL,
    status ENUM('PENDENTE', 'ACEITO', 'EXPIRADO', 'CANCELADO') NOT NULL DEFAULT 'PENDENTE',
    convidado_por INT NOT NULL,
    expira_em DATETIME NOT NULL,
    data_criacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_aceite DATETIME DEFAULT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_convite_token (token_hash),
    KEY idx_convite_empresa_email (empresa_id, email),
    KEY idx_convite_empresa_email_status (empresa_id, email, status),
    KEY fk_convite_cargo (cargo_id),
    KEY fk_convite_usuario (convidado_por),
    CONSTRAINT fk_convite_cargo FOREIGN KEY (cargo_id)
        REFERENCES cargos (id) ON DELETE RESTRICT,
    CONSTRAINT fk_convite_empresa FOREIGN KEY (empresa_id)
        REFERENCES empresas (id) ON DELETE CASCADE,
    CONSTRAINT fk_convite_usuario FOREIGN KEY (convidado_por)
        REFERENCES usuarios (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Pagamentos feitos aos funcionários (salário, adiantamento, bônus...).
-- Não confundir com a tabela "pagamentos", que é a cobrança do plano.
CREATE TABLE IF NOT EXISTS pagamentos_funcionarios (
    id INT NOT NULL AUTO_INCREMENT,
    empresa_id INT NOT NULL,
    funcionario_id INT NOT NULL,
    tipo ENUM('SALARIO', 'ADIANTAMENTO', 'BONUS', 'COMISSAO', 'OUTRO') NOT NULL DEFAULT 'SALARIO',
    valor DECIMAL(10,2) NOT NULL,
    referencia CHAR(7) DEFAULT NULL, -- mês de competência, ex.: 2026-11
    data_pagamento DATE NOT NULL,
    metodo_pagamento VARCHAR(50) DEFAULT NULL,
    observacao VARCHAR(255) DEFAULT NULL,
    registrado_por INT NOT NULL,
    data_criacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_pf_empresa (empresa_id),
    KEY idx_pf_funcionario (funcionario_id),
    CONSTRAINT fk_pf_empresa FOREIGN KEY (empresa_id)
        REFERENCES empresas (id) ON DELETE CASCADE,
    -- Funcionário com pagamentos não pode ser apagado (inative-o)
    CONSTRAINT fk_pf_funcionario FOREIGN KEY (funcionario_id)
        REFERENCES funcionarios (id) ON DELETE RESTRICT,
    CONSTRAINT fk_pf_registrado_por FOREIGN KEY (registrado_por)
        REFERENCES usuarios (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Produtos, estoque e vendas
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS produtos (
    id INT NOT NULL AUTO_INCREMENT,
    empresa_id INT NOT NULL,
    nome VARCHAR(150) NOT NULL,
    -- Código de barras de fábrica (EAN-13/EAN-8/UPC) ou interno gerado
    -- pelo sistema para itens sem código (começa com 2: uso interno)
    codigo_barras VARCHAR(50) DEFAULT NULL,
    categoria VARCHAR(80) DEFAULT NULL,
    unidade ENUM('UN', 'KG', 'L', 'CX') NOT NULL DEFAULT 'UN',
    preco_venda DECIMAL(10,2) NOT NULL,
    preco_custo DECIMAL(10,2) DEFAULT NULL,
    estoque_atual DECIMAL(12,3) NOT NULL DEFAULT 0.000,
    estoque_minimo DECIMAL(12,3) NOT NULL DEFAULT 0.000,
    ativo TINYINT(1) NOT NULL DEFAULT 1,
    data_criacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao DATETIME DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_produto_empresa_codigo (empresa_id, codigo_barras),
    KEY idx_produtos_empresa_nome (empresa_id, nome),
    CONSTRAINT fk_produtos_empresa FOREIGN KEY (empresa_id)
        REFERENCES empresas (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS vendas (
    id INT NOT NULL AUTO_INCREMENT,
    empresa_id INT NOT NULL,
    usuario_id INT DEFAULT NULL, -- quem fez a venda
    subtotal DECIMAL(10,2) NOT NULL,
    desconto DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    total DECIMAL(10,2) NOT NULL,
    forma_pagamento ENUM('DINHEIRO', 'PIX', 'DEBITO', 'CREDITO') NOT NULL,
    valor_recebido DECIMAL(10,2) DEFAULT NULL,
    troco DECIMAL(10,2) DEFAULT NULL,
    status ENUM('CONCLUIDA', 'CANCELADA') NOT NULL DEFAULT 'CONCLUIDA',
    cancelada_por INT DEFAULT NULL,
    cancelada_em DATETIME DEFAULT NULL,
    motivo_cancelamento VARCHAR(255) DEFAULT NULL,
    data_criacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_vendas_empresa_data (empresa_id, data_criacao),
    CONSTRAINT fk_vendas_empresa FOREIGN KEY (empresa_id)
        REFERENCES empresas (id) ON DELETE CASCADE,
    CONSTRAINT fk_vendas_usuario FOREIGN KEY (usuario_id)
        REFERENCES usuarios (id) ON DELETE SET NULL,
    CONSTRAINT fk_vendas_cancelada_por FOREIGN KEY (cancelada_por)
        REFERENCES usuarios (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Os itens guardam nome e preço do momento da venda: se o produto mudar
-- de preço ou for desativado depois, a venda antiga continua correta.
CREATE TABLE IF NOT EXISTS itens_venda (
    id INT NOT NULL AUTO_INCREMENT,
    venda_id INT NOT NULL,
    produto_id INT DEFAULT NULL,
    nome_produto VARCHAR(150) NOT NULL,
    codigo_barras VARCHAR(50) DEFAULT NULL,
    unidade ENUM('UN', 'KG', 'L', 'CX') NOT NULL DEFAULT 'UN',
    quantidade DECIMAL(12,3) NOT NULL,
    preco_unitario DECIMAL(10,2) NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    PRIMARY KEY (id),
    KEY idx_itens_venda (venda_id),
    KEY idx_itens_produto (produto_id),
    CONSTRAINT fk_itens_venda FOREIGN KEY (venda_id)
        REFERENCES vendas (id) ON DELETE CASCADE,
    CONSTRAINT fk_itens_produto FOREIGN KEY (produto_id)
        REFERENCES produtos (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Histórico de tudo que mexe no estoque (entrada, saída, ajuste, venda)
CREATE TABLE IF NOT EXISTS movimentacoes_estoque (
    id INT NOT NULL AUTO_INCREMENT,
    empresa_id INT NOT NULL,
    produto_id INT NOT NULL,
    tipo ENUM('ENTRADA', 'SAIDA', 'AJUSTE', 'VENDA', 'CANCELAMENTO_VENDA') NOT NULL,
    quantidade DECIMAL(12,3) NOT NULL, -- positiva soma, negativa subtrai
    estoque_anterior DECIMAL(12,3) NOT NULL,
    estoque_posterior DECIMAL(12,3) NOT NULL,
    custo_unitario DECIMAL(10,2) DEFAULT NULL,
    motivo VARCHAR(255) DEFAULT NULL,
    venda_id INT DEFAULT NULL,
    usuario_id INT DEFAULT NULL,
    data_criacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_mov_produto_data (produto_id, data_criacao),
    KEY idx_mov_empresa_data (empresa_id, data_criacao),
    CONSTRAINT fk_mov_empresa FOREIGN KEY (empresa_id)
        REFERENCES empresas (id) ON DELETE CASCADE,
    CONSTRAINT fk_mov_produto FOREIGN KEY (produto_id)
        REFERENCES produtos (id) ON DELETE CASCADE,
    CONSTRAINT fk_mov_venda FOREIGN KEY (venda_id)
        REFERENCES vendas (id) ON DELETE SET NULL,
    CONSTRAINT fk_mov_usuario FOREIGN KEY (usuario_id)
        REFERENCES usuarios (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- =====================================================================
-- ---------------------------------------------------------------------
-- Financeiro: lançamentos manuais (aluguel, energia, compras...)
-- Vendas e pagamentos de funcionários entram sozinhos no financeiro.
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS lancamentos_financeiros (
    id INT NOT NULL AUTO_INCREMENT,
    empresa_id INT NOT NULL,
    tipo ENUM('ENTRADA', 'SAIDA') NOT NULL,
    categoria VARCHAR(60) NOT NULL,
    descricao VARCHAR(150) NOT NULL,
    valor DECIMAL(12,2) NOT NULL,
    data_lancamento DATE NOT NULL,
    usuario_id INT DEFAULT NULL,
    data_criacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_lancamentos_empresa_data (empresa_id, data_lancamento),
    CONSTRAINT fk_lancamentos_empresa FOREIGN KEY (empresa_id)
        REFERENCES empresas (id) ON DELETE CASCADE,
    CONSTRAINT fk_lancamentos_usuario FOREIGN KEY (usuario_id)
        REFERENCES usuarios (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Integração de pagamentos (Asaas)
-- ---------------------------------------------------------------------

-- Cliente da empresa no gateway (o Asaas cobra um "customer")
CREATE TABLE IF NOT EXISTS gateway_clientes (
    empresa_id INT NOT NULL,
    gateway VARCHAR(30) NOT NULL DEFAULT 'asaas',
    customer_id VARCHAR(150) NOT NULL,
    data_criacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (empresa_id, gateway),
    UNIQUE KEY uk_gateway_cliente (gateway, customer_id),
    CONSTRAINT fk_gateway_clientes_empresa FOREIGN KEY (empresa_id)
        REFERENCES empresas (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Eventos de webhook já recebidos (o Asaas pode reenviar o mesmo evento)
CREATE TABLE IF NOT EXISTS webhook_eventos (
    id VARCHAR(150) NOT NULL,
    gateway VARCHAR(30) NOT NULL DEFAULT 'asaas',
    evento VARCHAR(60) NOT NULL,
    referencia VARCHAR(150) DEFAULT NULL,
    data_recebimento DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (gateway, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Dados iniciais (INSERT IGNORE: não duplica se já existirem)
-- =====================================================================

-- O código cria toda empresa nova no plano de ID 1.
INSERT IGNORE INTO planos (id, nome, slug, preco, limite_usuarios, limite_produtos, ativo) VALUES
    (1, 'Plano Free (Limitado)', 'gratuito', 0.00, 5, 50, 1),
    -- Plano pago de EXEMPLO para testar a cobrança no sandbox: ajustem nome, preço e limites
    (2, 'Plano Essencial', 'essencial', 49.90, 15, NULL, 1);

-- Bancos criados antes desta versão: plano grátis passa de 1 para 5 usuários
UPDATE planos SET limite_usuarios = 5 WHERE id = 1 AND limite_usuarios = 1;

-- Cargos padrão do sistema (empresa_id NULL = disponíveis para todas as empresas)
INSERT IGNORE INTO cargos (id, empresa_id, nome, descricao, predefinido) VALUES
    (1, NULL, 'Gerente', 'Gerencia as operações da empresa.', 1),
    (2, NULL, 'Vendedor', 'Realiza vendas e operações no PDV.', 1),
    (3, NULL, 'Estoquista', 'Gerencia entradas, saídas e movimentações do estoque.', 1);

INSERT IGNORE INTO permissoes (id, chave, nome, descricao, modulo) VALUES
    (1,  'produtos.visualizar',     'Visualizar produtos',     'Consultar produtos cadastrados.',            'Produtos'),
    (2,  'produtos.cadastrar',      'Cadastrar produtos',      'Cadastrar novos produtos.',                  'Produtos'),
    (3,  'produtos.editar',         'Editar produtos',         'Alterar informações dos produtos.',          'Produtos'),
    (4,  'produtos.excluir',        'Excluir produtos',        'Excluir produtos cadastrados.',              'Produtos'),
    (5,  'estoque.visualizar',      'Visualizar estoque',      'Consultar o estoque dos produtos.',          'Estoque'),
    (6,  'estoque.movimentar',      'Movimentar estoque',      'Registrar entradas e saídas de produtos.',   'Estoque'),
    (7,  'vendas.visualizar',       'Visualizar vendas',       'Consultar vendas realizadas.',               'Vendas'),
    (8,  'vendas.realizar',         'Realizar vendas',         'Registrar novas vendas no PDV.',             'Vendas'),
    (9,  'vendas.cancelar',         'Cancelar vendas',         'Cancelar vendas realizadas.',                'Vendas'),
    (10, 'clientes.visualizar',     'Visualizar clientes',     'Consultar clientes cadastrados.',            'Clientes'),
    (11, 'clientes.cadastrar',      'Cadastrar clientes',      'Cadastrar novos clientes.',                  'Clientes'),
    (12, 'clientes.editar',         'Editar clientes',         'Alterar informações dos clientes.',          'Clientes'),
    (13, 'funcionarios.visualizar', 'Visualizar funcionários', 'Consultar funcionários da empresa.',         'Funcionários'),
    (14, 'funcionarios.convidar',   'Convidar funcionários',   'Enviar convites para funcionários.',         'Funcionários'),
    (15, 'funcionarios.editar',     'Editar funcionários',     'Alterar informações dos funcionários.',      'Funcionários'),
    (16, 'funcionarios.remover',    'Remover funcionários',    'Remover funcionários da empresa.',           'Funcionários'),
    (17, 'relatorios.visualizar',   'Visualizar relatórios',   'Consultar relatórios da empresa.',           'Relatórios'),
    (18, 'funcionarios.pagar',      'Pagar funcionários',      'Registrar e consultar pagamentos de funcionários.', 'Funcionários'),
    (19, 'financeiro.visualizar',   'Ver financeiro',          'Consultar entradas, saídas e saldo.',        'Financeiro'),
    (20, 'dados.visualizar',        'Ver dados da empresa',    'Consultar os dados cadastrais da empresa.',  'Empresa');

-- Gerente: tudo, exceto remover e pagar funcionários
INSERT IGNORE INTO cargos_permissoes (cargo_id, permissao_id) VALUES
    (1, 1), (1, 2), (1, 3), (1, 4), (1, 5), (1, 6), (1, 7), (1, 8), (1, 9),
    (1, 10), (1, 11), (1, 12), (1, 13), (1, 14), (1, 15), (1, 17),
    (1, 19), (1, 20);

-- Vendedor
INSERT IGNORE INTO cargos_permissoes (cargo_id, permissao_id) VALUES
    (2, 1), (2, 5), (2, 7), (2, 8), (2, 10), (2, 11);

-- Estoquista
INSERT IGNORE INTO cargos_permissoes (cargo_id, permissao_id) VALUES
    (3, 1), (3, 5), (3, 6);
