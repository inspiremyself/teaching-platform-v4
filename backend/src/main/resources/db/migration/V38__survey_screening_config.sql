-- 质量核查题配置：只在 survey 主表存"哪道题 + 哪些选项算有效"，不恢复已删除的 valid 结果列。
-- 判定在查询期按当前配置重算，历史答卷不回填；配置变更即刻影响全部历史统计。
ALTER TABLE survey ADD COLUMN screening_question_id BIGINT NULL;
ALTER TABLE survey ADD COLUMN screening_valid_option_keys_json TEXT NULL;
