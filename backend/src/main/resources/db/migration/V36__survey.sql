-- 通用问卷平台：问卷定义、题目库快照、发布目标、答卷与答案。
-- 设计要点（技术方案 D1/D3/D4/D5/D6/D7/D12/D13）：
-- 1. 五类判别字段（type/render_mode/target_type/identity_mode/rule_type）均为 VARCHAR，枚举扩展不改表；
-- 2. 题库题不建外键，选入问卷时复制配置并写 source_question_id，运行期只读问卷题；
-- 3. survey_response.student_user_id 可空为二期匿名预留，一期 service 强制非空；
-- 4. 多态列 target_id / source_question_id / source_survey_id 不建数据库外键，完整性由服务层校验。
CREATE TABLE survey (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  school_id BIGINT NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  status VARCHAR(16) NOT NULL,
  identity_mode VARCHAR(16) NOT NULL,
  start_at TIMESTAMP NULL,
  end_at TIMESTAMP NULL,
  dimensions_json TEXT,
  validation_rules_json TEXT,
  is_template BOOLEAN NOT NULL DEFAULT FALSE,
  source_survey_id BIGINT NULL,
  created_by BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_survey_school_status ON survey (school_id, status, id);
CREATE INDEX idx_survey_creator ON survey (school_id, created_by);

CREATE TABLE survey_section (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  survey_id BIGINT NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  sort_order INT NOT NULL,
  render_mode VARCHAR(16) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uk_survey_section_order UNIQUE (survey_id, sort_order)
);

CREATE TABLE survey_question_library (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  school_id BIGINT NOT NULL,
  owner_scope VARCHAR(16) NOT NULL,
  owner_id BIGINT NOT NULL,
  type VARCHAR(16) NOT NULL,
  stem TEXT NOT NULL,
  options_json TEXT,
  max_select INT NULL,
  exclusive_option_key VARCHAR(32) NULL,
  scoring_mode VARCHAR(16) NOT NULL,
  option_scores_json TEXT,
  dimension_hint VARCHAR(32) NULL,
  created_by BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_survey_lib_owner ON survey_question_library (school_id, owner_id, id);
CREATE INDEX idx_survey_lib_type ON survey_question_library (school_id, type);

CREATE TABLE survey_question (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  survey_id BIGINT NOT NULL,
  section_id BIGINT NOT NULL,
  source_question_id BIGINT NULL,
  type VARCHAR(16) NOT NULL,
  stem TEXT NOT NULL,
  sort_order INT NOT NULL,
  options_json TEXT,
  max_select INT NULL,
  exclusive_option_key VARCHAR(32) NULL,
  required BOOLEAN NOT NULL,
  scoring_mode VARCHAR(16) NOT NULL,
  option_scores_json TEXT,
  dimension_code VARCHAR(32) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uk_survey_question_order UNIQUE (section_id, sort_order)
);

CREATE INDEX idx_survey_question_survey ON survey_question (survey_id);

CREATE TABLE survey_target (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  school_id BIGINT NOT NULL,
  survey_id BIGINT NOT NULL,
  target_type VARCHAR(16) NOT NULL,
  target_id BIGINT NOT NULL,
  created_by BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uk_survey_target UNIQUE (survey_id, target_type, target_id)
);

CREATE INDEX idx_survey_target_target ON survey_target (school_id, target_type, target_id);

CREATE TABLE survey_response (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  survey_id BIGINT NOT NULL,
  student_user_id BIGINT NULL,
  student_no VARCHAR(64) NOT NULL,
  status VARCHAR(16) NOT NULL,
  valid BOOLEAN NOT NULL DEFAULT TRUE,
  submitted_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uk_survey_response_once UNIQUE (survey_id, student_user_id)
);

CREATE INDEX idx_survey_response_survey ON survey_response (survey_id, valid);

CREATE TABLE survey_answer (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  response_id BIGINT NOT NULL,
  question_id BIGINT NOT NULL,
  option_keys_json TEXT,
  text_value TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uk_survey_answer_question UNIQUE (response_id, question_id)
);

CREATE INDEX idx_survey_answer_response ON survey_answer (response_id);
