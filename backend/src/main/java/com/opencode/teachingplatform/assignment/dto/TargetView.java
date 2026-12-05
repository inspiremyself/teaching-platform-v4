package com.opencode.teachingplatform.assignment.dto;

import java.util.List;

/**
 * 教师视图中的布置目标摘要；学生视图不返回 studentIds。
 */
public record TargetView(String targetType, int targetCount, List<Long> studentIds) {
}
