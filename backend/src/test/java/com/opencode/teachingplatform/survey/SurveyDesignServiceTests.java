package com.opencode.teachingplatform.survey;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.OptionInput;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.QuestionInput;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.SectionInput;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.TargetInput;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.UpdateSurveyRequest;
import com.opencode.teachingplatform.survey.entity.Survey;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import com.opencode.teachingplatform.survey.entity.SurveySection;
import com.opencode.teachingplatform.survey.enums.SurveyStatus;
import com.opencode.teachingplatform.survey.repository.SurveyQuestionRepository;
import com.opencode.teachingplatform.survey.repository.SurveySectionRepository;
import com.opencode.teachingplatform.survey.service.SurveyAccessService;
import com.opencode.teachingplatform.survey.service.SurveyDesignService;
import com.opencode.teachingplatform.survey.service.SurveyJsonSupport;
import com.opencode.teachingplatform.survey.service.SurveyQuestionLibraryService;
import com.opencode.teachingplatform.survey.service.SurveyTargetService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** 设计保存：矩阵必答/多选校验、整组替换、有答卷只读。 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class SurveyDesignServiceTests {

    private static final CurrentUser TEACHER =
            new CurrentUser(1L, "t9001", "教师", UserRole.TEACHER, 1L, "session");

    @Mock
    private SurveySectionRepository sectionRepository;
    @Mock
    private SurveyQuestionRepository questionRepository;
    @Mock
    private SurveyAccessService accessService;
    @Mock
    private SurveyTargetService targetService;
    @Mock
    private SurveyQuestionLibraryService libraryService;

    private SurveyJsonSupport jsonSupport;
    private SurveyDesignService service;

    @BeforeEach
    void setUp() {
        jsonSupport = new SurveyJsonSupport(new ObjectMapper());
        service = new SurveyDesignService(sectionRepository, questionRepository,
                accessService, targetService, libraryService, jsonSupport);
        when(accessService.requireTeacherOwner(TEACHER, 10L)).thenReturn(survey());
        when(sectionRepository.save(any(SurveySection.class))).thenAnswer(invocation -> {
            SurveySection section = invocation.getArgument(0);
            ReflectionTestUtils.setField(section, "id", 100L);
            return section;
        });
        when(questionRepository.save(any(SurveyQuestion.class))).thenAnswer(invocation -> {
            SurveyQuestion question = invocation.getArgument(0);
            ReflectionTestUtils.setField(question, "id", 200L);
            return question;
        });
    }

    @Test
    void saveDesignValidatesMatrixRequiredAndMultiSelect() {
        service.saveDesign(TEACHER, 10L,
                request(List.of(section("MATRIX", question("SINGLE", 1, false)))));
        ArgumentCaptor<SurveyQuestion> captor = ArgumentCaptor.forClass(SurveyQuestion.class);
        verify(questionRepository).save(captor.capture());
        assertThat(captor.getValue().getRequired()).isTrue();

        assertThatThrownBy(() -> service.saveDesign(TEACHER, 10L,
                request(List.of(section("LIST", question("MULTI", 5, false))))))
                .isInstanceOf(BusinessException.class).extracting("code").isEqualTo(40000);

        QuestionInput badExclusive = new QuestionInput(null, "MULTI", "题2",
                List.of(new OptionInput("A", "甲"), new OptionInput("B", "乙")),
                2, "Z", true, "NONE", Map.of());
        assertThatThrownBy(() -> service.saveDesign(TEACHER, 10L,
                request(List.of(new SectionInput("章节", "", "LIST", List.of(badExclusive))))))
                .isInstanceOf(BusinessException.class).extracting("code").isEqualTo(40000);
    }

    @Test
    void saveDesignReplacesRowsInOneTransaction() {
        doThrow(new BusinessException(40000, "目标无效"))
                .when(targetService).parseAndValidate(any(), any());

        assertThatThrownBy(() -> service.saveDesign(TEACHER, 10L,
                request(List.of(section("LIST", question("SINGLE", 1, true))))))
                .isInstanceOf(BusinessException.class).extracting("code").isEqualTo(40000);
        verify(questionRepository, never()).deleteBySurveyId(anyLong());
        verify(sectionRepository, never()).deleteBySurveyId(anyLong());
        verify(sectionRepository, never()).save(any(SurveySection.class));

        org.mockito.Mockito.doNothing().when(targetService).parseAndValidate(any(), any());
        service.saveDesign(TEACHER, 10L, request(List.of(section("LIST", question("SINGLE", 1, true)))));
        verify(questionRepository).deleteBySurveyId(10L);
        verify(sectionRepository).deleteBySurveyId(10L);
        verify(targetService).replaceTargets(any(), org.mockito.ArgumentMatchers.eq(10L), any());
    }

    @Test
    void saveDesignRejectedOnceAnswersExist() {
        doThrow(new BusinessException(40000, "已有答卷，问卷设计只读"))
                .when(targetService).assertTargetsEditable(10L);

        assertThatThrownBy(() -> service.saveDesign(TEACHER, 10L,
                request(List.of(section("LIST", question("SINGLE", 1, true))))))
                .isInstanceOf(BusinessException.class)
                .satisfies(exception -> {
                    BusinessException business = (BusinessException) exception;
                    assertThat(business.getCode()).isEqualTo(40000);
                    assertThat(business.getMessage()).isEqualTo("已有答卷，问卷设计只读");
                });
        assertThatThrownBy(() -> service.assertDesignEditable(10L))
                .isInstanceOf(BusinessException.class).extracting("code").isEqualTo(40000);
        verify(questionRepository, never()).deleteBySurveyId(anyLong());

        org.mockito.Mockito.doNothing().when(targetService).assertTargetsEditable(10L);
        service.saveDesign(TEACHER, 10L, request(List.of(section("LIST", question("SINGLE", 1, true)))));
        verify(questionRepository).deleteBySurveyId(10L);
    }

    @Test
    void publishedSurveyFreezesQuestionStructure() {
        Survey published = survey();
        published.setStatus(SurveyStatus.PUBLISHED);
        when(accessService.requireTeacherOwner(TEACHER, 10L)).thenReturn(published);
        SurveySection section = new SurveySection();
        ReflectionTestUtils.setField(section, "id", 100L);
        section.setTitle("章节");
        section.setRenderMode("LIST");
        SurveyQuestion question = new SurveyQuestion();
        ReflectionTestUtils.setField(question, "id", 200L);
        question.setSectionId(100L);
        question.setType("SINGLE");
        question.setStem("题干");
        question.setRequired(true);
        question.setOptionsJson(jsonSupport.serializeOptions(List.of(
                new OptionInput("A", "甲"), new OptionInput("B", "乙"))));
        question.setScoringMode("NONE");
        question.setOptionScoresJson(jsonSupport.write(Map.of("A", 5, "B", 1)));
        when(sectionRepository.findBySurveyIdOrderBySortOrderAscIdAsc(10L)).thenReturn(List.of(section));
        when(questionRepository.findBySurveyIdOrderBySortOrderAscIdAsc(10L)).thenReturn(List.of(question));

        SectionInput changed = section("MATRIX", question("SINGLE", 1, true));
        assertThatThrownBy(() -> service.saveDesign(TEACHER, 10L, request(List.of(changed))))
                .isInstanceOf(BusinessException.class)
                .satisfies(exception -> {
                    BusinessException business = (BusinessException) exception;
                    assertThat(business.getCode()).isEqualTo(40000);
                    assertThat(business.getMessage()).isEqualTo("问卷已发布，题目结构不可修改");
                });
        verify(questionRepository, never()).deleteBySurveyId(10L);
    }

    private Survey survey() {
        Survey survey = new Survey();
        ReflectionTestUtils.setField(survey, "id", 10L);
        survey.setSchoolId(1L);
        survey.setCreatedBy(1L);
        survey.setTitle("问卷");
        return survey;
    }

    private UpdateSurveyRequest request(List<SectionInput> sections) {
        return new UpdateSurveyRequest("问卷", "", null, null,
                sections, List.of(new TargetInput("CLASS", 11L)), null, List.of());
    }

    private SectionInput section(String renderMode, QuestionInput question) {
        return new SectionInput("章节", "", renderMode, List.of(question));
    }

    private QuestionInput question(String type, int maxSelect, boolean required) {
        return new QuestionInput(null, type, "题干",
                List.of(new OptionInput("A", "甲"), new OptionInput("B", "乙")),
                maxSelect, "A", required, "NONE", Map.of("A", 5, "B", 1));
    }
}
