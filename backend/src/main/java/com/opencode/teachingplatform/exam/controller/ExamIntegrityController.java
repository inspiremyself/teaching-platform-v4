package com.opencode.teachingplatform.exam.controller;

import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.auth.security.SecurityUtils;
import com.opencode.teachingplatform.common.api.ApiResponse;
import com.opencode.teachingplatform.exam.dto.ExamRequests;
import com.opencode.teachingplatform.exam.integrity.service.ExamIntegrityIngestService;
import com.opencode.teachingplatform.exam.integrity.service.ExamIntegrityQueryService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 考试完整性事件入口：Controller 只取参、取当前用户并转发服务。 */
@RestController
@RequestMapping("/api/v1")
public class ExamIntegrityController {

    private final ExamIntegrityIngestService ingestService;
    private final ExamIntegrityQueryService queryService;

    public ExamIntegrityController(ExamIntegrityIngestService ingestService,
                                   ExamIntegrityQueryService queryService) {
        this.ingestService = ingestService;
        this.queryService = queryService;
    }

    @PostMapping("/student/exams/{id}/integrity-events")
    @PreAuthorize("hasRole('STUDENT')")
    public ApiResponse<?> ingest(@PathVariable Long id,
                                 @Valid @RequestBody ExamRequests.IngestIntegrityEventsRequest request,
                                 HttpServletRequest servletRequest) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(ingestService.ingest(
                currentUser, id, request, servletRequest.getHeader("User-Agent")));
    }

    @GetMapping("/teacher/exam-submissions/{id}/integrity")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<?> timeline(@PathVariable Long id) {
        CurrentUser currentUser = SecurityUtils.currentUser();
        return ApiResponse.ok(queryService.getTeacherTimeline(currentUser, id));
    }
}
