SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0;
SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0;
SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';

-- -----------------------------------------------------
-- Schema dbNexus
-- -----------------------------------------------------

CREATE SCHEMA IF NOT EXISTS `dbNexus`
DEFAULT CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;
USE `dbNexus` ;

-- -----------------------------------------------------
-- Table `dbNexus`.`USUARIO`
-- (etapa 14: coluna `status_conta` = a pessoa desativou a conta? Separada da suspensão do aluno)
-- (etapa 16: coluna `cpf_hmac` = "carimbo" HMAC-SHA-256 do CPF, UNIQUE: um CPF por pessoa.
--  A coluna `cpf` continua guardando o hash Argon2, que tem salt aleatório e por isso
--  não serve para comparar nem para UNIQUE.)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`USUARIO` (
  `idUSUARIO` INT NOT NULL AUTO_INCREMENT,
  `nome` VARCHAR(150) NOT NULL,
  `sobrenome` VARCHAR(200) NOT NULL,
  `cpf` VARCHAR(255) NOT NULL,
  `cpf_hmac` CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `username` VARCHAR(30) NOT NULL,
  `data_nascimento` DATE NOT NULL,
  `email` VARCHAR(250) NOT NULL,
  `senha` VARCHAR(255) NOT NULL,
  `imagem` VARCHAR(500) NULL,
  `sobre_mim` TEXT NULL,
  `formacao` TEXT NULL,
  `tipo_usuario` ENUM('ADM', 'ALUNO') NOT NULL,
  `status_conta` ENUM('ATIVA', 'DESATIVADA') NOT NULL DEFAULT 'ATIVA',
  PRIMARY KEY (`idUSUARIO`),
  UNIQUE INDEX `email_UNIQUE` (`email` ASC),
  UNIQUE INDEX `username_UNIQUE` (`username` ASC),
  UNIQUE INDEX `cpf_hmac_UNIQUE` (`cpf_hmac` ASC))
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`ALUNO`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`ALUNO` (
  `USUARIO_idUSUARIO` INT NOT NULL,
  `status` ENUM('ATIVO', 'SUSPENSO') NOT NULL,
  PRIMARY KEY (`USUARIO_idUSUARIO`),
  INDEX `fk_ALUNO_USUARIO_idx` (`USUARIO_idUSUARIO` ASC),
  CONSTRAINT `fk_ALUNO_USUARIO`
    FOREIGN KEY (`USUARIO_idUSUARIO`)
    REFERENCES `dbNexus`.`USUARIO` (`idUSUARIO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`POSTAGEM`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`POSTAGEM` (
  `idPOSTAGEM` INT NOT NULL AUTO_INCREMENT,
  `titulo` VARCHAR(200) NULL,
  `conteudo` VARCHAR(800) NULL,
  `imagem` VARCHAR(500) NULL,
  `data_criacao` DATETIME NOT NULL,
  `status` ENUM('DISPONIVEL', 'SUSPENSA') NOT NULL,
  `USUARIO_idUSUARIO` INT NOT NULL,
  PRIMARY KEY (`idPOSTAGEM`),
  INDEX `fk_POSTAGEM_USUARIO1_idx` (`USUARIO_idUSUARIO` ASC),
  CONSTRAINT `fk_POSTAGEM_USUARIO1`
    FOREIGN KEY (`USUARIO_idUSUARIO`)
    REFERENCES `dbNexus`.`USUARIO` (`idUSUARIO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`ADM`
-- (etapa 16: coluna `nivel` = PRINCIPAL ou COMUM. O administrador principal deixa de ser
--  "o de menor id". `nivel_principal` é uma coluna CALCULADA (vale 1 só para o principal e NULL
--  para os demais); o UNIQUE nela faz o banco aceitar no máximo UM principal, já que o
--  UNIQUE ignora vários NULL. Ela nunca é preenchida pelo sistema: o banco calcula sozinho.)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`ADM` (
  `USUARIO_idUSUARIO` INT NOT NULL,
  `nivel` ENUM('PRINCIPAL', 'COMUM') NOT NULL DEFAULT 'COMUM',
  `nivel_principal` TINYINT GENERATED ALWAYS AS (CASE WHEN `nivel` = 'PRINCIPAL' THEN 1 ELSE NULL END) STORED,
  PRIMARY KEY (`USUARIO_idUSUARIO`),
  UNIQUE INDEX `nivel_principal_UNIQUE` (`nivel_principal` ASC),
  CONSTRAINT `fk_ADM_USUARIO1`
    FOREIGN KEY (`USUARIO_idUSUARIO`)
    REFERENCES `dbNexus`.`USUARIO` (`idUSUARIO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`MODERA_POSTAGEM`
-- (etapa 5: coluna `acao` = o que o administrador fez nesta linha)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`MODERA_POSTAGEM` (
  `idMODERA_POSTAGEM` INT NOT NULL AUTO_INCREMENT,
  `data` DATETIME NOT NULL,
  `acao` ENUM('SUSPENDER', 'REATIVAR') NOT NULL,
  `justificativa` TEXT NOT NULL,
  `ADM_USUARIO_idUSUARIO` INT NOT NULL,
  `POSTAGEM_idPOSTAGEM` INT NOT NULL,
  INDEX `fk_MODERA_POSTAGEM_ADM1_idx` (`ADM_USUARIO_idUSUARIO` ASC),
  INDEX `fk_MODERA_POSTAGEM_POSTAGEM1_idx` (`POSTAGEM_idPOSTAGEM` ASC),
  PRIMARY KEY (`idMODERA_POSTAGEM`),
  CONSTRAINT `fk_MODERA_POSTAGEM_ADM1`
    FOREIGN KEY (`ADM_USUARIO_idUSUARIO`)
    REFERENCES `dbNexus`.`ADM` (`USUARIO_idUSUARIO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION,
  CONSTRAINT `fk_MODERA_POSTAGEM_POSTAGEM1`
    FOREIGN KEY (`POSTAGEM_idPOSTAGEM`)
    REFERENCES `dbNexus`.`POSTAGEM` (`idPOSTAGEM`)
    ON DELETE CASCADE
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`CURTIDA`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`CURTIDA` (
  `USUARIO_idUSUARIO` INT NOT NULL,
  `POSTAGEM_idPOSTAGEM` INT NOT NULL,
  `data` DATETIME NOT NULL,
  PRIMARY KEY (`USUARIO_idUSUARIO`, `POSTAGEM_idPOSTAGEM`),
  INDEX `fk_USUARIO_has_POSTAGEM_POSTAGEM1_idx` (`POSTAGEM_idPOSTAGEM` ASC),
  INDEX `fk_USUARIO_has_POSTAGEM_USUARIO1_idx` (`USUARIO_idUSUARIO` ASC),
  CONSTRAINT `fk_USUARIO_has_POSTAGEM_USUARIO1`
    FOREIGN KEY (`USUARIO_idUSUARIO`)
    REFERENCES `dbNexus`.`USUARIO` (`idUSUARIO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION,
  CONSTRAINT `fk_USUARIO_has_POSTAGEM_POSTAGEM1`
    FOREIGN KEY (`POSTAGEM_idPOSTAGEM`)
    REFERENCES `dbNexus`.`POSTAGEM` (`idPOSTAGEM`)
    ON DELETE CASCADE
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`COMENTARIO`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`COMENTARIO` (
  `idCOMENTARIO` INT NOT NULL AUTO_INCREMENT,
  `comentario` VARCHAR(300) NOT NULL,
  `data` DATETIME NOT NULL,
  `USUARIO_idUSUARIO` INT NOT NULL,
  `POSTAGEM_idPOSTAGEM` INT NOT NULL,
  INDEX `fk_COMENTA_POSTAGEM1_idx` (`POSTAGEM_idPOSTAGEM` ASC),
  PRIMARY KEY (`idCOMENTARIO`),
  CONSTRAINT `fk_COMENTA_USUARIO1`
    FOREIGN KEY (`USUARIO_idUSUARIO`)
    REFERENCES `dbNexus`.`USUARIO` (`idUSUARIO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION,
  CONSTRAINT `fk_COMENTA_POSTAGEM1`
    FOREIGN KEY (`POSTAGEM_idPOSTAGEM`)
    REFERENCES `dbNexus`.`POSTAGEM` (`idPOSTAGEM`)
    ON DELETE CASCADE
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`MODERAR_USUARIO`
-- (etapa 5: coluna `acao` = o que o administrador fez nesta linha)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`MODERAR_USUARIO` (
  `idMODERAR_USUARIO` INT NOT NULL AUTO_INCREMENT,
  `justificativa` TEXT NOT NULL,
  `data` DATETIME NOT NULL,
  `acao` ENUM('SUSPENDER', 'REATIVAR') NOT NULL,
  `ADM_USUARIO_idUSUARIO` INT NOT NULL,
  `ALUNO_USUARIO_idUSUARIO` INT NOT NULL,
  PRIMARY KEY (`idMODERAR_USUARIO`),
  INDEX `fk_MODERAR_USUARIO_ALUNO1_idx` (`ALUNO_USUARIO_idUSUARIO` ASC),
  CONSTRAINT `fk_MODERAR_USUARIO_ADM1`
    FOREIGN KEY (`ADM_USUARIO_idUSUARIO`)
    REFERENCES `dbNexus`.`ADM` (`USUARIO_idUSUARIO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION,
  CONSTRAINT `fk_MODERAR_USUARIO_ALUNO1`
    FOREIGN KEY (`ALUNO_USUARIO_idUSUARIO`)
    REFERENCES `dbNexus`.`ALUNO` (`USUARIO_idUSUARIO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`REGRA_COMUNIDADE`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`REGRA_COMUNIDADE` (
  `idREGRA_COMUNIDADE` INT NOT NULL AUTO_INCREMENT,
  `texto_regra` TEXT NOT NULL,
  `data` DATETIME NOT NULL,
  `ADM_USUARIO_idUSUARIO` INT NOT NULL,
  PRIMARY KEY (`idREGRA_COMUNIDADE`),
  INDEX `fk_REGRA_COMUNIDADE_ADM1_idx` (`ADM_USUARIO_idUSUARIO` ASC),
  CONSTRAINT `fk_REGRA_COMUNIDADE_ADM1`
    FOREIGN KEY (`ADM_USUARIO_idUSUARIO`)
    REFERENCES `dbNexus`.`ADM` (`USUARIO_idUSUARIO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`ACEITA_REGRA`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`ACEITA_REGRA` (
  `REGRA_COMUNIDADE_idREGRA_COMUNIDADE` INT NOT NULL,
  `ALUNO_USUARIO_idUSUARIO` INT NOT NULL,
  `data` DATETIME NOT NULL,
  PRIMARY KEY (`REGRA_COMUNIDADE_idREGRA_COMUNIDADE`, `ALUNO_USUARIO_idUSUARIO`),
  INDEX `fk_ACEITA_REGRA_REGRA_COMUNIDADE1_idx` (`REGRA_COMUNIDADE_idREGRA_COMUNIDADE` ASC),
  CONSTRAINT `fk_ACEITA_REGRA_ALUNO1`
    FOREIGN KEY (`ALUNO_USUARIO_idUSUARIO`)
    REFERENCES `dbNexus`.`ALUNO` (`USUARIO_idUSUARIO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION,
  CONSTRAINT `fk_ACEITA_REGRA_REGRA_COMUNIDADE1`
    FOREIGN KEY (`REGRA_COMUNIDADE_idREGRA_COMUNIDADE`)
    REFERENCES `dbNexus`.`REGRA_COMUNIDADE` (`idREGRA_COMUNIDADE`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`AVISO`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`AVISO` (
  `idAVISO` INT NOT NULL AUTO_INCREMENT,
  `titulo` VARCHAR(250) NULL,
  `conteudo` TEXT NULL,
  `imagem` VARCHAR(500) NULL,
  `data_criacao` DATETIME NOT NULL,
  `status` ENUM('DISPONIVEL', 'SUSPENSA') NOT NULL,
  `ADM_USUARIO_idUSUARIO` INT NOT NULL,
  PRIMARY KEY (`idAVISO`),
  INDEX `fk_AVISO_ADM1_idx` (`ADM_USUARIO_idUSUARIO` ASC),
  CONSTRAINT `fk_AVISO_ADM1`
    FOREIGN KEY (`ADM_USUARIO_idUSUARIO`)
    REFERENCES `dbNexus`.`ADM` (`USUARIO_idUSUARIO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`USUARIO_SEGUINDO`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`USUARIO_SEGUINDO` (
  `USUARIO_id_seguidor` INT NOT NULL,
  `USUARIO_id_seguido` INT NOT NULL,
  `data` DATETIME NOT NULL,
  PRIMARY KEY (`USUARIO_id_seguidor`, `USUARIO_id_seguido`),
  INDEX `fk_USUARIO_SEGUINDO_USUARIO2_idx` (`USUARIO_id_seguido` ASC),
  CONSTRAINT `fk_USUARIO_SEGUINDO_USUARIO1`
    FOREIGN KEY (`USUARIO_id_seguidor`)
    REFERENCES `dbNexus`.`USUARIO` (`idUSUARIO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION,
  CONSTRAINT `fk_USUARIO_SEGUINDO_USUARIO2`
    FOREIGN KEY (`USUARIO_id_seguido`)
    REFERENCES `dbNexus`.`USUARIO` (`idUSUARIO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`CONTATO`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`CONTATO` (
  `idCONTATO` INT NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(250) NULL,
  `telefone` VARCHAR(20) NULL,
  `USUARIO_idUSUARIO` INT NOT NULL,
  PRIMARY KEY (`idCONTATO`),
  INDEX `fk_CONTATO_USUARIO1_idx` (`USUARIO_idUSUARIO` ASC),
  UNIQUE INDEX `USUARIO_idUSUARIO_UNIQUE` (`USUARIO_idUSUARIO` ASC),
  CONSTRAINT `fk_CONTATO_USUARIO1`
    FOREIGN KEY (`USUARIO_idUSUARIO`)
    REFERENCES `dbNexus`.`USUARIO` (`idUSUARIO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`LINK`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`LINK` (
  `idLINK` INT NOT NULL AUTO_INCREMENT,
  `titulo_url` VARCHAR(100) NOT NULL,
  `url` VARCHAR(2048) NOT NULL,
  `CONTATO_idCONTATO` INT NOT NULL,
  PRIMARY KEY (`idLINK`),
  INDEX `fk_LINK_CONTATO1_idx` (`CONTATO_idCONTATO` ASC),
  CONSTRAINT `fk_LINK_CONTATO1`
    FOREIGN KEY (`CONTATO_idCONTATO`)
    REFERENCES `dbNexus`.`CONTATO` (`idCONTATO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`USUARIO_NOTIFICACAO`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`USUARIO_NOTIFICACAO` (
  `USUARIO_SEGUINDO_USUARIO_id_seguidor` INT NOT NULL,
  `USUARIO_SEGUINDO_USUARIO_id_seguido` INT NOT NULL,
  `notificacao` ENUM('LIGADO', 'DESATIVADO') NOT NULL,
  PRIMARY KEY (`USUARIO_SEGUINDO_USUARIO_id_seguidor`, `USUARIO_SEGUINDO_USUARIO_id_seguido`),
  CONSTRAINT `fk_USUARIO_NOTIFICACAO_USUARIO_SEGUINDO1`
    FOREIGN KEY (`USUARIO_SEGUINDO_USUARIO_id_seguidor` , `USUARIO_SEGUINDO_USUARIO_id_seguido`)
    REFERENCES `dbNexus`.`USUARIO_SEGUINDO` (`USUARIO_id_seguidor` , `USUARIO_id_seguido`)
    ON DELETE CASCADE
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`SALVA_POSTAGEM`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`SALVA_POSTAGEM` (
  `USUARIO_idUSUARIO` INT NOT NULL,
  `POSTAGEM_idPOSTAGEM` INT NOT NULL,
  PRIMARY KEY (`USUARIO_idUSUARIO`, `POSTAGEM_idPOSTAGEM`),
  INDEX `fk_SALVA_POSTAGEM_POSTAGEM1_idx` (`POSTAGEM_idPOSTAGEM` ASC),
  CONSTRAINT `fk_SALVA_POSTAGEM_USUARIO1`
    FOREIGN KEY (`USUARIO_idUSUARIO`)
    REFERENCES `dbNexus`.`USUARIO` (`idUSUARIO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION,
  CONSTRAINT `fk_SALVA_POSTAGEM_POSTAGEM1`
    FOREIGN KEY (`POSTAGEM_idPOSTAGEM`)
    REFERENCES `dbNexus`.`POSTAGEM` (`idPOSTAGEM`)
    ON DELETE CASCADE
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`NOTIFICACAO`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`NOTIFICACAO` (
  `idNOTIFICACAO` INT NOT NULL AUTO_INCREMENT,
  `tipo` ENUM('CURTIDA_POST', 'COMENTARIO_POST', 'NOVO_SEGUIDOR', 'AVISO_POST', 'POST_USUARIO_SEGUIDO') NOT NULL,
  `data` DATETIME NOT NULL,
  `mensagem` VARCHAR(250) NOT NULL,
  `USUARIO_idUSUARIO_NOTIFICADO` INT NOT NULL,
  `USUARIO_idUSUARIO_ATOR` INT NULL,
  PRIMARY KEY (`idNOTIFICACAO`),
  INDEX `fk_NOTIFICACAO_USUARIO1_idx` (`USUARIO_idUSUARIO_NOTIFICADO` ASC),
  INDEX `fk_NOTIFICACAO_USUARIO2_idx` (`USUARIO_idUSUARIO_ATOR` ASC),
  CONSTRAINT `fk_NOTIFICACAO_USUARIO1`
    FOREIGN KEY (`USUARIO_idUSUARIO_NOTIFICADO`)
    REFERENCES `dbNexus`.`USUARIO` (`idUSUARIO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION,
  CONSTRAINT `fk_NOTIFICACAO_USUARIO2`
    FOREIGN KEY (`USUARIO_idUSUARIO_ATOR`)
    REFERENCES `dbNexus`.`USUARIO` (`idUSUARIO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`NOTIFICACAO_CURTIDA`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`NOTIFICACAO_CURTIDA` (
  `NOTIFICACAO_idNOTIFICACAO` INT NOT NULL,
  `CURTIDA_USUARIO_idUSUARIO` INT NOT NULL,
  `CURTIDA_POSTAGEM_idPOSTAGEM` INT NOT NULL,
  INDEX `fk_NOTIFICACAO_CURTIDA_NOTIFICACAO1_idx` (`NOTIFICACAO_idNOTIFICACAO` ASC),
  INDEX `fk_NOTIFICACAO_CURTIDA_CURTIDA1_idx` (`CURTIDA_POSTAGEM_idPOSTAGEM` ASC, `CURTIDA_USUARIO_idUSUARIO` ASC),
  PRIMARY KEY (`NOTIFICACAO_idNOTIFICACAO`),
  CONSTRAINT `fk_NOTIFICACAO_CURTIDA_NOTIFICACAO1`
    FOREIGN KEY (`NOTIFICACAO_idNOTIFICACAO`)
    REFERENCES `dbNexus`.`NOTIFICACAO` (`idNOTIFICACAO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION,
  CONSTRAINT `fk_NOTIFICACAO_CURTIDA_CURTIDA1`
    FOREIGN KEY (`CURTIDA_POSTAGEM_idPOSTAGEM` , `CURTIDA_USUARIO_idUSUARIO`)
    REFERENCES `dbNexus`.`CURTIDA` (`POSTAGEM_idPOSTAGEM` , `USUARIO_idUSUARIO`)
    ON DELETE CASCADE
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`NOTIFICACAO_COMENTARIO`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`NOTIFICACAO_COMENTARIO` (
  `NOTIFICACAO_idNOTIFICACAO` INT NOT NULL,
  `COMENTARIO_idCOMENTARIO` INT NOT NULL,
  PRIMARY KEY (`NOTIFICACAO_idNOTIFICACAO`),
  INDEX `fk_NOTIFICACAO_COMENTARIO_COMENTARIO1_idx` (`COMENTARIO_idCOMENTARIO` ASC),
  CONSTRAINT `fk_NOTIFICACAO_COMENTARIO_NOTIFICACAO1`
    FOREIGN KEY (`NOTIFICACAO_idNOTIFICACAO`)
    REFERENCES `dbNexus`.`NOTIFICACAO` (`idNOTIFICACAO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION,
  CONSTRAINT `fk_NOTIFICACAO_COMENTARIO_COMENTARIO1`
    FOREIGN KEY (`COMENTARIO_idCOMENTARIO`)
    REFERENCES `dbNexus`.`COMENTARIO` (`idCOMENTARIO`)
    ON DELETE CASCADE
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`NOTIFICACAO_POSTAGEM`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`NOTIFICACAO_POSTAGEM` (
  `NOTIFICACAO_idNOTIFICACAO` INT NOT NULL,
  `POSTAGEM_idPOSTAGEM` INT NOT NULL,
  PRIMARY KEY (`NOTIFICACAO_idNOTIFICACAO`),
  INDEX `fk_NOTIFICACAO_POSTAGEM_POSTAGEM1_idx` (`POSTAGEM_idPOSTAGEM` ASC),
  CONSTRAINT `fk_NOTIFICACAO_POSTAGEM_NOTIFICACAO1`
    FOREIGN KEY (`NOTIFICACAO_idNOTIFICACAO`)
    REFERENCES `dbNexus`.`NOTIFICACAO` (`idNOTIFICACAO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION,
  CONSTRAINT `fk_NOTIFICACAO_POSTAGEM_POSTAGEM1`
    FOREIGN KEY (`POSTAGEM_idPOSTAGEM`)
    REFERENCES `dbNexus`.`POSTAGEM` (`idPOSTAGEM`)
    ON DELETE CASCADE
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`NOTIFICACAO_SEGUIDOR`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`NOTIFICACAO_SEGUIDOR` (
  `NOTIFICACAO_idNOTIFICACAO` INT NOT NULL,
  `USUARIO_SEGUINDO_USUARIO_id_seguidor` INT NOT NULL,
  `USUARIO_SEGUINDO_USUARIO_id_seguido` INT NOT NULL,
  PRIMARY KEY (`NOTIFICACAO_idNOTIFICACAO`),
  INDEX `fk_NOTIFICACAO_SEGUIDOR_USUARIO_SEGUINDO1_idx` (`USUARIO_SEGUINDO_USUARIO_id_seguidor` ASC, `USUARIO_SEGUINDO_USUARIO_id_seguido` ASC),
  CONSTRAINT `fk_NOTIFICACAO_SEGUIDOR_NOTIFICACAO1`
    FOREIGN KEY (`NOTIFICACAO_idNOTIFICACAO`)
    REFERENCES `dbNexus`.`NOTIFICACAO` (`idNOTIFICACAO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION,
  CONSTRAINT `fk_NOTIFICACAO_SEGUIDOR_USUARIO_SEGUINDO1`
    FOREIGN KEY (`USUARIO_SEGUINDO_USUARIO_id_seguidor` , `USUARIO_SEGUINDO_USUARIO_id_seguido`)
    REFERENCES `dbNexus`.`USUARIO_SEGUINDO` (`USUARIO_id_seguidor` , `USUARIO_id_seguido`)
    ON DELETE CASCADE
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `dbNexus`.`NOTIFICACAO_AVISO`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dbNexus`.`NOTIFICACAO_AVISO` (
  `NOTIFICACAO_idNOTIFICACAO` INT NOT NULL,
  `AVISO_idAVISO` INT NOT NULL,
  PRIMARY KEY (`NOTIFICACAO_idNOTIFICACAO`),
  INDEX `fk_NOTIFICACAO_AVISO_AVISO1_idx` (`AVISO_idAVISO` ASC),
  CONSTRAINT `fk_NOTIFICACAO_AVISO_NOTIFICACAO1`
    FOREIGN KEY (`NOTIFICACAO_idNOTIFICACAO`)
    REFERENCES `dbNexus`.`NOTIFICACAO` (`idNOTIFICACAO`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION,
  CONSTRAINT `fk_NOTIFICACAO_AVISO_AVISO1`
    FOREIGN KEY (`AVISO_idAVISO`)
    REFERENCES `dbNexus`.`AVISO` (`idAVISO`)
    ON DELETE CASCADE
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

SET SQL_MODE=@OLD_SQL_MODE;
SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS;
SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS;
