-- 彻底删除问卷维度与质检概念：删除 5 列并重建答卷索引。
-- 双方言占位符由 FlywayPlaceholdersConfig 注入：H2 的 mysqlOnly 为 "--"，MySQL 为空串。
-- H2 分支：DROP INDEX IF EXISTS 在 H2 分支执行，MySQL 分支被 /* ... */ 注释。
${mysqlOnly}/*
DROP INDEX IF EXISTS idx_survey_response_survey;
${mysqlOnly}*/

-- MySQL 分支：DROP INDEX 走 ALTER TABLE，H2 分支该行被 -- 注释。
${mysqlOnly}ALTER TABLE survey_response DROP INDEX idx_survey_response_survey;

ALTER TABLE survey DROP COLUMN dimensions_json;
ALTER TABLE survey DROP COLUMN validation_rules_json;
ALTER TABLE survey_question_library DROP COLUMN dimension_hint;
ALTER TABLE survey_question DROP COLUMN dimension_code;
ALTER TABLE survey_response DROP COLUMN valid;

CREATE INDEX idx_survey_response_survey ON survey_response (survey_id);
