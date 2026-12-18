package com.opencode.teachingplatform.homework.controller;

import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.auth.security.SecurityUtils;
import com.opencode.teachingplatform.common.api.ApiResponse;
import com.opencode.teachingplatform.common.api.ListQuery;
import com.opencode.teachingplatform.common.api.PagedResult;
import com.opencode.teachingplatform.content.service.TaskSubjectValidator;
import com.opencode.teachingplatform.homework.dto.HomeworkRequests;
import com.opencode.teachingplatform.homework.service.HomeworkService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class HomeworkController {

    private final HomeworkService homeworkService;
    private final TaskSubjectValidator taskSubjectValidator;

    public HomeworkController(HomeworkService homeworkService, TaskSubjectValidator taskSubjectValidator) {
        this.homeworkService = homeworkService;
        this.taskSubjectValidator = taskSubjectValidator;
    }

    @GetMapping("/teacher/homeworks")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<PagedResult<Map<String, Object>>> listTeacherHomeworks(
            @RequestParam(defaultValue = "1") Integer page,
            @RequestParam(defaultValue = "10") Integer pageSize,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Long classId,
            @RequestParam(required = false) String deadlineBucket) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        ListQuery query = ListQuery.of(page, pageSize, sortBy, sortDir);
        return ApiResponse.ok(homeworkService.listTeacherHomeworks(
                currentUser, query, keyword, status, classId, deadlineBucket));
    }

    @PostMapping("/teacher/homeworks")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<?> createHomework(@Valid @RequestBody HomeworkRequests.CreateHomeworkRequest request) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        taskSubjectValidator.requireForCreate(currentUser, request.subjectId());
        return ApiResponse.ok(homeworkService.createHomework(currentUser, request));
    }

    @PostMapping("/teacher/homeworks/{sourceHomeworkId}/copy")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<?> copyHomework(@PathVariable Long sourceHomeworkId) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(homeworkService.copyHomework(currentUser, sourceHomeworkId));
    }

    @PutMapping("/teacher/homeworks/{id}")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<?> updateHomework(@PathVariable Long id, @Valid @RequestBody HomeworkRequests.UpdateHomeworkRequest request) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        taskSubjectValidator.requireForUpdate(currentUser, request.subjectId());
        return ApiResponse.ok(homeworkService.updateHomework(currentUser, id, request));
    }

    @GetMapping("/teacher/homeworks/{id}")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<?> getTeacherHomeworkDetail(@PathVariable Long id) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(homeworkService.getTeacherHomeworkDetail(currentUser, id));
    }

    @PostMapping("/teacher/homeworks/{id}/status")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<?> changeHomeworkStatus(@PathVariable Long id, @Valid @RequestBody HomeworkRequests.ChangeHomeworkStatusRequest request) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(homeworkService.changeHomeworkStatus(currentUser, id, request));
    }

    @PostMapping("/teacher/homeworks/{id}/questions/bank")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<?> addQuestionFromBank(@PathVariable Long id,
                                              @Valid @RequestBody HomeworkRequests.AddHomeworkQuestionFromBankRequest request) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(homeworkService.addQuestionFromBank(currentUser, id, request));
    }

    @PostMapping("/teacher/homeworks/{id}/questions/inline")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<?> addInlineQuestion(@PathVariable Long id, @Valid @RequestBody HomeworkRequests.SaveHomeworkQuestionRequest request) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(homeworkService.addInlineQuestion(currentUser, id, request));
    }

    @PutMapping("/teacher/homeworks/{id}/questions/{homeworkQuestionId}")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<?> updateQuestion(@PathVariable Long id,
                                         @PathVariable Long homeworkQuestionId,
                                         @Valid @RequestBody HomeworkRequests.SaveHomeworkQuestionRequest request) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(homeworkService.updateQuestion(currentUser, id, homeworkQuestionId, request));
    }

    @DeleteMapping("/teacher/homeworks/{id}/questions/{homeworkQuestionId}")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<?> deleteQuestion(@PathVariable Long id, @PathVariable Long homeworkQuestionId) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(homeworkService.deleteQuestion(currentUser, id, homeworkQuestionId));
    }

    @GetMapping("/teacher/homeworks/{id}/submissions")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<PagedResult<Map<String, Object>>> listTeacherSubmissions(
            @PathVariable Long id,
            @RequestParam(defaultValue = "1") Integer page,
            @RequestParam(defaultValue = "10") Integer pageSize,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String status) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        ListQuery query = ListQuery.of(page, pageSize, sortBy, sortDir);
        return ApiResponse.ok(homeworkService.listTeacherSubmissions(currentUser, id, query, keyword, status));
    }

    @GetMapping("/teacher/homework-submissions/{id}")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<?> getTeacherSubmissionDetail(@PathVariable Long id) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(homeworkService.getTeacherSubmissionDetail(currentUser, id));
    }

    @PostMapping("/teacher/homework-submissions/{id}/grade")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<?> gradeHomeworkSubmission(@PathVariable Long id, @Valid @RequestBody HomeworkRequests.GradeHomeworkRequest request) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(homeworkService.gradeSubmission(currentUser, id, request));
    }

    /**
     * 教师打回作业提交：状态回到可编辑草稿态，清除评分痕迹并保留作答。
     */
    @PostMapping("/teacher/homework-submissions/{id}/return")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<?> returnHomeworkSubmission(@PathVariable Long id) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(homeworkService.returnHomeworkSubmission(currentUser, id));
    }

    @PostMapping("/teacher/homework-answers/{id}/grade")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<?> gradeHomeworkAnswer(@PathVariable Long id, @Valid @RequestBody HomeworkRequests.GradeHomeworkAnswerRequest request) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(homeworkService.gradeAnswer(currentUser, id, request));
    }

    @PostMapping("/teacher/homeworks/{id}/release-scores")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<?> releaseScores(@PathVariable Long id) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(homeworkService.releaseScores(currentUser, id));
    }

    @GetMapping("/student/homeworks")
    @PreAuthorize("hasRole('STUDENT')")
    public ApiResponse<PagedResult<Map<String, Object>>> listStudentHomeworks(
            @RequestParam(defaultValue = "1") Integer page,
            @RequestParam(defaultValue = "10") Integer pageSize,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String submissionFilter) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        ListQuery query = ListQuery.of(page, pageSize, sortBy, sortDir);
        return ApiResponse.ok(homeworkService.listStudentHomeworks(
                currentUser, query, keyword, status, submissionFilter));
    }

    @GetMapping("/student/homeworks/{id}")
    @PreAuthorize("hasRole('STUDENT')")
    public ApiResponse<?> getStudentHomeworkDetail(@PathVariable Long id) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(homeworkService.getStudentHomeworkDetail(currentUser, id));
    }

    @PostMapping("/student/homeworks/{id}/submit")
    @PreAuthorize("hasRole('STUDENT')")
    public ApiResponse<?> submitHomework(@PathVariable Long id, @Valid @RequestBody HomeworkRequests.SubmitHomeworkRequest request) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(homeworkService.submitHomework(currentUser, id, request));
    }

    @PutMapping("/student/homeworks/{id}/draft")
    @PreAuthorize("hasRole('STUDENT')")
    public ApiResponse<?> saveHomeworkDraft(@PathVariable Long id, @Valid @RequestBody HomeworkRequests.SubmitHomeworkRequest request) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(homeworkService.saveHomeworkDraft(currentUser, id, request));
    }
}
