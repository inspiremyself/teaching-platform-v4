package com.opencode.teachingplatform.survey;

import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.auth.security.JwtAuthenticationFilter;
import com.opencode.teachingplatform.auth.security.SecurityConfig;
import com.opencode.teachingplatform.common.infra.accesslog.HttpAccessLogFilter;
import com.opencode.teachingplatform.common.api.PagedResult;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.survey.controller.SurveyController;
import com.opencode.teachingplatform.survey.dto.SurveyDetailView;
import com.opencode.teachingplatform.survey.dto.SurveyGroupedView;
import com.opencode.teachingplatform.survey.dto.SurveyListItem;
import com.opencode.teachingplatform.survey.dto.SurveyResponseItem;
import com.opencode.teachingplatform.survey.dto.SurveyResultView;
import com.opencode.teachingplatform.survey.dto.SurveySummaryView;
import com.opencode.teachingplatform.survey.dto.SurveyTeacherSummary;
import com.opencode.teachingplatform.survey.service.SurveyResponseService;
import com.opencode.teachingplatform.survey.service.SurveyService;
import com.opencode.teachingplatform.survey.service.SurveyStatsService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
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

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** §2.4 全量路径与响应形态的 Controller 切片断言。 */
@WebMvcTest(SurveyController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(SecurityConfig.class)
class SurveyControllerTests {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private SurveyService surveyService;

    @MockBean
    private SurveyResponseService surveyResponseService;

    @MockBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    @MockBean
    private HttpAccessLogFilter httpAccessLogFilter;

    @BeforeEach
    void setUp() {
        SurveyDetailView detail = new SurveyDetailView(10L, "问卷", "", "DRAFT", "BIND_LOGIN",
                null, null, List.of(), List.of(), null, 1L, false, null, List.of(), null, List.of());
        PagedResult<SurveyListItem> page = new PagedResult<>(List.of(), 1, 10, 0);
        when(surveyService.teacherList(any(), any(), any(), any())).thenReturn(page);
        when(surveyService.teacherSummary(any(), any(), any())).thenReturn(
                new SurveyTeacherSummary(3, 2, 1, 1));
        when(surveyService.create(any(), any())).thenReturn(detail);
        when(surveyService.detail(any(), anyLong())).thenReturn(detail);
        when(surveyService.update(any(), anyLong(), any())).thenReturn(detail);
        when(surveyService.updateScreeningConfig(any(), anyLong(), any())).thenReturn(detail);
        when(surveyService.publish(any(), anyLong())).thenReturn(detail);
        when(surveyService.close(any(), anyLong())).thenReturn(detail);
        when(surveyService.copy(any(), anyLong())).thenReturn(detail);
        when(surveyService.preview(any(), anyLong())).thenReturn(detail);
        when(surveyService.results(any(), anyLong(), any(), any())).thenReturn(new SurveyResultView(
                10L, "问卷", "DRAFT", 0, List.of(), List.of(), List.of(), null, false));
        when(surveyService.responsePage(any(), anyLong(), anyString(), any())).thenReturn(
                new PagedResult<SurveyResponseItem>(List.of(), 1, 10, 0));
        when(surveyService.export(any(), anyLong(), anyString())).thenReturn(
                new SurveyStatsService.Download("问卷-全部.csv", new byte[]{1, 2}));
        when(surveyService.groupedForStudent(any())).thenReturn(new SurveyGroupedView(
                List.of(), List.of(), List.of(), List.of()));
        when(surveyService.studentDetail(any(), anyLong())).thenReturn(detail);
        when(surveyService.adminList(any(), any(), any())).thenReturn(page);
        when(surveyService.adminSummary(any(), anyLong())).thenReturn(
                new SurveySummaryView(10L, "问卷", "DRAFT", 0));
        when(surveyResponseService.submit(any(), anyLong(), any())).thenReturn(
                new SurveyResponseItem(1L, 10L, "20260001", "张小明", 2L, "SUBMITTED",
                        null, List.of()));
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void teacherListPassesStatusParam() throws Exception {
        teacher();
        mockMvc.perform(get("/api/v1/surveys/teacher")
                        .param("status", "PUBLISHED")
                        .param("keyword", "Linux"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0));
        verify(surveyService).teacherList(any(), any(), eq("Linux"), eq("PUBLISHED"));
    }

    @Test
    void teacherSummaryReturnsCounts() throws Exception {
        teacher();
        mockMvc.perform(get("/api/v1/surveys/teacher/summary")
                        .param("status", "PUBLISHED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(3))
                .andExpect(jsonPath("$.data.filtered").value(2))
                .andExpect(jsonPath("$.data.inProgress").value(1))
                .andExpect(jsonPath("$.data.closed").value(1));
        verify(surveyService).teacherSummary(any(), any(), eq("PUBLISHED"));
    }

    @Test
    void endpointsReturnExpectedPathsAndShapes() throws Exception {
        teacher();
        mockMvc.perform(get("/api/v1/surveys/teacher"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.pageSize").value(10));
        mockMvc.perform(post("/api/v1/surveys")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"问卷\",\"identityMode\":\"BIND_LOGIN\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.id").value(10));
        mockMvc.perform(get("/api/v1/surveys/10"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("DRAFT"));
        mockMvc.perform(put("/api/v1/surveys/10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"问卷\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.id").value(10));
        mockMvc.perform(delete("/api/v1/surveys/10"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.deleted").value(true));
        mockMvc.perform(post("/api/v1/surveys/10/publish"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value(0));
        mockMvc.perform(post("/api/v1/surveys/10/close"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value(0));
        mockMvc.perform(post("/api/v1/surveys/10/copy"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value(0));
        mockMvc.perform(get("/api/v1/surveys/10/preview"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value(0));
        mockMvc.perform(get("/api/v1/surveys/10/results"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.surveyId").value(10));
        mockMvc.perform(get("/api/v1/surveys/10/responses"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(0));
        mockMvc.perform(get("/api/v1/surveys/10/export"))
                .andExpect(status().isOk())
                .andExpect(content().bytes(new byte[]{1, 2}));

        student();
        mockMvc.perform(get("/api/v1/student/surveys"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.todo").isArray());
        mockMvc.perform(get("/api/v1/student/surveys/10"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.id").value(10));
        mockMvc.perform(post("/api/v1/student/surveys/10/responses")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"answers\":[]}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("SUBMITTED"));

        admin();
        mockMvc.perform(get("/api/v1/admin/surveys"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(0));
        mockMvc.perform(get("/api/v1/admin/surveys/10/summary"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.surveyId").value(10));
    }

    @Test
    void endpointsPassScopeToService() throws Exception {
        teacher();
        mockMvc.perform(get("/api/v1/surveys/10/results").param("scope", "VALID"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.screeningConfigured").value(false));
        mockMvc.perform(get("/api/v1/surveys/10/responses")
                        .param("scope", "INVALID").param("page", "2").param("pageSize", "5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(0));
        mockMvc.perform(get("/api/v1/surveys/10/export").param("scope", "VALID"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", containsString("attachment")))
                .andExpect(content().bytes(new byte[]{1, 2}));

        verify(surveyService).results(any(), eq(10L), eq("VALID"), any());
        verify(surveyService).responsePage(any(), eq(10L), eq("INVALID"), any());
        verify(surveyService).export(any(), eq(10L), eq("VALID"));
    }

    @Test
    void screeningConfigEndpointPassesOnlyTwoFields() throws Exception {
        teacher();
        mockMvc.perform(put("/api/v1/surveys/10/screening-config")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"screeningQuestionId\":11,\"screeningValidOptionKeys\":[\"C\"]}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.id").value(10));
        org.mockito.ArgumentCaptor<com.opencode.teachingplatform.survey.dto.SurveyRequests.ScreeningConfigRequest> captor =
                org.mockito.ArgumentCaptor.forClass(com.opencode.teachingplatform.survey.dto.SurveyRequests.ScreeningConfigRequest.class);
        verify(surveyService).updateScreeningConfig(any(), eq(10L), captor.capture());
        org.junit.jupiter.api.Assertions.assertEquals(11L, captor.getValue().screeningQuestionId());
        org.junit.jupiter.api.Assertions.assertEquals(java.util.List.of("C"), captor.getValue().screeningValidOptionKeys());
    }

    @Test
    void screeningConfigEndpointReturns40000ForInvalidConfig() throws Exception {
        teacher();
        when(surveyService.updateScreeningConfig(any(), eq(10L), any()))
                .thenThrow(new BusinessException(40000, "有效选项不能为空"));
        mockMvc.perform(put("/api/v1/surveys/10/screening-config")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"screeningQuestionId\":11,\"screeningValidOptionKeys\":[]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(40000))
                .andExpect(jsonPath("$.message").value("有效选项不能为空"));
    }

    private void teacher() {
        authenticate(1L, "t9001", UserRole.TEACHER);
    }

    private void student() {
        authenticate(2L, "20260001", UserRole.STUDENT);
    }

    private void admin() {
        authenticate(3L, "admin9001", UserRole.SCHOOL_ADMIN);
    }

    private void authenticate(Long id, String username, UserRole role) {
        CurrentUser user = new CurrentUser(id, username, "用户", role, 1L, "session");
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                user, null, List.of(new SimpleGrantedAuthority("ROLE_" + role.name()))));
    }
}
