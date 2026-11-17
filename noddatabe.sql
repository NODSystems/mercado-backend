CREATE DATABASE  IF NOT EXISTS `noddatabase` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;
USE `noddatabase`;
-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: localhost    Database: noddatabase
-- ------------------------------------------------------
-- Server version	8.0.46

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `assinaturas`
--

DROP TABLE IF EXISTS `assinaturas`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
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
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `assinaturas`
--

LOCK TABLES `assinaturas` WRITE;
/*!40000 ALTER TABLE `assinaturas` DISABLE KEYS */;
INSERT INTO `assinaturas` VALUES (2,2,1,NULL,'ativa',NULL,NULL,'2026-10-27 16:42:06',NULL),(4,4,1,NULL,'ativa',NULL,NULL,'2026-10-27 17:15:24',NULL);
/*!40000 ALTER TABLE `assinaturas` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `cargos`
--

DROP TABLE IF EXISTS `cargos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cargos` (
  `id` int NOT NULL AUTO_INCREMENT,
  `empresa_id` int DEFAULT NULL,
  `nome` varchar(100) NOT NULL,
  `descricao` varchar(255) DEFAULT NULL,
  `predefinido` tinyint(1) NOT NULL DEFAULT '0',
  `data_criacao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cargos_empresa` (`empresa_id`),
  CONSTRAINT `fk_cargos_empresa` FOREIGN KEY (`empresa_id`) REFERENCES `empresas` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cargos`
--

LOCK TABLES `cargos` WRITE;
/*!40000 ALTER TABLE `cargos` DISABLE KEYS */;
INSERT INTO `cargos` VALUES (1,NULL,'Gerente','Gerencia as operações da empresa.',1,'2026-11-11 17:29:31'),(2,NULL,'Vendedor','Realiza vendas e operações no PDV.',1,'2026-11-11 17:29:31'),(3,NULL,'Estoquista','Gerencia entradas, saídas e movimentações do estoque.',1,'2026-11-11 17:29:31');
/*!40000 ALTER TABLE `cargos` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `cargos_permissoes`
--

DROP TABLE IF EXISTS `cargos_permissoes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cargos_permissoes` (
  `id` int NOT NULL AUTO_INCREMENT,
  `cargo_id` int NOT NULL,
  `permissao_id` int NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_cargo_permissao` (`cargo_id`,`permissao_id`),
  KEY `idx_cp_permissao` (`permissao_id`),
  CONSTRAINT `fk_cp_cargo` FOREIGN KEY (`cargo_id`) REFERENCES `cargos` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_cp_permissao` FOREIGN KEY (`permissao_id`) REFERENCES `permissoes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=32 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cargos_permissoes`
--

LOCK TABLES `cargos_permissoes` WRITE;
/*!40000 ALTER TABLE `cargos_permissoes` DISABLE KEYS */;
INSERT INTO `cargos_permissoes` VALUES (12,1,1),(9,1,2),(10,1,3),(11,1,4),(5,1,5),(4,1,6),(16,1,7),(15,1,8),(14,1,9),(3,1,10),(1,1,11),(2,1,12),(8,1,13),(6,1,14),(7,1,15),(13,1,17),(20,2,1),(19,2,5),(22,2,7),(21,2,8),(18,2,10),(17,2,11),(25,3,1),(24,3,5),(23,3,6);
/*!40000 ALTER TABLE `cargos_permissoes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `convites_empresa`
--

DROP TABLE IF EXISTS `convites_empresa`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `convites_empresa` (
  `id` int NOT NULL AUTO_INCREMENT,
  `empresa_id` int NOT NULL,
  `nome` varchar(120) NOT NULL,
  `email` varchar(120) NOT NULL,
  `telefone` varchar(20) DEFAULT NULL,
  `cargo_id` int NOT NULL,
  `token_hash` varchar(255) NOT NULL,
  `status` enum('PENDENTE','ACEITO','EXPIRADO','CANCELADO') NOT NULL DEFAULT 'PENDENTE',
  `convidado_por` int NOT NULL,
  `expira_em` datetime NOT NULL,
  `data_criacao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `data_aceite` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_convite_token` (`token_hash`),
  KEY `idx_convite_empresa_email` (`empresa_id`,`email`),
  KEY `idx_convite_empresa_email_status` (`empresa_id`,`email`,`status`),
  KEY `fk_convite_cargo` (`cargo_id`),
  KEY `fk_convite_usuario` (`convidado_por`),
  CONSTRAINT `fk_convite_cargo` FOREIGN KEY (`cargo_id`) REFERENCES `cargos` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_convite_empresa` FOREIGN KEY (`empresa_id`) REFERENCES `empresas` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_convite_usuario` FOREIGN KEY (`convidado_por`) REFERENCES `usuarios` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `convites_empresa`
--

LOCK TABLES `convites_empresa` WRITE;
/*!40000 ALTER TABLE `convites_empresa` DISABLE KEYS */;
INSERT INTO `convites_empresa` VALUES (1,4,'lucas','lucaseduaquinosantos@gmail.com','12999999999',2,'e19997d31420d990fc544ccc2d8db2c64a9268281ac4d2177ed8153b7d8133f7','PENDENTE',8,'2026-11-17 21:15:01','2026-11-16 21:15:01',NULL);
/*!40000 ALTER TABLE `convites_empresa` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `empresas`
--

DROP TABLE IF EXISTS `empresas`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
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
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `empresas`
--

LOCK TABLES `empresas` WRITE;
/*!40000 ALTER TABLE `empresas` DISABLE KEYS */;
INSERT INTO `empresas` VALUES (2,1,'Empresa de Teste de Edicao LTDA','Teste NodSystem',NULL,'mercado','12999999999','teste.edicao@nodsystem.com','12500000','SP','Guaratingueta','Rua de Teste','100','ATIVA','2026-10-27 16:41:43','2026-11-16 21:17:59'),(4,1,'Mercado Teste LTDA','Mercado Teste','12345678000195','mercado','12999998888','mercadoteste@example.com','12500000','SP','Guaratinguetá','Rua das Flores','123','ATIVA','2026-10-27 17:15:24',NULL),(5,1,'Empresa de Teste Sem Vínculo','Loja Isolada',NULL,'mercado','11987654321','teste.isolado@exemplo.com','01310100','SP','São Paulo','Avenida Paulista','1000','ATIVA','2026-10-27 17:39:04',NULL);
/*!40000 ALTER TABLE `empresas` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `funcionarios`
--

DROP TABLE IF EXISTS `funcionarios`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `funcionarios` (
  `id` int NOT NULL AUTO_INCREMENT,
  `empresa_id` int NOT NULL,
  `usuario_id` int DEFAULT NULL,
  `nome` varchar(120) NOT NULL,
  `email` varchar(120) NOT NULL,
  `telefone` varchar(20) DEFAULT NULL,
  `cpf` varchar(14) DEFAULT NULL,
  `salario` decimal(10,2) DEFAULT NULL,
  `data_admissao` date DEFAULT NULL,
  `status` enum('CONVIDADO','ATIVO','INATIVO') NOT NULL DEFAULT 'CONVIDADO',
  `data_criacao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `data_atualizacao` datetime DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_funcionario_empresa_email` (`empresa_id`,`email`),
  KEY `idx_funcionario_usuario` (`usuario_id`),
  CONSTRAINT `fk_funcionario_empresa` FOREIGN KEY (`empresa_id`) REFERENCES `empresas` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_funcionario_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `funcionarios`
--

LOCK TABLES `funcionarios` WRITE;
/*!40000 ALTER TABLE `funcionarios` DISABLE KEYS */;
INSERT INTO `funcionarios` VALUES (1,4,NULL,'lucas','lucaseduaquinosantos@gmail.com','12999999999',NULL,NULL,NULL,'CONVIDADO','2026-11-16 21:15:01',NULL);
/*!40000 ALTER TABLE `funcionarios` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `pagamentos`
--

DROP TABLE IF EXISTS `pagamentos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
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
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pagamentos`
--

LOCK TABLES `pagamentos` WRITE;
/*!40000 ALTER TABLE `pagamentos` DISABLE KEYS */;
/*!40000 ALTER TABLE `pagamentos` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `permissoes`
--

DROP TABLE IF EXISTS `permissoes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `permissoes` (
  `id` int NOT NULL AUTO_INCREMENT,
  `chave` varchar(100) NOT NULL,
  `nome` varchar(120) NOT NULL,
  `descricao` varchar(255) DEFAULT NULL,
  `modulo` varchar(60) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_permissoes_chave` (`chave`),
  KEY `idx_permissoes_modulo` (`modulo`)
) ENGINE=InnoDB AUTO_INCREMENT=18 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `permissoes`
--

LOCK TABLES `permissoes` WRITE;
/*!40000 ALTER TABLE `permissoes` DISABLE KEYS */;
INSERT INTO `permissoes` VALUES (1,'produtos.visualizar','Visualizar produtos','Consultar produtos cadastrados.','Produtos'),(2,'produtos.cadastrar','Cadastrar produtos','Cadastrar novos produtos.','Produtos'),(3,'produtos.editar','Editar produtos','Alterar informações dos produtos.','Produtos'),(4,'produtos.excluir','Excluir produtos','Excluir produtos cadastrados.','Produtos'),(5,'estoque.visualizar','Visualizar estoque','Consultar o estoque dos produtos.','Estoque'),(6,'estoque.movimentar','Movimentar estoque','Registrar entradas e saídas de produtos.','Estoque'),(7,'vendas.visualizar','Visualizar vendas','Consultar vendas realizadas.','Vendas'),(8,'vendas.realizar','Realizar vendas','Registrar novas vendas no PDV.','Vendas'),(9,'vendas.cancelar','Cancelar vendas','Cancelar vendas realizadas.','Vendas'),(10,'clientes.visualizar','Visualizar clientes','Consultar clientes cadastrados.','Clientes'),(11,'clientes.cadastrar','Cadastrar clientes','Cadastrar novos clientes.','Clientes'),(12,'clientes.editar','Editar clientes','Alterar informações dos clientes.','Clientes'),(13,'funcionarios.visualizar','Visualizar funcionários','Consultar funcionários da empresa.','Funcionários'),(14,'funcionarios.convidar','Convidar funcionários','Enviar convites para funcionários.','Funcionários'),(15,'funcionarios.editar','Editar funcionários','Alterar informações dos funcionários.','Funcionários'),(16,'funcionarios.remover','Remover funcionários','Remover funcionários da empresa.','Funcionários'),(17,'relatorios.visualizar','Visualizar relatórios','Consultar relatórios da empresa.','Relatórios');
/*!40000 ALTER TABLE `permissoes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `planos`
--

DROP TABLE IF EXISTS `planos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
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
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `planos`
--

LOCK TABLES `planos` WRITE;
/*!40000 ALTER TABLE `planos` DISABLE KEYS */;
INSERT INTO `planos` VALUES (1,'Plano Free (Limitado)','gratuito',0.00,1,50,1,'2026-10-23 19:45:35');
/*!40000 ALTER TABLE `planos` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sessions`
--

DROP TABLE IF EXISTS `sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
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
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sessions`
--

LOCK TABLES `sessions` WRITE;
/*!40000 ALTER TABLE `sessions` DISABLE KEYS */;
INSERT INTO `sessions` VALUES ('2139a6e6-0a56-4af7-8868-50db8bde36e9',8,'2026-10-14 21:35:51','2026-10-21 21:35:51','2026-10-14 21:52:48','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36'),('22ac072e-b71e-4ea9-8374-7761d74a4fb9',8,'2026-10-27 16:49:44','2026-11-03 16:49:44',NULL,'vscode-restclient'),('23c423c8-3de0-4ea7-a200-fff2ffaeaa3c',8,'2026-10-26 17:01:03','2026-11-02 17:01:03',NULL,'vscode-restclient'),('2c8c2c02-d8cf-430c-98ba-7a19c653c6ba',8,'2026-10-14 22:02:07','2026-10-21 22:02:07','2026-10-14 22:17:56','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36'),('307042ab-b87e-4fba-8fba-579c43c28a34',8,'2026-10-30 19:35:31','2026-11-06 19:35:31','2026-10-30 19:42:20','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36'),('47ed38f2-ed1b-4f4f-808a-56015c9163e8',8,'2026-10-14 21:51:55','2026-10-21 21:51:55','2026-10-14 21:52:48','vscode-restclient'),('4f7de116-cea1-46c5-bf82-79d1dd4e7deb',8,'2026-10-26 19:43:27','2026-11-02 19:43:27',NULL,'vscode-restclient'),('588308a5-42c8-4101-89ce-8ed02e63dc5c',8,'2026-10-15 19:36:05','2026-10-22 19:36:05','2026-10-15 19:37:44','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36'),('657254e3-4bac-4cca-9842-906d55bfb3e3',8,'2026-11-16 21:14:52','2026-11-23 21:14:52',NULL,'vscode-restclient'),('68645596-5009-41be-add5-1b311a73aeba',8,'2026-10-26 17:15:37','2026-11-02 17:15:37',NULL,'vscode-restclient'),('b7088868-7921-4395-a3b7-4cbf928b73fb',8,'2026-10-30 19:57:28','2026-11-06 19:57:28',NULL,'vscode-restclient'),('c05e1cd1-31b9-4e3c-a17c-875478873c47',8,'2026-10-27 18:15:24','2026-11-03 18:15:25',NULL,'vscode-restclient'),('cded377c-7999-4d67-ab36-c0546e9a56f5',8,'2026-10-26 18:38:24','2026-11-02 18:38:24',NULL,'vscode-restclient');
/*!40000 ALTER TABLE `sessions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `usuarios`
--

DROP TABLE IF EXISTS `usuarios`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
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
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `usuarios`
--

LOCK TABLES `usuarios` WRITE;
/*!40000 ALTER TABLE `usuarios` DISABLE KEYS */;
INSERT INTO `usuarios` VALUES (8,'Luiz Fernando Nicassio de Oliveira','luizfernandonicassiodeoliveira@gmail.com','$2b$10$R/c36ZHtTnfsvs/0FrJE3.IsheYto7iRCDnGIyN8TX2pep0M5xVaS','DONO',1,1,'2026-10-14 21:33:10','2026-10-14 21:33:30'),(11,'Felipe','felipecastilho1807@gmail.com','$2b$10$BsFFW5HjbFB/3QLn9/d9NOggk7kqKyw2EfW93EnpEskCeJE.ojQb6','DONO',1,0,'2026-11-09 22:34:03',NULL),(12,'lucas','lucaseduaquinosantos@gmail.com','$2b$10$dj.vKyzvx71GfXh7Rxqgmeg1l07IPThgMTfhNF9W2soTp14yDQuXa','DONO',1,0,'2026-11-13 19:44:36',NULL),(13,'Alvaro','alvaropossato@gmail.com','$2b$10$aluKBi231HBoBmKaThQiIOTyL1oU5EzgzhV9u3TS/nhtPyQBRFP5e','DONO',1,0,'2026-11-13 20:26:03',NULL);
/*!40000 ALTER TABLE `usuarios` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `usuarios_empresas`
--

DROP TABLE IF EXISTS `usuarios_empresas`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `usuarios_empresas` (
  `id` int NOT NULL AUTO_INCREMENT,
  `usuario_id` int NOT NULL,
  `empresa_id` int NOT NULL,
  `cargo` enum('PROPRIETARIO','ADMINISTRADOR','FUNCIONARIO') NOT NULL DEFAULT 'PROPRIETARIO',
  `cargo_id` int DEFAULT NULL,
  `data_vinculo` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_usuario_empresa` (`usuario_id`,`empresa_id`),
  KEY `idx_ue_empresa` (`empresa_id`),
  KEY `fk_ue_cargo` (`cargo_id`),
  CONSTRAINT `fk_ue_cargo` FOREIGN KEY (`cargo_id`) REFERENCES `cargos` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_ue_empresa` FOREIGN KEY (`empresa_id`) REFERENCES `empresas` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ue_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `usuarios_empresas`
--

LOCK TABLES `usuarios_empresas` WRITE;
/*!40000 ALTER TABLE `usuarios_empresas` DISABLE KEYS */;
INSERT INTO `usuarios_empresas` VALUES (2,8,2,'FUNCIONARIO',3,'2026-10-27 16:42:02'),(4,8,4,'PROPRIETARIO',NULL,'2026-10-27 17:15:24');
/*!40000 ALTER TABLE `usuarios_empresas` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `verificacao_email`
--

DROP TABLE IF EXISTS `verificacao_email`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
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
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `verificacao_email`
--

LOCK TABLES `verificacao_email` WRITE;
/*!40000 ALTER TABLE `verificacao_email` DISABLE KEYS */;
INSERT INTO `verificacao_email` VALUES (11,11,'bbf526492ffb4972d36f90422f81e92efbbc2beb0abd047b2336beffee368c61','2026-11-09 23:04:04','2026-11-09 22:34:03'),(12,12,'d7d6ccc0e6619c2312621f20b9bd83c63e4e2c161165594567e09b95d86de3a0','2026-11-13 20:14:37','2026-11-13 19:44:36'),(13,13,'b46ac0a6833d5bcd1a56b09bb71f387c1cfe1403a7219a0695c40d9ab2a1f9e2','2026-11-13 20:56:04','2026-11-13 20:26:03');
/*!40000 ALTER TABLE `verificacao_email` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-11-16 22:06:25
