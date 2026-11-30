package com.opencode.teachingplatform.question.controller;

import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.auth.security.SecurityUtils;
import com.opencode.teachingplatform.common.api.ApiResponse;
import com.opencode.teachingplatform.common.api.ListQuery;
import com.opencode.teachingplatform.common.api.PagedResult;
import com.opencode.teachingplatform.content.service.TaskSubjectValidator;
import com.opencode.teachingplatform.question.dto.QuestionRequests.SaveQuestionRequest;
import com.opencode.teachingplatform.question.service.QuestionService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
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
@RequestMapping("/api/v1/questions")
@Validated
public class QuestionController {

    private final QuestionService questionService;
    private final TaskSubjectValidator taskSubjectValidator;

    public QuestionController(QuestionService questionService, TaskSubjectValidator taskSubjectValidator) {
        this.questionService = questionService;
        this.taskSubjectValidator = taskSubjectValidator;
    }

    @GetMapping
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<PagedResult<Map<String, Object>>> list(
            @RequestParam(defaultValue = "1") Integer page,
            @RequestParam(defaultValue = "10") Integer pageSize,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String difficulty,
            @RequestParam(required = false) String source,
            @RequestParam(required = false) String quickView) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        ListQuery query = ListQuery.of(page, pageSize, sortBy, sortDir);
        return ApiResponse.ok(questionService.list(currentUser, query, keyword, type, difficulty, source, quickView));
    }

    @PostMapping
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<?> create(@Valid @RequestBody SaveQuestionRequest request) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        taskSubjectValidator.requireForCreate(currentUser, request.subjectId());
        return ApiResponse.ok(questionService.create(currentUser, request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<?> update(@PathVariable Long id, @Valid @RequestBody SaveQuestionRequest request) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        taskSubjectValidator.requireForUpdate(currentUser, request.subjectId());
        return ApiResponse.ok(questionService.update(currentUser, id, request));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<?> delete(@PathVariable Long id) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        questionService.delete(currentUser, id);
        return ApiResponse.ok(Map.of("deleted", true));
    }
}
