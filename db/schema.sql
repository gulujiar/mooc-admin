-- 慕课管理 · 共享数据库（群晖 MariaDB 10 / 任何 MySQL 8 兼容库）
-- 用法：phpMyAdmin 选到 mooc 库 → SQL 标签 → 粘贴执行。
-- 字段命名与插件 state.json 一一对应（snake_case ↔ camelCase）。

CREATE DATABASE IF NOT EXISTS mooc
  CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE mooc;

-- 学院
CREATE TABLE IF NOT EXISTS colleges (
  id          CHAR(36)      NOT NULL PRIMARY KEY,
  name        VARCHAR(200)  NOT NULL,
  folder      VARCHAR(1000) NOT NULL DEFAULT '',
  read_only   TINYINT(1)    NOT NULL DEFAULT 0,
  rev         INT           NOT NULL DEFAULT 1,
  updated_by  VARCHAR(64)   NOT NULL DEFAULT '',
  updated_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 课程
CREATE TABLE IF NOT EXISTS courses (
  id          CHAR(36)      NOT NULL PRIMARY KEY,
  college_id  CHAR(36)      NOT NULL,
  name        VARCHAR(200)  NOT NULL,
  folder      VARCHAR(1000) NOT NULL DEFAULT '',
  rev         INT           NOT NULL DEFAULT 1,
  updated_by  VARCHAR(64)   NOT NULL DEFAULT '',
  updated_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_college (college_id)
) ENGINE=InnoDB;

-- 项目（一讲一行，12 个字段）
CREATE TABLE IF NOT EXISTS projects (
  id           CHAR(36)      NOT NULL PRIMARY KEY,
  course_id    CHAR(36)      NOT NULL,
  title        VARCHAR(200)  NOT NULL,
  teacher      VARCHAR(100)  NOT NULL DEFAULT '',
  teacher_bar  VARCHAR(1000) NOT NULL DEFAULT '',
  script       VARCHAR(1000) NOT NULL DEFAULT '',
  ppt          VARCHAR(1000) NOT NULL DEFAULT '',
  sample_audio VARCHAR(1000) NOT NULL DEFAULT '',
  sample_video VARCHAR(1000) NOT NULL DEFAULT '',
  voice        VARCHAR(1000) NOT NULL DEFAULT '',
  avatar       VARCHAR(1000) NOT NULL DEFAULT '',
  srt          VARCHAR(1000) NOT NULL DEFAULT '',
  opening      VARCHAR(1000) NOT NULL DEFAULT '',
  heading      VARCHAR(1000) NOT NULL DEFAULT '',
  ending       VARCHAR(1000) NOT NULL DEFAULT '',
  deleted      TINYINT(1)    NOT NULL DEFAULT 0,
  rev          INT           NOT NULL DEFAULT 1,
  updated_by   VARCHAR(64)   NOT NULL DEFAULT '',
  updated_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_course (course_id),
  UNIQUE KEY uq_title (course_id, title)
) ENGINE=InnoDB;

-- 审计：谁在什么时候把哪个字段改成了什么
CREATE TABLE IF NOT EXISTS ops (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  at         DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  machine    VARCHAR(64) NOT NULL,
  entity     VARCHAR(16) NOT NULL,
  entity_id  CHAR(36)    NOT NULL,
  field      VARCHAR(32) NOT NULL,
  old_value  TEXT        NULL,
  new_value  TEXT        NULL,
  KEY idx_entity (entity, entity_id, at)
) ENGINE=InnoDB;
