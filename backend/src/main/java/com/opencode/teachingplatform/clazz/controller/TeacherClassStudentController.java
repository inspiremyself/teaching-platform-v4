package com.opencode.teachingplatform.clazz.controller;

import com.opencode.teachingplatform.auth.security.SecurityUtils;
import com.opencode.teachingplatform.clazz.dto.ClassStudentView;
import com.opencode.teachingplatform.clazz.service.TeacherClassStudentService;
import com.opencode.teachingplatform.common.api.ApiResponse;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 教师按任教班级读取本班学生，供三域布置目标选择器使用。
 */
@RestController
@RequestMapping("/api/v1/teacher/classes")
@Validated
@PreAuthorize("hasRole('TEACHER')")
public class TeacherClassStudentController {

    private final TeacherClassStudentService teacherClassStudentService;

    public TeacherClassStudentController(TeacherClassStudentService teacherClassStudentService) {
        this.teacherClassStudentService = teacherClassStudentService;
    }

    @GetMapping("/{classId}/students")
    public ApiResponse<List<ClassStudentView>> listStudents(@PathVariable @NotNull Long classId) {
        return ApiResponse.ok(teacherClassStudentService.listClassStudents(SecurityUtils.currentUser(), classId));
    }
}
