use noddatabase;
show create table assinaturas; 

CREATE TABLE `usuarios` (
   `id` int NOT NULL AUTO_INCREMENT,
   `nome` varchar(120) NOT NULL,
   `email` varchar(120) NOT NULL,
   `senha` varchar(255) NOT NULL,
   `tipo` enum('ADMIN','DONO') NOT NULL DEFAULT 'DONO',
   `status` tinyint(1) NOT NULL DEFAULT '1',
   `email_verificado` tinyint(1) NOT NULL DEFAULT '0',
   `data_criacao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
   `data_atualizacao` datetime DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
   PRIMARY KEY (`id`),
   UNIQUE KEY `uk_usuarios_email` (`email`)
 ) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
 
 
 CREATE TABLE `sessions` (
   `id` varchar(36) NOT NULL,
   `user_id` int NOT NULL,
   `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
   `expires_at` datetime NOT NULL,
   `revoked_at` datetime DEFAULT NULL,
   `user_agent` text,
   PRIMARY KEY (`id`),
   KEY `idx_sessions_user_id` (`user_id`),
   CONSTRAINT `fk_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
 
 
 CREATE TABLE `verificacao_email` (
   `id` int NOT NULL AUTO_INCREMENT,
   `usuario_id` int NOT NULL,
   `token_hash` char(64) NOT NULL,
   `expira_em` datetime NOT NULL,
   `criado_em` datetime DEFAULT CURRENT_TIMESTAMP,
   PRIMARY KEY (`id`),
   UNIQUE KEY `token_hash` (`token_hash`),
   KEY `usuario_id` (`usuario_id`),
   CONSTRAINT `verificacao_email_ibfk_1` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
 ) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
 
CREATE TABLE `empresas` (
   `id` int NOT NULL AUTO_INCREMENT,
   `plano_id` int NOT NULL DEFAULT '1',
   `razao_social` varchar(150) NOT NULL,
   `nome_fantasia` varchar(150) DEFAULT NULL,
   `cnpj` varchar(20) DEFAULT NULL,
   `tipo_negocio` varchar(100) NOT NULL,
   `telefone` varchar(20) NOT NULL,
   `email_comercial` varchar(120) NOT NULL,
   `cep` varchar(10) NOT NULL,
   `estado` char(2) NOT NULL,
   `cidade` varchar(100) NOT NULL,
   `rua` varchar(150) NOT NULL,
   `numero` varchar(20) NOT NULL,
   `status` enum('ATIVA','SUSPENSA') NOT NULL DEFAULT 'ATIVA',
   `data_criacao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
   `data_atualizacao` datetime DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
   PRIMARY KEY (`id`),
   KEY `idx_empresas_plano_id` (`plano_id`),
   CONSTRAINT `fk_empresas_planos` FOREIGN KEY (`plano_id`) REFERENCES `planos` (`id`)
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
 
 CREATE TABLE `planos` (
   `id` int NOT NULL AUTO_INCREMENT,
   `nome` varchar(80) NOT NULL,
   `slug` varchar(50) NOT NULL,
   `preco` decimal(10,2) NOT NULL DEFAULT '0.00',
   `limite_usuarios` int NOT NULL DEFAULT '1',
   `limite_produtos` int DEFAULT NULL,
   `ativo` tinyint(1) NOT NULL DEFAULT '1',
   `data_criacao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
   PRIMARY KEY (`id`),
   UNIQUE KEY `uk_planos_slug` (`slug`)
 ) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
 
 
 CREATE TABLE `assinaturas` (
   `id` int NOT NULL AUTO_INCREMENT,
   `empresa_id` int NOT NULL,
   `plano_id` int NOT NULL,
   `gateway_subscription_id` varchar(150) DEFAULT NULL,
   `status` enum('pendente','ativa','atrasada','cancelada') NOT NULL DEFAULT 'pendente',
   `periodo_inicio` datetime DEFAULT NULL,
   `periodo_fim` datetime DEFAULT NULL,
   `data_criacao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
   `data_atualizacao` datetime DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
   PRIMARY KEY (`id`),
   KEY `idx_assinaturas_empresa` (`empresa_id`),
   KEY `idx_assinaturas_plano` (`plano_id`),
   CONSTRAINT `fk_assinaturas_empresa` FOREIGN KEY (`empresa_id`) REFERENCES `empresas` (`id`) ON DELETE CASCADE,
   CONSTRAINT `fk_assinaturas_plano` FOREIGN KEY (`plano_id`) REFERENCES `planos` (`id`)
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
 
 
 CREATE TABLE `pagamentos` (
   `id` int NOT NULL AUTO_INCREMENT,
   `empresa_id` int NOT NULL,
   `assinatura_id` int DEFAULT NULL,
   `gateway_payment_id` varchar(150) DEFAULT NULL,
   `valor` decimal(10,2) NOT NULL,
   `status` enum('pago','pendente','recusado','reembolsado') NOT NULL DEFAULT 'pendente',
   `metodo_pagamento` varchar(50) DEFAULT NULL,
   `data_pagamento` datetime DEFAULT NULL,
   `data_criacao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
   PRIMARY KEY (`id`),
   KEY `idx_pagamentos_empresa` (`empresa_id`),
   KEY `idx_pagamentos_assinatura` (`assinatura_id`),
   CONSTRAINT `fk_pagamentos_assinatura` FOREIGN KEY (`assinatura_id`) REFERENCES `assinaturas` (`id`) ON DELETE SET NULL,
   CONSTRAINT `fk_pagamentos_empresa` FOREIGN KEY (`empresa_id`) REFERENCES `empresas` (`id`) ON DELETE CASCADE
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
 
 
 
 CREATE TABLE `usuarios_empresas` (
   `id` int NOT NULL AUTO_INCREMENT,
   `usuario_id` int NOT NULL,
   `empresa_id` int NOT NULL,
   `cargo` enum('PROPRIETARIO','ADMINISTRADOR','FUNCIONARIO') NOT NULL DEFAULT 'PROPRIETARIO',
   `data_vinculo` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
   PRIMARY KEY (`id`),
   UNIQUE KEY `uk_usuario_empresa` (`usuario_id`,`empresa_id`),
   KEY `idx_ue_empresa` (`empresa_id`),
   CONSTRAINT `fk_ue_empresa` FOREIGN KEY (`empresa_id`) REFERENCES `empresas` (`id`) ON DELETE CASCADE,
   CONSTRAINT `fk_ue_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;