package com.opencode.teachingplatform.survey.controller;

import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.auth.security.SecurityUtils;
import com.opencode.teachingplatform.common.api.ApiResponse;
import com.opencode.teachingplatform.common.api.ListQuery;
import com.opencode.teachingplatform.common.api.PagedResult;
import com.opencode.teachingplatform.survey.dto.SurveyDetailView;
import com.opencode.teachingplatform.survey.dto.SurveyGroupedView;
import com.opencode.teachingplatform.survey.dto.SurveyListItem;
import com.opencode.teachingplatform.survey.dto.SurveyResponseItem;
import com.opencode.teachingplatform.survey.dto.SurveyResultView;
import com.opencode.teachingplatform.survey.dto.SurveySummaryView;
import com.opencode.teachingplatform.survey.dto.SurveyTeacherSummary;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.CreateSurveyRequest;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.ScreeningConfigRequest;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.SubmitSurveyRequest;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.UpdateSurveyRequest;
import com.opencode.teachingplatform.survey.service.SurveyResponseService;
import com.opencode.teachingplatform.survey.service.SurveyService;
import com.opencode.teachingplatform.survey.service.SurveyStatsService;
import jakarta.validation.Valid;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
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

import java.nio.charset.StandardCharsets;
import java.util.Map;

/** 问卷端点：类级只写 /api/v1，方法路径写全；Controller 只取参、取当前用户并转发。 */
@RestController
@RequestMapping("/api/v1")
public class SurveyController {

    private final SurveyService surveyService;
    private final SurveyResponseService surveyResponseService;

    public SurveyController(SurveyService surveyService, SurveyResponseService surveyResponseService) {
        this.surveyService = surveyService;
        this.surveyResponseService = surveyResponseService;
    }

    @GetMapping("/surveys/teacher")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<PagedResult<SurveyListItem>> teacherList(
            @RequestParam(defaultValue = "1") Integer page,
            @RequestParam(defaultValue = "10") Integer pageSize,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(surveyService.teacherList(
                currentUser, ListQuery.of(page, pageSize, sortBy, sortDir), keyword, status));
    }

    @GetMapping("/surveys/teacher/summary")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<SurveyTeacherSummary> teacherSummary(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String status) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(surveyService.teacherSummary(currentUser, keyword, status));
    }

    @PostMapping("/surveys")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<SurveyDetailView> create(@Valid @RequestBody CreateSurveyRequest request) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(surveyService.create(currentUser, request));
    }

    @GetMapping("/surveys/{id}")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<SurveyDetailView> detail(@PathVariable Long id) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(surveyService.detail(currentUser, id));
    }

    @PutMapping("/surveys/{id}")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<SurveyDetailView> update(@PathVariable Long id,
                                                @Valid @RequestBody UpdateSurveyRequest request) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(surveyService.update(currentUser, id, request));
    }

    @PutMapping("/surveys/{id}/screening-config")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<SurveyDetailView> saveScreeningConfig(
            @PathVariable Long id,
            @Valid @RequestBody ScreeningConfigRequest request) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(surveyService.updateScreeningConfig(currentUser, id, request));
    }

    @DeleteMapping("/surveys/{id}")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<Map<String, Boolean>> delete(@PathVariable Long id) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        surveyService.delete(currentUser, id);
        return ApiResponse.ok(Map.of("deleted", true));
    }

    @PostMapping("/surveys/{id}/publish")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<SurveyDetailView> publish(@PathVariable Long id) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(surveyService.publish(currentUser, id));
    }

    @PostMapping("/surveys/{id}/close")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<SurveyDetailView> close(@PathVariable Long id) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(surveyService.close(currentUser, id));
    }

    @PostMapping("/surveys/{id}/copy")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<SurveyDetailView> copy(@PathVariable Long id) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(surveyService.copy(currentUser, id));
    }

    @GetMapping("/surveys/{id}/preview")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<SurveyDetailView> preview(@PathVariable Long id) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(surveyService.preview(currentUser, id));
    }

    @GetMapping("/surveys/{id}/results")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<SurveyResultView> results(@PathVariable Long id,
                                                 @RequestParam(defaultValue = "ALL") String scope,
                                                 @RequestParam(required = false) Long crossTabQuestionId) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(surveyService.results(currentUser, id, scope, crossTabQuestionId));
    }

    @GetMapping("/surveys/{id}/responses")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<PagedResult<SurveyResponseItem>> responses(
            @PathVariable Long id,
            @RequestParam(defaultValue = "ALL") String scope,
            @RequestParam(defaultValue = "1") Integer page,
            @RequestParam(defaultValue = "10") Integer pageSize) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(surveyService.responsePage(currentUser, id, scope,
                ListQuery.of(page, pageSize, null, null)));
    }

    @GetMapping("/surveys/{id}/export")
    @PreAuthorize("hasRole('TEACHER')")
    public ResponseEntity<ByteArrayResource> export(@PathVariable Long id,
                                                    @RequestParam(defaultValue = "ALL") String scope) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        SurveyStatsService.Download download = surveyService.export(currentUser, id, scope);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(download.fileName(), StandardCharsets.UTF_8)
                        .build()
                        .toString())
                .body(new ByteArrayResource(download.bytes()));
    }

    @GetMapping("/student/surveys")
    @PreAuthorize("hasRole('STUDENT')")
    public ApiResponse<SurveyGroupedView> studentList() {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(surveyService.groupedForStudent(currentUser));
    }

    @GetMapping("/student/surveys/{id}")
    @PreAuthorize("hasRole('STUDENT')")
    public ApiResponse<SurveyDetailView> studentDetail(@PathVariable Long id) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(surveyService.studentDetail(currentUser, id));
    }

    @PostMapping("/student/surveys/{id}/responses")
    @PreAuthorize("hasRole('STUDENT')")
    public ApiResponse<SurveyResponseItem> submit(@PathVariable Long id,
                                                  @Valid @RequestBody SubmitSurveyRequest request) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(surveyResponseService.submit(currentUser, id, request));
    }

    @GetMapping("/admin/surveys")
    @PreAuthorize("hasRole('SCHOOL_ADMIN')")
    public ApiResponse<PagedResult<SurveyListItem>> adminList(
            @RequestParam(defaultValue = "1") Integer page,
            @RequestParam(defaultValue = "10") Integer pageSize,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(surveyService.adminList(
                currentUser, ListQuery.of(page, pageSize, sortBy, sortDir), keyword));
    }

    @GetMapping("/admin/surveys/{id}/summary")
    @PreAuthorize("hasRole('SCHOOL_ADMIN')")
    public ApiResponse<SurveySummaryView> adminSummary(@PathVariable Long id) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(surveyService.adminSummary(currentUser, id));
    }
}
