package com.opencode.teachingplatform.clazz.dto;

/**
 * 教师布置表单使用的本班学生选项；不分页、不暴露学校与角色等内部字段。
 */
public record ClassStudentView(Long id, String studentNo, String name) {
}
