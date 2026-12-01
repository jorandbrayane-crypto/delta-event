-- Script SQL d'initialisation pour SGBD MySQL / MariaDB
-- Conforme au Modèle Logique de Données (MLD) et au cahier des charges L3

CREATE DATABASE IF NOT EXISTS `excursions_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `excursions_db`;

-- 1. Table Utilisateur
CREATE TABLE IF NOT EXISTS `utilisateurs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `nom` VARCHAR(100) NOT NULL,
  `prenom` VARCHAR(100) NOT NULL,
  `email` VARCHAR(150) NOT NULL UNIQUE,
  `mot_de_passe` VARCHAR(255) NOT NULL,
  `telephone` VARCHAR(20) NULL,
  `role` ENUM('utilisateur', 'organisateur', 'admin') NOT NULL DEFAULT 'utilisateur',
  `photo` VARCHAR(255) NULL,
  `statut` ENUM('actif', 'suspendu') NOT NULL DEFAULT 'actif',
  `email_verified` BOOLEAN NOT NULL DEFAULT FALSE,
  `verification_token` VARCHAR(255) NULL,
  `verification_code` VARCHAR(10) NULL,
  `verification_token_expires` DATETIME NULL,
  `reset_password_token` VARCHAR(255) NULL,
  `reset_password_expires` DATETIME NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Table Organisateur
CREATE TABLE IF NOT EXISTS `organisateurs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `utilisateur_id` INT NOT NULL UNIQUE,
  `nom_structure` VARCHAR(150) NOT NULL,
  `description` TEXT NULL,
  `note_moyenne` DECIMAL(3,2) NOT NULL DEFAULT 5.00,
  FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. Table Excursion
CREATE TABLE IF NOT EXISTS `excursions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organisateur_id` INT NOT NULL,
  `titre` VARCHAR(200) NOT NULL,
  `type` ENUM('randonnee', 'visite', 'picnic') NOT NULL,
  `description` TEXT NOT NULL,
  `lieu` VARCHAR(255) NOT NULL,
  `date_excursion` DATE NOT NULL,
  `heure_debut` TIME NOT NULL,
  `duree_minutes` INT NOT NULL,
  `difficulte` ENUM('facile', 'moyen', 'difficile') NOT NULL DEFAULT 'facile',
  `nb_places_total` INT NOT NULL,
  `nb_places_restantes` INT NOT NULL,
  `prix` DECIMAL(10,2) NOT NULL,
  `photo` VARCHAR(255) NULL,
  `statut` ENUM('actif', 'annule', 'termine') NOT NULL DEFAULT 'actif',
  `date_limite_annulation` DATETIME NULL,
  `rappel_envoye` BOOLEAN NOT NULL DEFAULT FALSE,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`organisateur_id`) REFERENCES `organisateurs`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. Table Reservation
CREATE TABLE IF NOT EXISTS `reservations` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `utilisateur_id` INT NOT NULL,
  `excursion_id` INT NOT NULL,
  `nb_places` INT NOT NULL,
  `montant_total` DECIMAL(10,2) NOT NULL,
  `statut` ENUM('confirmée', 'annulée', 'terminée') NOT NULL DEFAULT 'confirmée',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`excursion_id`) REFERENCES `excursions`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. Table Avis
CREATE TABLE IF NOT EXISTS `avis` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `utilisateur_id` INT NOT NULL,
  `organisateur_id` INT NOT NULL,
  `excursion_id` INT NOT NULL,
  `note` INT NOT NULL CHECK (`note` BETWEEN 1 AND 5),
  `commentaire` TEXT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`organisateur_id`) REFERENCES `organisateurs`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`excursion_id`) REFERENCES `excursions`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 6. Table Notification
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `utilisateur_id` INT NOT NULL,
  `message` TEXT NOT NULL,
  `type` VARCHAR(50) NOT NULL,
  `lu` BOOLEAN NOT NULL DEFAULT FALSE,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;
