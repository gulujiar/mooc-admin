-- 慕课管理 · 共享数据库（PostgreSQL 16）
-- 用法：放到 docker-entrypoint-initdb.d/ 里由容器首次启动自动执行，
--       或在 psql 里 \i schema.postgres.sql

CREATE TABLE IF NOT EXISTS colleges (
  id          text PRIMARY KEY,
  name        text        NOT NULL,
  folder      text        NOT NULL DEFAULT '',
  read_only   boolean     NOT NULL DEFAULT false,
  rev         integer     NOT NULL DEFAULT 1,
  updated_by  text        NOT NULL DEFAULT '',
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS courses (
  id          text PRIMARY KEY,
  college_id  text        NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
  name        text        NOT NULL,
  folder      text        NOT NULL DEFAULT '',
  note        text        NOT NULL DEFAULT '',
  rev         integer     NOT NULL DEFAULT 1,
  updated_by  text        NOT NULL DEFAULT '',
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_courses_college ON courses (college_id);

CREATE TABLE IF NOT EXISTS projects (
  id           text PRIMARY KEY,
  course_id    text        NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title        text        NOT NULL,
  teacher      text        NOT NULL DEFAULT '',
  teacher_bar  text        NOT NULL DEFAULT '',
  script       text        NOT NULL DEFAULT '',
  ppt          text        NOT NULL DEFAULT '',
  tts_script   text        NOT NULL DEFAULT '',
  ppt_pretty   text        NOT NULL DEFAULT '',
  background   text        NOT NULL DEFAULT '',
  sample_audio text        NOT NULL DEFAULT '',
  sample_video text        NOT NULL DEFAULT '',
  voice        text        NOT NULL DEFAULT '',
  avatar       text        NOT NULL DEFAULT '',
  srt          text        NOT NULL DEFAULT '',
  done         text        NOT NULL DEFAULT '',
  opening      text        NOT NULL DEFAULT '',
  heading      text        NOT NULL DEFAULT '',
  ending       text        NOT NULL DEFAULT '',
  deleted      boolean     NOT NULL DEFAULT false,
  rev          integer     NOT NULL DEFAULT 1,
  updated_by   text        NOT NULL DEFAULT '',
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course_id, title)
);
CREATE INDEX IF NOT EXISTS idx_projects_course ON projects (course_id);

-- 审计流水
CREATE TABLE IF NOT EXISTS ops (
  id         bigserial PRIMARY KEY,
  at         timestamptz NOT NULL DEFAULT now(),
  machine    text        NOT NULL,
  entity     text        NOT NULL,
  entity_id  text        NOT NULL,
  field      text        NOT NULL,
  old_value  text,
  new_value  text
);
CREATE INDEX IF NOT EXISTS idx_ops_entity ON ops (entity, entity_id, at DESC);

-- 便于人工查看：一讲一行
CREATE OR REPLACE VIEW project_view AS
SELECT c.name AS college, k.name AS course, p.title, p.teacher,
       p.srt, p.heading, p.opening, p.ending, p.rev, p.updated_by, p.updated_at
  FROM projects p
  JOIN courses k ON k.id = p.course_id
  JOIN colleges c ON c.id = k.college_id
 WHERE p.deleted = false
 ORDER BY c.name, k.name, p.title;



