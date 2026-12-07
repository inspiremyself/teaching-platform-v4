package com.opencode.teachingplatform.exam;

import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.auth.security.JwtAuthenticationFilter;
import com.opencode.teachingplatform.auth.security.SecurityConfig;
import com.opencode.teachingplatform.common.infra.accesslog.HttpAccessLogFilter;
import com.opencode.teachingplatform.exam.controller.ExamIntegrityController;
import com.opencode.teachingplatform.exam.dto.ExamRequests;
import com.opencode.teachingplatform.exam.integrity.service.ExamIntegrityIngestService;
import com.opencode.teachingplatform.exam.integrity.service.ExamIntegrityQueryService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Map;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 完整性事件入口的请求校验、响应形态与角色约束。 */
@WebMvcTest(ExamIntegrityController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(SecurityConfig.class)
class ExamIntegrityControllerTests {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private ExamIntegrityIngestService ingestService;

    @MockBean
    private ExamIntegrityQueryService queryService;

    @MockBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    @MockBean
    private HttpAccessLogFilter httpAccessLogFilter;

    @Test
    void studentIngestReturnsAcceptedCounts() throws Exception {
        when(ingestService.ingest(any(CurrentUser.class), eq(7L),
                any(ExamRequests.IngestIntegrityEventsRequest.class), any()))
                .thenReturn(Map.of(
                        "accepted", 1,
                        "dropped", 0,
                        "leaveCount", 1L,
                        "violationCount", 1L,
                        "limitReached", false,
                        "autoSubmitted", false,
                        "autoSubmitFailed", false));

        authenticate(new CurrentUser(2L, "20260001", "演示学生", UserRole.STUDENT), "ROLE_STUDENT");
        try {
            mockMvc.perform(post("/api/v1/student/exams/{id}/integrity-events", 7L)
                            .header("User-Agent", "JUnit")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"events":[{"eventUuid":"6f1c2b7e-8f1a-4c3d-9e2b-1a2b3c4d5e6f","eventType":"VISIBILITY_HIDDEN","occurredAt":"2026-12-03T10:21:33+08:00","payload":{}}]}
                                    """))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.code").value(0))
                    .andExpect(jsonPath("$.data.accepted").value(1))
                    .andExpect(jsonPath("$.data.leaveCount").value(1))
                    .andExpect(jsonPath("$.data.violationCount").value(1))
                    .andExpect(jsonPath("$.data.autoSubmitted").value(false));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void closedIngestReturnsZeroViolationCount() throws Exception {
        when(ingestService.ingest(any(CurrentUser.class), eq(7L),
                any(ExamRequests.IngestIntegrityEventsRequest.class), any()))
                .thenReturn(Map.of(
                        "accepted", 0,
                        "dropped", 1,
                        "leaveCount", 0L,
                        "violationCount", 0L,
                        "limitReached", false,
                        "autoSubmitted", false,
                        "autoSubmitFailed", false,
                        "closed", true));

        authenticate(new CurrentUser(2L, "20260001", "演示学生", UserRole.STUDENT), "ROLE_STUDENT");
        try {
            mockMvc.perform(post("/api/v1/student/exams/{id}/integrity-events", 7L)
                            .header("User-Agent", "JUnit")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"events":[{"eventUuid":"6f1c2b7e-8f1a-4c3d-9e2b-1a2b3c4d5e6f","eventType":"FULLSCREEN_EXIT","occurredAt":"2026-12-03T10:21:33+08:00","payload":{}}]}
                                    """))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.closed").value(true))
                    .andExpect(jsonPath("$.data.violationCount").value(0));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void missingEventsReturnsBadRequest() throws Exception {
        authenticate(new CurrentUser(2L, "20260001", "演示学生", UserRole.STUDENT), "ROLE_STUDENT");
        try {
            mockMvc.perform(post("/api/v1/student/exams/{id}/integrity-events", 7L)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{}"))
                    .andExpect(status().isBadRequest());
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void teacherTimelineReturnsSummaryAndEvents() throws Exception {
        when(queryService.getTeacherTimeline(any(CurrentUser.class), eq(99L)))
                .thenReturn(Map.of(
                        "summary", Map.of("leaveCount", 1L, "autoSubmitted", false),
                        "events", List.of(Map.of("eventType", "VISIBILITY_HIDDEN")),
                        "timelineTotal", 1L));

        authenticate(new CurrentUser(1L, "t9001", "演示教师", UserRole.TEACHER), "ROLE_TEACHER");
        try {
            mockMvc.perform(get("/api/v1/teacher/exam-submissions/{id}/integrity", 99L))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.code").value(0))
                    .andExpect(jsonPath("$.data.summary.leaveCount").value(1))
                    .andExpect(jsonPath("$.data.events[0].eventType").value("VISIBILITY_HIDDEN"))
                    .andExpect(jsonPath("$.data.timelineTotal").value(1));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    private void authenticate(CurrentUser currentUser, String role) {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                currentUser,
                null,
                List.of(new SimpleGrantedAuthority(role))));
    }
}
