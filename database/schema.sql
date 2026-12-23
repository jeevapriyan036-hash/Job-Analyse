-- JobShield: Intelligent Fake Job Recruitment Detection System Using SVM
-- MySQL 8.0+ Database Schema (InnoDB, utf8mb4)

CREATE DATABASE IF NOT EXISTS jobshield
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE jobshield;

-- Core Table 1: Users
CREATE TABLE IF NOT EXISTS users (
  id INT NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(191) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'user',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  CONSTRAINT chk_users_role CHECK (role IN ('user', 'admin'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Core Table 2: Job Predictions (serves as user analysis history)
CREATE TABLE IF NOT EXISTS job_predictions (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  job_title VARCHAR(255) NOT NULL,
  company_name VARCHAR(255) DEFAULT NULL,
  company_profile TEXT DEFAULT NULL,
  description MEDIUMTEXT NOT NULL,
  qualifications TEXT DEFAULT NULL,
  salary_range VARCHAR(120) DEFAULT NULL,
  employment_type VARCHAR(80) DEFAULT NULL,
  experience VARCHAR(100) DEFAULT NULL,
  location VARCHAR(180) DEFAULT NULL,
  application_method VARCHAR(255) DEFAULT NULL,
  classification VARCHAR(32) NOT NULL,
  prediction_class TINYINT NOT NULL,
  decision_score DOUBLE NOT NULL,
  risk_score INT NOT NULL,
  risk_category VARCHAR(16) NOT NULL,
  model_component INT NOT NULL DEFAULT 0,
  rule_component INT NOT NULL DEFAULT 0,
  has_disagreement BOOLEAN NOT NULL DEFAULT FALSE,
  disagreement_message TEXT DEFAULT NULL,
  indicators_json JSON NOT NULL,
  explanation TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_job_predictions_user_created (user_id, created_at DESC),
  KEY idx_job_predictions_classification (classification),
  KEY idx_job_predictions_risk_category (risk_category),
  CONSTRAINT fk_job_predictions_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE,
  CONSTRAINT chk_job_predictions_class CHECK (prediction_class IN (0, 1)),
  CONSTRAINT chk_job_predictions_risk_score CHECK (risk_score >= 0 AND risk_score <= 100),
  CONSTRAINT chk_job_predictions_risk_category CHECK (risk_category IN ('Low', 'Medium', 'High'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Security Table: Server-side JWT revocation list (ensures logged-out tokens stop working immediately)
CREATE TABLE IF NOT EXISTS revoked_tokens (
  id INT NOT NULL AUTO_INCREMENT,
  jti VARCHAR(64) NOT NULL,
  user_id INT NOT NULL,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_revoked_tokens_jti (jti),
  KEY idx_revoked_tokens_expires (expires_at),
  CONSTRAINT fk_revoked_tokens_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
