package com.opencode.teachingplatform.survey.controller;

import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.auth.security.SecurityUtils;
import com.opencode.teachingplatform.common.api.ApiResponse;
import com.opencode.teachingplatform.common.api.ListQuery;
import com.opencode.teachingplatform.common.api.PagedResult;
import com.opencode.teachingplatform.survey.dto.LibraryQuestionItem;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.CreateLibraryQuestionRequest;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.UpdateLibraryQuestionRequest;
import com.opencode.teachingplatform.survey.service.SurveyQuestionLibraryService;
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

/** 教师题目库：按 school_id + owner_id 隔离，删除不检查问卷引用。 */
@RestController
@RequestMapping("/api/v1/teacher/survey-questions")
public class SurveyQuestionLibraryController {

    private final SurveyQuestionLibraryService libraryService;

    public SurveyQuestionLibraryController(SurveyQuestionLibraryService libraryService) {
        this.libraryService = libraryService;
    }

    @GetMapping
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<PagedResult<LibraryQuestionItem>> list(
            @RequestParam(defaultValue = "1") Integer page,
            @RequestParam(defaultValue = "10") Integer pageSize,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String type) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(libraryService.list(
                currentUser, ListQuery.of(page, pageSize, null, null), keyword, type));
    }

    @PostMapping
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<LibraryQuestionItem> create(
            @Valid @RequestBody CreateLibraryQuestionRequest request) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(libraryService.create(currentUser, request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<LibraryQuestionItem> update(
            @PathVariable Long id, @Valid @RequestBody UpdateLibraryQuestionRequest request) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(libraryService.update(currentUser, id, request));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<Map<String, Boolean>> delete(@PathVariable Long id) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        libraryService.delete(currentUser, id);
        return ApiResponse.ok(Map.of("deleted", true));
    }
}
