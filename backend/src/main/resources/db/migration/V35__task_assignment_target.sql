-- 三域布置目标：实验/作业/考试共用一张目标表，主任务表保留 class_id 作为租户与鉴权依据。
-- 设计要点（技术方案 D1/D2/D5）：
-- 1. 历史任务没有目标行时由服务层按整班解释，不回填历史数据；
-- 2. CLASS 写 1 行（target_id = class_id），STUDENT 写 N 行（target_id = student_user_id）；
-- 3. 唯一键只防同目标重复，CLASS/STUDENT 模式互斥由服务层在同一事务内先删后写保证；
-- 4. 多态列不建外键，学生与班级完整性由 class_member / class_teacher 在服务层校验。
CREATE TABLE task_assignment_target (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  school_id BIGINT NOT NULL,
  task_type VARCHAR(16) NOT NULL,
  task_id BIGINT NOT NULL,
  class_id BIGINT NOT NULL,
  target_type VARCHAR(16) NOT NULL,
  target_id BIGINT NOT NULL,
  created_by BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uk_task_assignment_target UNIQUE (task_type, task_id, target_type, target_id)
);

CREATE INDEX idx_task_assignment_task ON task_assignment_target (school_id, task_type, task_id);
CREATE INDEX idx_task_assignment_target ON task_assignment_target (school_id, task_type, target_type, target_id);
