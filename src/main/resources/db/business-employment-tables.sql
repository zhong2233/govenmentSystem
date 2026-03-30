-- 营商环境 + 就业和人才建表脚本（与 `docs/database-schema.md` 第 8 节、`docs/sql/business_and_employment_talent.sql` 一致）
-- =============================================================================
-- 营商与工商 + 就业和人才（与 database-schema.md 第 8 节对齐）
-- 前置：已存在库表 `users`（主键 id BIGINT AUTO_INCREMENT）
-- MySQL 8.0+ / InnoDB / utf8mb4
-- =============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------------
-- 8.2 企业主体
-- ---------------------------------------------------------------------------
DROP TABLE IF EXISTS `enterprise_operation_logs`;
DROP TABLE IF EXISTS `job_applications`;
DROP TABLE IF EXISTS `job_postings`;
DROP TABLE IF EXISTS `enterprise_user_bindings`;
DROP TABLE IF EXISTS `talent_profiles`;
DROP TABLE IF EXISTS `talent_level_certifications`;
DROP TABLE IF EXISTS `enterprises`;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE `enterprises` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `application_no` VARCHAR(40) DEFAULT NULL COMMENT '受理号/申请编号',
  `unified_social_credit_code` VARCHAR(32) DEFAULT NULL COMMENT '统一社会信用代码',
  `enterprise_name` VARCHAR(200) NOT NULL,
  `enterprise_type` VARCHAR(40) NOT NULL COMMENT '如 LLC',
  `registered_capital_wan` DECIMAL(18, 2) DEFAULT NULL COMMENT '注册资本（万元）',
  `business_scope` VARCHAR(2000) DEFAULT NULL,
  `registered_address` VARCHAR(500) NOT NULL,
  `legal_representative_name` VARCHAR(50) NOT NULL,
  `legal_representative_id_number` VARCHAR(18) NOT NULL,
  `contact_phone` VARCHAR(20) NOT NULL,
  `contact_email` VARCHAR(120) DEFAULT NULL,
  `status` VARCHAR(30) NOT NULL COMMENT 'SUBMITTED/APPROVED/REJECTED/CANCELLED',
  `submitted_at` DATETIME DEFAULT NULL,
  `approved_at` DATETIME DEFAULT NULL,
  `cancelled_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_enterprises_application_no` (`application_no`),
  UNIQUE KEY `uk_enterprises_uscc` (`unified_social_credit_code`),
  KEY `idx_enterprises_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='企业设立登记/主体';

-- ---------------------------------------------------------------------------
-- 8.3 企业 ↔ 用户绑定（我的企业）
-- ---------------------------------------------------------------------------
CREATE TABLE `enterprise_user_bindings` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `enterprise_id` BIGINT NOT NULL,
  `user_id` BIGINT NOT NULL,
  `role` VARCHAR(20) NOT NULL COMMENT 'OWNER/ADMIN',
  `bound_at` DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_binding_enterprise_user` (`enterprise_id`, `user_id`),
  KEY `idx_binding_user_id` (`user_id`),
  CONSTRAINT `fk_binding_enterprise` FOREIGN KEY (`enterprise_id`) REFERENCES `enterprises` (`id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_binding_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='企业账号绑定';

-- ---------------------------------------------------------------------------
-- 8.4 招聘岗位
-- ---------------------------------------------------------------------------
CREATE TABLE `job_postings` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `enterprise_id` BIGINT NOT NULL,
  `title` VARCHAR(120) NOT NULL,
  `salary_range` VARCHAR(80) NOT NULL COMMENT '展示文案，如 15K–22K·月',
  `headcount` INT NOT NULL,
  `city` VARCHAR(80) NOT NULL,
  `description` VARCHAR(4000) NOT NULL,
  `requirements_text` VARCHAR(4000) NOT NULL,
  `published_at` DATETIME NOT NULL,
  `updated_at` DATETIME DEFAULT NULL,
  `status` VARCHAR(20) NOT NULL COMMENT 'PUBLISHED/CLOSED',
  `salary_min_k` SMALLINT DEFAULT NULL COMMENT '可选：月薪下限（千元），招聘市场筛选',
  `salary_max_k` SMALLINT DEFAULT NULL COMMENT '可选：月薪上限（千元）',
  PRIMARY KEY (`id`),
  KEY `idx_job_postings_enterprise` (`enterprise_id`),
  KEY `idx_job_postings_status` (`enterprise_id`, `status`),
  CONSTRAINT `fk_job_postings_enterprise` FOREIGN KEY (`enterprise_id`) REFERENCES `enterprises` (`id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='招聘岗位';

-- ---------------------------------------------------------------------------
-- 8.7 人才等级认证（须先于 job_applications 建表，若使用 talent_certification_id 外键）
-- ---------------------------------------------------------------------------
CREATE TABLE `talent_level_certifications` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NOT NULL COMMENT '一人一证',
  `certificate_no` VARCHAR(48) NOT NULL,
  `highest_education` VARCHAR(40) NOT NULL COMMENT 'HIGH_SCHOOL_AND_BELOW/ASSOCIATE/BACHELOR/MASTER/DOCTOR',
  `xuexin_verify_file_url` VARCHAR(500) NOT NULL COMMENT '仿真：PDF 存储路径',
  `face_verify_passed_at` DATETIME DEFAULT NULL,
  `status` VARCHAR(20) NOT NULL COMMENT 'CERTIFIED',
  `certified_at` DATETIME NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_talent_cert_user` (`user_id`),
  UNIQUE KEY `uk_talent_cert_no` (`certificate_no`),
  CONSTRAINT `fk_talent_cert_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='人才等级认证';

-- ---------------------------------------------------------------------------
-- 8.5 人才档案（个人中心维护学历摘要等）
-- ---------------------------------------------------------------------------
CREATE TABLE `talent_profiles` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NOT NULL,
  `display_name` VARCHAR(50) DEFAULT NULL,
  `phone` VARCHAR(20) DEFAULT NULL,
  `education_summary` VARCHAR(200) DEFAULT NULL,
  `resume_summary` VARCHAR(2000) DEFAULT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_talent_profile_user` (`user_id`),
  CONSTRAINT `fk_talent_profile_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='人才档案';

-- ---------------------------------------------------------------------------
-- 8.6 岗位申请（营商端 + 招聘市场统一表）
-- ---------------------------------------------------------------------------
CREATE TABLE `job_applications` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `application_no` VARCHAR(48) DEFAULT NULL COMMENT '招聘市场展示号 JM-…，企业演示数据可空',
  `channel` VARCHAR(24) NOT NULL DEFAULT 'JOB_MARKET' COMMENT 'JOB_MARKET 等',
  `job_posting_id` BIGINT NOT NULL,
  `enterprise_id` BIGINT NOT NULL,
  `applicant_user_id` BIGINT NOT NULL,
  `talent_profile_id` BIGINT DEFAULT NULL,
  `talent_certification_id` BIGINT DEFAULT NULL,
  `enterprise_process_status` VARCHAR(24) NOT NULL DEFAULT 'PENDING' COMMENT 'PENDING/APPROVED/REJECTED',
  `seeker_progress_status` VARCHAR(32) NOT NULL DEFAULT 'SUBMITTED' COMMENT 'SUBMITTED/UNDER_REVIEW/…',
  `interview_at` DATETIME DEFAULT NULL,
  `applied_at` DATETIME NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_job_app_posting_applicant` (`job_posting_id`, `applicant_user_id`),
  UNIQUE KEY `uk_job_app_application_no` (`application_no`),
  KEY `idx_job_app_enterprise_job` (`enterprise_id`, `job_posting_id`),
  KEY `idx_job_app_applicant` (`applicant_user_id`),
  KEY `idx_job_app_channel` (`applicant_user_id`, `channel`),
  CONSTRAINT `fk_job_app_posting` FOREIGN KEY (`job_posting_id`) REFERENCES `job_postings` (`id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_job_app_enterprise` FOREIGN KEY (`enterprise_id`) REFERENCES `enterprises` (`id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_job_app_applicant` FOREIGN KEY (`applicant_user_id`) REFERENCES `users` (`id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_job_app_talent_profile` FOREIGN KEY (`talent_profile_id`) REFERENCES `talent_profiles` (`id`)
    ON DELETE SET NULL ON UPDATE RESTRICT,
  CONSTRAINT `fk_job_app_talent_cert` FOREIGN KEY (`talent_certification_id`) REFERENCES `talent_level_certifications` (`id`)
    ON DELETE SET NULL ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='岗位申请（企业处理+求职进度）';

-- ---------------------------------------------------------------------------
-- 8.8 企业操作留痕（可选）
-- ---------------------------------------------------------------------------
CREATE TABLE `enterprise_operation_logs` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `enterprise_id` BIGINT NOT NULL,
  `operator_user_id` BIGINT NOT NULL,
  `operation_type` VARCHAR(40) NOT NULL COMMENT '如 CANCEL_REQUEST',
  `face_image_url` VARCHAR(500) DEFAULT NULL,
  `verify_result` VARCHAR(20) DEFAULT NULL COMMENT 'PASS/FAIL',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_eol_enterprise` (`enterprise_id`),
  CONSTRAINT `fk_eol_enterprise` FOREIGN KEY (`enterprise_id`) REFERENCES `enterprises` (`id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_eol_operator` FOREIGN KEY (`operator_user_id`) REFERENCES `users` (`id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='企业注销等人脸留痕';

SET FOREIGN_KEY_CHECKS = 1;
