package com.opencode.teachingplatform.homework;

import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.auth.security.JwtAuthenticationFilter;
import com.opencode.teachingplatform.auth.security.SecurityConfig;
import com.opencode.teachingplatform.common.infra.accesslog.HttpAccessLogFilter;
import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.homework.controller.HomeworkController;
import com.opencode.teachingplatform.homework.dto.HomeworkRequests;
import com.opencode.teachingplatform.homework.service.HomeworkService;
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
import com.opencode.teachingplatform.content.service.TaskSubjectValidator;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.LinkedHashMap;
import java.util.Map;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(HomeworkController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(SecurityConfig.class)
class HomeworkTeacherControllerTests {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private TaskSubjectValidator taskSubjectValidator;

    @MockBean
    private HomeworkService homeworkService;

    @MockBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    @MockBean
    private HttpAccessLogFilter httpAccessLogFilter;

    @Test
    void teacherCanCopyHomework() throws Exception {
        when(homeworkService.copyHomework(any(CurrentUser.class), eq(10L))).thenReturn(Map.of(
                "id", 11,
                "title", "分层架构作业（副本）",
                "classId", 1,
                "status", "DRAFT"
        ));

        SecurityContextHolder.getContext().setAuthentication(authenticateTeacher());
        try {
            mockMvc.perform(post("/api/v1/teacher/homeworks/10/copy"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.code").value(0))
                    .andExpect(jsonPath("$.data.id").value(11))
                    .andExpect(jsonPath("$.data.status").value("DRAFT"));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void teacherCanCreateAndPublishHomework() throws Exception {
        when(homeworkService.createHomework(any(CurrentUser.class), any(HomeworkRequests.CreateHomeworkRequest.class))).thenReturn(Map.of(
                "id", 1,
                "title", "分层架构作业",
                "classId", 1,
                "status", "PUBLISHED"
        ));

        SecurityContextHolder.getContext().setAuthentication(authenticateTeacher());
        try {
            mockMvc.perform(post("/api/v1/teacher/homeworks")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "title": "分层架构作业",
                                      "description": "完成分层设计说明",
                                      "classId": 1,
                                      "status": "PUBLISHED"
                                    }
                                    """))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.code").value(0))
                    .andExpect(jsonPath("$.data.id").value(1))
                    .andExpect(jsonPath("$.data.classId").value(1))
                    .andExpect(jsonPath("$.data.status").value("PUBLISHED"));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void teacherCanGradeHomeworkSubmission() throws Exception {
        when(homeworkService.gradeSubmission(any(CurrentUser.class), anyLong(), any(HomeworkRequests.GradeHomeworkRequest.class))).thenReturn(Map.of(
                "graded", true,
                "totalScore", 92
        ));

        SecurityContextHolder.getContext().setAuthentication(authenticateTeacher());
        try {
            mockMvc.perform(post("/api/v1/teacher/homework-submissions/{id}/grade", 5L)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "totalScore": 92,
                                      "teacherComment": "分析完整"
                                    }
                                    """))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.code").value(0))
                    .andExpect(jsonPath("$.data.graded").value(true))
                    .andExpect(jsonPath("$.data.totalScore").value(92));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void teacherGradeAnswerRejectsSavedSubmission() throws Exception {
        when(homeworkService.gradeAnswer(any(CurrentUser.class), anyLong(),
                any(HomeworkRequests.GradeHomeworkAnswerRequest.class)))
                .thenThrow(new BusinessException(40000, "学生尚未提交作业，不能批改"));

        SecurityContextHolder.getContext().setAuthentication(authenticateTeacher());
        try {
            mockMvc.perform(post("/api/v1/teacher/homework-answers/{id}/grade", 11L)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "score": 8,
                                      "teacherComment": "草稿批改",
                                      "acceptSuggested": false
                                    }
                                    """))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value(40000))
                    .andExpect(jsonPath("$.message").value("学生尚未提交作业，不能批改"));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void teacherCanGetHomeworkSubmissionDetail() throws Exception {
        when(homeworkService.getTeacherSubmissionDetail(any(CurrentUser.class), anyLong())).thenReturn(Map.of(
                "id", 5,
                "homeworkId", 1,
                "className", "SE2026-1",
                "studentUsername", "20260001",
                "studentNo", "20260001",
                "submitStatus", "SUBMITTED"
        ));

        SecurityContextHolder.getContext().setAuthentication(authenticateTeacher());
        try {
            mockMvc.perform(get("/api/v1/teacher/homework-submissions/{id}", 5L))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.code").value(0))
                    .andExpect(jsonPath("$.data.id").value(5))
                    .andExpect(jsonPath("$.data.className").value("SE2026-1"))
                    .andExpect(jsonPath("$.data.studentUsername").value("20260001"))
                    .andExpect(jsonPath("$.data.studentNo").value("20260001"))
                    .andExpect(jsonPath("$.data.submitStatus").value("SUBMITTED"));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void teacherChangesHomeworkStatusWithPostEndpoint() throws Exception {
        when(homeworkService.changeHomeworkStatus(any(CurrentUser.class), anyLong(), any(HomeworkRequests.ChangeHomeworkStatusRequest.class))).thenReturn(Map.of(
                "id", 1,
                "status", "CLOSED"
        ));

        SecurityContextHolder.getContext().setAuthentication(authenticateTeacher());
        try {
            mockMvc.perform(post("/api/v1/teacher/homeworks/{id}/status", 1L)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "status": "CLOSED"
                                    }
                                    """))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.code").value(0))
                    .andExpect(jsonPath("$.data.id").value(1))
                    .andExpect(jsonPath("$.data.status").value("CLOSED"));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void teacherCanAttachQuestionFromBank() throws Exception {
        when(homeworkService.addQuestionFromBank(any(CurrentUser.class), anyLong(), any(HomeworkRequests.AddHomeworkQuestionFromBankRequest.class))).thenReturn(Map.of(
                "id", 11,
                "homeworkId", 1,
                "questionId", 9,
                "sortOrder", 1,
                "questionScore", 10
        ));

        SecurityContextHolder.getContext().setAuthentication(authenticateTeacher());
        try {
            mockMvc.perform(post("/api/v1/teacher/homeworks/{id}/questions/bank", 1L)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "questionId": 9,
                                      "sortOrder": 1,
                                      "questionScore": 10
                                    }
                                    """))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.code").value(0))
                    .andExpect(jsonPath("$.data.id").value(11))
                    .andExpect(jsonPath("$.data.questionId").value(9))
                    .andExpect(jsonPath("$.data.sortOrder").value(1));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void addQuestionFromBankReturns404ForForeignQuestion() throws Exception {
        when(homeworkService.addQuestionFromBank(any(CurrentUser.class), anyLong(), any(HomeworkRequests.AddHomeworkQuestionFromBankRequest.class)))
                .thenThrow(new BusinessException(40400, "题库题目不存在"));

        SecurityContextHolder.getContext().setAuthentication(authenticateTeacher());
        try {
            mockMvc.perform(post("/api/v1/teacher/homeworks/{id}/questions/bank", 1L)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "questionId": 9001,
                                      "sortOrder": 1,
                                      "questionScore": 10
                                    }
                                    """))
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.code").value(40400))
                    .andExpect(jsonPath("$.message").value("题库题目不存在"));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void addQuestionFromBankRejectsMissingQuestionIdWithValidationError() throws Exception {
        SecurityContextHolder.getContext().setAuthentication(authenticateTeacher());
        try {
            mockMvc.perform(post("/api/v1/teacher/homeworks/{id}/questions/bank", 1L)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "sortOrder": 1,
                                      "questionScore": 10
                                    }
                                    """))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value(40000))
                    .andExpect(jsonPath("$.message").isNotEmpty());
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void addQuestionFromBankRejectsQuestionScoreOutOfRange() throws Exception {
        SecurityContextHolder.getContext().setAuthentication(authenticateTeacher());
        try {
            mockMvc.perform(post("/api/v1/teacher/homeworks/{id}/questions/bank", 1L)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "questionId": 9,
                                      "sortOrder": 1,
                                      "questionScore": 0
                                    }
                                    """))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value(40000))
                    .andExpect(jsonPath("$.message").value("分值必须为 1–100 的整数"));

            mockMvc.perform(post("/api/v1/teacher/homeworks/{id}/questions/bank", 1L)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "questionId": 9,
                                      "sortOrder": 1,
                                      "questionScore": 101
                                    }
                                    """))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value(40000))
                    .andExpect(jsonPath("$.message").value("分值必须为 1–100 的整数"));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void addInlineQuestionRejectsNonIntegerQuestionScore() throws Exception {
        SecurityContextHolder.getContext().setAuthentication(authenticateTeacher());
        try {
            mockMvc.perform(post("/api/v1/teacher/homeworks/{id}/questions/inline", 1L)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "type": "SUBJECTIVE",
                                      "stem": "请说明策略模式的价值",
                                      "questionScore": 2.5,
                                      "answerJson": "[\\"参考要点\\"]",
                                      "sortOrder": 2
                                    }
                                    """))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value(40000))
                    .andExpect(jsonPath("$.message").value("分值必须为 1–100 的整数"));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void teacherCanAttachInlineQuestion() throws Exception {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", 12);
        result.put("homeworkId", 1);
        result.put("questionId", null);
        result.put("sortOrder", 2);
        result.put("questionScore", 15);
        when(homeworkService.addInlineQuestion(any(CurrentUser.class), anyLong(), any(HomeworkRequests.SaveHomeworkQuestionRequest.class))).thenReturn(result);

        SecurityContextHolder.getContext().setAuthentication(authenticateTeacher());
        try {
                    mockMvc.perform(post("/api/v1/teacher/homeworks/{id}/questions/inline", 1L)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "type": "SUBJECTIVE",
                                      "stem": "请说明策略模式的价值",
                                      "questionScore": 15,
                                      "answerJson": "[\\"参考要点\\"]",
                                      "scoringConfigJson": "{\\"keywords\\":[{\\"term\\":\\"strategy\\",\\"weight\\":8}],\\"minLength\\":6}",
                                      "sortOrder": 2
                                    }
                                    """))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.code").value(0))
                    .andExpect(jsonPath("$.data.id").value(12))
                    .andExpect(jsonPath("$.data.sortOrder").value(2));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void teacherCanReadHomeworkDetailWithQuestions() throws Exception {
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("id", 1);
        detail.put("title", "分层架构作业");
        detail.put("questions", List.of(Map.of(
                "id", 11,
                "questionId", 9,
                "sortOrder", 1,
                "type", "SINGLE",
                "stem", "题干",
                "score", 10,
                "sourceType", "BANK"
        )));
        when(homeworkService.getTeacherHomeworkDetail(any(CurrentUser.class), anyLong())).thenReturn(detail);

        SecurityContextHolder.getContext().setAuthentication(authenticateTeacher());
        try {
            mockMvc.perform(get("/api/v1/teacher/homeworks/{id}", 1L))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.code").value(0))
                    .andExpect(jsonPath("$.data.questions[0].id").value(11))
                    .andExpect(jsonPath("$.data.questions[0].sourceType").value("BANK"));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void updateHomeworkQuestionRejectsNonIntegerQuestionScore() throws Exception {
        SecurityContextHolder.getContext().setAuthentication(authenticateTeacher());
        try {
            mockMvc.perform(put("/api/v1/teacher/homeworks/{id}/questions/{questionId}", 1L, 11L)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "type": "SINGLE",
                                      "stem": "更新后的题干",
                                      "questionScore": 2.5,
                                      "optionsJson": "[{\\"key\\":\\"A\\",\\"content\\":\\"正确\\"},{\\"key\\":\\"B\\",\\"content\\":\\"错误\\"}]",
                                      "answerJson": "[\\"A\\"]",
                                      "sortOrder": 3
                                    }
                                    """))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value(40000))
                    .andExpect(jsonPath("$.message").value("分值必须为 1–100 的整数"));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void teacherCanUpdateAndDeleteHomeworkQuestion() throws Exception {
        when(homeworkService.updateQuestion(any(CurrentUser.class), anyLong(), anyLong(),
                any(HomeworkRequests.SaveHomeworkQuestionRequest.class))).thenReturn(Map.of(
                "id", 11,
                "sortOrder", 3,
                "stem", "更新后的题干"
        ));
        when(homeworkService.deleteQuestion(any(CurrentUser.class), anyLong(), anyLong()))
                .thenReturn(Map.of("deleted", true, "id", 11));

        SecurityContextHolder.getContext().setAuthentication(authenticateTeacher());
        try {
            mockMvc.perform(put("/api/v1/teacher/homeworks/{id}/questions/{questionId}", 1L, 11L)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "type": "SINGLE",
                                      "stem": "更新后的题干",
                                      "questionScore": 5,
                                      "optionsJson": "[{\\"key\\":\\"A\\",\\"content\\":\\"正确\\"},{\\"key\\":\\"B\\",\\"content\\":\\"错误\\"}]",
                                      "answerJson": "[\\"A\\"]",
                                      "sortOrder": 3
                                    }
                                    """))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.code").value(0))
                    .andExpect(jsonPath("$.data.sortOrder").value(3));

            mockMvc.perform(delete("/api/v1/teacher/homeworks/{id}/questions/{questionId}", 1L, 11L))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.deleted").value(true));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void teacherCanGradeSingleHomeworkAnswer() throws Exception {
        when(homeworkService.gradeAnswer(any(CurrentUser.class), anyLong(), any(HomeworkRequests.GradeHomeworkAnswerRequest.class))).thenReturn(Map.of(
                "answerId", 21,
                "score", 12,
                "acceptedAutoScore", true
        ));

        SecurityContextHolder.getContext().setAuthentication(authenticateTeacher());
        try {
            mockMvc.perform(post("/api/v1/teacher/homework-answers/{id}/grade", 21L)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "score": 12,
                                      "teacherComment": "采纳推荐分",
                                      "acceptSuggested": true
                                    }
                                    """))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.code").value(0))
                    .andExpect(jsonPath("$.data.answerId").value(21))
                    .andExpect(jsonPath("$.data.score").value(12))
                    .andExpect(jsonPath("$.data.acceptedAutoScore").value(true));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void teacherCanReturnHomeworkSubmission() throws Exception {
        when(homeworkService.returnHomeworkSubmission(any(CurrentUser.class), anyLong())).thenReturn(Map.of(
                "submissionId", 5,
                "status", "SAVED",
                "homeworkId", 1,
                "studentId", 2
        ));

        SecurityContextHolder.getContext().setAuthentication(authenticateTeacher());
        try {
            mockMvc.perform(post("/api/v1/teacher/homework-submissions/{id}/return", 5L))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.code").value(0))
                    .andExpect(jsonPath("$.data.submissionId").value(5))
                    .andExpect(jsonPath("$.data.status").value("SAVED"))
                    .andExpect(jsonPath("$.data.homeworkId").value(1))
                    .andExpect(jsonPath("$.data.studentId").value(2));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void studentCannotReturnHomeworkSubmission() throws Exception {
        SecurityContextHolder.getContext().setAuthentication(authenticateStudent());
        try {
            mockMvc.perform(post("/api/v1/teacher/homework-submissions/{id}/return", 5L))
                    .andExpect(status().isForbidden());
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void returningNonReturnableSubmissionReturns400Message() throws Exception {
        when(homeworkService.returnHomeworkSubmission(any(CurrentUser.class), anyLong()))
                .thenThrow(new BusinessException(40000, "仅已提交或已批改的作业可打回"));

        SecurityContextHolder.getContext().setAuthentication(authenticateTeacher());
        try {
            mockMvc.perform(post("/api/v1/teacher/homework-submissions/{id}/return", 5L))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value(40000))
                    .andExpect(jsonPath("$.message").value("仅已提交或已批改的作业可打回"));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    private UsernamePasswordAuthenticationToken authenticateTeacher() {
        CurrentUser currentUser = new CurrentUser(1L, "t9001", "演示教师", UserRole.TEACHER);
        return new UsernamePasswordAuthenticationToken(
                currentUser,
                null,
                List.of(new SimpleGrantedAuthority("ROLE_TEACHER"))
        );
    }

    private UsernamePasswordAuthenticationToken authenticateStudent() {
        CurrentUser currentUser = new CurrentUser(2L, "20260001", "演示学生", UserRole.STUDENT);
        return new UsernamePasswordAuthenticationToken(
                currentUser,
                null,
                List.of(new SimpleGrantedAuthority("ROLE_STUDENT"))
        );
    }
}
