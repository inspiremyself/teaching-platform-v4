package com.opencode.teachingplatform.survey;

import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.auth.entity.SysUser;
import com.opencode.teachingplatform.auth.repository.SysUserRepository;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.survey.entity.SurveyResponse;
import com.opencode.teachingplatform.survey.enums.ResponseStatus;
import com.opencode.teachingplatform.survey.repository.SurveyAnswerRepository;
import com.opencode.teachingplatform.survey.repository.SurveyQuestionRepository;
import com.opencode.teachingplatform.survey.repository.SurveyRepository;
import com.opencode.teachingplatform.survey.repository.SurveyResponseRepository;
import com.opencode.teachingplatform.survey.service.SurveyAccessService;
import com.opencode.teachingplatform.survey.service.SurveyJsonSupport;
import com.opencode.teachingplatform.survey.service.SurveyResponseService;
import com.opencode.teachingplatform.survey.service.SurveyTargetService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.OffsetDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** 教师答卷明细的学生姓名解析：按 studentUserId 一次批量查询。 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class SurveyResponseServiceTests {

    private static final CurrentUser TEACHER =
            new CurrentUser(1L, "t9001", "教师", UserRole.TEACHER, 1L, "session");

    @Mock private SurveyRepository surveyRepository;
    @Mock private SurveyQuestionRepository questionRepository;
    @Mock private SurveyResponseRepository responseRepository;
    @Mock private SurveyAnswerRepository answerRepository;
    @Mock private SurveyTargetService targetService;
    @Mock private SurveyAccessService accessService;
    @Mock private SurveyJsonSupport jsonSupport;
    @Mock private SysUserRepository sysUserRepository;

    @InjectMocks
    private SurveyResponseService service;

    @Test
    void listResponsesResolvesStudentNamesInSingleBatch() {
        SurveyResponse r1 = response(11L, "20260001", 2L);
        SurveyResponse r2 = response(12L, "20260002", 3L);
        when(responseRepository.findBySurveyId(10L)).thenReturn(List.of(r1, r2));
        when(answerRepository.findByResponseId(anyLong())).thenReturn(List.of());
        when(sysUserRepository.findAllById(any())).thenReturn(List.of(user(2L, "张小明"), user(3L, "李小红")));

        var items = service.listResponses(TEACHER, 10L);

        assertThat(items).hasSize(2);
        assertThat(items.get(0).studentName()).isEqualTo("张小明");
        assertThat(items.get(1).studentName()).isEqualTo("李小红");
        verify(sysUserRepository, times(1)).findAllById(any());
    }

    @Test
    void listResponsesFallsBackToStudentNoWhenUserMissing() {
        SurveyResponse r1 = response(13L, "20260009", 99L);
        when(responseRepository.findBySurveyId(10L)).thenReturn(List.of(r1));
        when(answerRepository.findByResponseId(anyLong())).thenReturn(List.of());
        when(sysUserRepository.findAllById(any())).thenReturn(List.of());

        var items = service.listResponses(TEACHER, 10L);

        assertThat(items).hasSize(1);
        assertThat(items.get(0).studentName()).isEqualTo("20260009");
    }

    private SurveyResponse response(long id, String studentNo, long studentUserId) {
        SurveyResponse row = new SurveyResponse();
        ReflectionTestUtils.setField(row, "id", id);
        row.setSurveyId(10L);
        row.setStudentNo(studentNo);
        ReflectionTestUtils.setField(row, "studentUserId", studentUserId);
        row.setStatus(ResponseStatus.SUBMITTED);
        row.setSubmittedAt(OffsetDateTime.parse("2026-12-07T10:00:00Z"));
        return row;
    }

    private SysUser user(long id, String displayName) {
        SysUser user = new SysUser();
        ReflectionTestUtils.setField(user, "id", id);
        user.setUsername("u" + id);
        user.setDisplayName(displayName);
        return user;
    }
}
