package com.opencode.teachingplatform.survey;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.common.api.ListQuery;
import com.opencode.teachingplatform.common.api.PagedResult;
import com.opencode.teachingplatform.survey.dto.LibraryQuestionItem;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.QuestionInput;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import com.opencode.teachingplatform.survey.entity.SurveyQuestionLibrary;
import com.opencode.teachingplatform.survey.service.SurveyAccessService;
import com.opencode.teachingplatform.survey.service.SurveyJsonSupport;
import com.opencode.teachingplatform.survey.service.SurveyQuestionLibraryService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** 快照隔离：库题编辑与删除都不改变已选入问卷的题目与来源标记。 */
@ExtendWith(MockitoExtension.class)
class SurveyQuestionLibraryServiceTests {

    private static final CurrentUser TEACHER =
            new CurrentUser(1L, "t9001", "教师", UserRole.TEACHER, 1L, "session");

    @Mock
    private com.opencode.teachingplatform.survey.repository.SurveyQuestionLibraryRepository repository;
    @Mock
    private SurveyAccessService accessService;

    @Test
    void libraryEditAndDeleteDoNotMutateSurveyQuestions() {
        SurveyJsonSupport jsonSupport = new SurveyJsonSupport(new ObjectMapper());
        SurveyQuestionLibraryService service =
                new SurveyQuestionLibraryService(repository, accessService, jsonSupport);

        SurveyQuestionLibrary library = new SurveyQuestionLibrary();
        ReflectionTestUtils.setField(library, "id", 7L);
        library.setSchoolId(1L);
        library.setOwnerId(1L);
        library.setType("SINGLE");
        library.setStem("原始题干");
        library.setOptionsJson(jsonSupport.write(List.of(
                new com.opencode.teachingplatform.survey.dto.SurveyQuestionOption("A", "甲"),
                new com.opencode.teachingplatform.survey.dto.SurveyQuestionOption("B", "乙"))));
        library.setOptionScoresJson(jsonSupport.write(Map.of("A", 5, "B", 1)));
        library.setScoringMode("LIKERT");
        library.setDimensionHint("R");
        when(repository.findByIdAndSchoolId(7L, 1L)).thenReturn(java.util.Optional.of(library));

        QuestionInput snapshot = service.snapshot(7L, 1L, 1L);
        assertThat(snapshot.sourceQuestionId()).isEqualTo(7L);
        assertThat(snapshot.stem()).isEqualTo("原始题干");
        assertThat(snapshot.type()).isEqualTo("SINGLE");
        assertThat(snapshot.optionScores()).containsEntry("A", 5);
        assertThat(snapshot.dimensionCode()).isEqualTo("R");

        SurveyQuestion question = new SurveyQuestion();
        question.setSourceQuestionId(snapshot.sourceQuestionId());
        question.setType(snapshot.type());
        question.setStem(snapshot.stem());
        question.setOptionsJson(jsonSupport.serializeOptions(snapshot.options()));
        question.setOptionScoresJson(jsonSupport.write(snapshot.optionScores()));
        question.setScoringMode(snapshot.scoringMode());
        question.setDimensionCode(snapshot.dimensionCode());

        // 模拟题库被编辑后被删除：问卷题与快照值均不回写。
        library.setStem("修改后的题干");
        library.setOptionsJson(jsonSupport.write(List.of(
                new com.opencode.teachingplatform.survey.dto.SurveyQuestionOption("C", "丙"))));
        library.setOptionScoresJson(jsonSupport.write(Map.of("C", 9)));
        when(accessService.requireLibraryOwner(TEACHER, 7L)).thenReturn(library);
        service.delete(TEACHER, 7L);
        verify(repository).delete(library);

        assertThat(question.getStem()).isEqualTo("原始题干");
        assertThat(jsonSupport.options(question.getOptionsJson())).extracting("key")
                .containsExactly("A", "B");
        assertThat(jsonSupport.optionScores(question.getOptionScoresJson())).containsEntry("A", 5);
        assertThat(question.getSourceQuestionId()).isEqualTo(7L);
        assertThat(snapshot.stem()).isEqualTo("原始题干");
    }

    @Test
    void listReturnsPagedResultForApiLayer() {
        SurveyJsonSupport jsonSupport = new SurveyJsonSupport(new ObjectMapper());
        SurveyQuestionLibraryService service =
                new SurveyQuestionLibraryService(repository, accessService, jsonSupport);
        when(repository.findBySchoolIdAndOwnerIdOrderByIdDesc(1L, 1L)).thenReturn(List.of(
                libraryQuestion(3L, "丙题"), libraryQuestion(2L, "乙题"), libraryQuestion(1L, "甲题")));

        PagedResult<LibraryQuestionItem> page = service.list(
                TEACHER, ListQuery.of(2, 2, null, null), "题", null);

        assertThat(page.total()).isEqualTo(3);
        assertThat(page.items()).extracting("id").containsExactly(1L);
    }

    private SurveyQuestionLibrary libraryQuestion(long id, String stem) {
        SurveyQuestionLibrary question = new SurveyQuestionLibrary();
        ReflectionTestUtils.setField(question, "id", id);
        question.setSchoolId(1L);
        question.setOwnerId(1L);
        question.setType("SINGLE");
        question.setStem(stem);
        question.setOptionsJson("[]");
        question.setOptionScoresJson("{}");
        question.setScoringMode("NONE");
        return question;
    }
}
