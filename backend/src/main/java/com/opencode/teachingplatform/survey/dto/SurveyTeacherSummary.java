package com.opencode.teachingplatform.survey.dto;

/**
 * 教师问卷列表页头的真实计数。
 *
 * <p>{@code total} 为教师本人全部问卷；其余三项基于同一 keyword + status 过滤后的集合。
 */
public record SurveyTeacherSummary(int total, int filtered, int inProgress, int closed) {
}
