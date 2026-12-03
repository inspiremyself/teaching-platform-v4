-- 考试防作弊：考试模式配置、答卷会话绑定与完整性事件表
-- 设计要点（技术方案 D1/D2/D4）：
-- 1. 考试配置逐列落到 exam，默认值保证旧行与未启用考试的行为与现网一致；
-- 2. exam_submission.session_key 绑定答卷与登录会话，允许为空以兼容历史令牌；
-- 3. exam_integrity_event 独立于实验 behavior_event：后者 lab_id NOT NULL 且已承载实验指标口径；
-- 4. event_uuid 全表唯一，前端批量缓冲 + 失败重试必须幂等；服务端事件同样生成 uuid。
-- 双方言：DDL 与 V19 同构（AUTO_INCREMENT + TIMESTAMP + TEXT），MySQL/H2 均可执行，无需占位符分支。
ALTER TABLE exam ADD COLUMN lockdown_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE exam ADD COLUMN lockdown_require_fullscreen BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE exam ADD COLUMN lockdown_block_copy_paste BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE exam ADD COLUMN lockdown_max_leave_count INT NOT NULL DEFAULT 0;
ALTER TABLE exam ADD COLUMN lockdown_auto_submit BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE exam ADD COLUMN lockdown_allow_session_change BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE exam ADD COLUMN lockdown_show_watermark BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE exam_submission ADD COLUMN session_key VARCHAR(64) NULL;

CREATE TABLE exam_integrity_event (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  event_uuid VARCHAR(36) NOT NULL,
  exam_id BIGINT NOT NULL,
  student_id BIGINT NOT NULL,
  submission_id BIGINT NULL,
  session_key VARCHAR(64) NULL,
  event_type VARCHAR(32) NOT NULL,
  occurred_at TIMESTAMP NOT NULL,
  received_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  payload_json TEXT NULL,
  school_id BIGINT NULL,
  client_ip VARCHAR(64) NULL,
  user_agent VARCHAR(255) NULL,
  trace_id VARCHAR(36) NULL,
  CONSTRAINT uk_exam_integrity_event_uuid UNIQUE (event_uuid)
);

CREATE INDEX idx_exam_integrity_exam_student ON exam_integrity_event (exam_id, student_id, id);
CREATE INDEX idx_exam_integrity_submission ON exam_integrity_event (submission_id, id);
CREATE INDEX idx_exam_integrity_type_time ON exam_integrity_event (event_type, occurred_at);
