package com.opencode.teachingplatform.survey;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.survey.dto.QuestionStat;
import com.opencode.teachingplatform.survey.dto.SurveyResultView;
import com.opencode.teachingplatform.survey.entity.Survey;
import com.opencode.teachingplatform.survey.entity.SurveyAnswer;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import com.opencode.teachingplatform.survey.entity.SurveyResponse;
import com.opencode.teachingplatform.survey.enums.ResponseStatus;
import com.opencode.teachingplatform.survey.enums.SurveyStatus;
import com.opencode.teachingplatform.survey.service.MultiChoiceStatStrategy;
import com.opencode.teachingplatform.survey.service.SingleChoiceStatStrategy;
import com.opencode.teachingplatform.survey.service.SurveyJsonSupport;
import com.opencode.teachingplatform.survey.service.SurveyStatsService;
import com.opencode.teachingplatform.survey.service.TextStatStrategy;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** 描述统计：无效卷排除、维度均分按已作答题目数、三策略精确分发。 */
class SurveyStatsServiceTests {

    private final SurveyJsonSupport jsonSupport = new SurveyJsonSupport(new ObjectMapper());
    private final SurveyStatsService service = new SurveyStatsService(
            List.of(new SingleChoiceStatStrategy(jsonSupport),
                    new MultiChoiceStatStrategy(jsonSupport),
                    new TextStatStrategy()),
            jsonSupport);

    @Test
    void statsExcludeInvalidAndComputeDimensionMeans() {
        Survey survey = new Survey();
        ReflectionTestUtils.setField(survey, "id", 10L);
        survey.setTitle("统计测试");
        survey.setStatus(SurveyStatus.PUBLISHED);
        survey.setDimensionsJson(jsonSupport.write(List.of(
                new com.opencode.teachingplatform.survey.dto.SurveyDimension("R", "反思"))));
        SurveyQuestion first = choiceQuestion(1, "Q1", "R");
        SurveyQuestion second = choiceQuestion(2, "Q2", "R");
        List<SurveyQuestion> questions = List.of(first, second);

        List<SurveyStatsService.AnsweredResponse> responses = List.of(
                answered(11, "S1", true, Map.of(1L, List.of("A"), 2L, List.of("A"))),
                answered(12, "S2", false, Map.of(1L, List.of("B"), 2L, List.of("B"))),
                answered(13, "S3", true, Map.of(1L, List.of("A"))));

        SurveyResultView result = service.buildResult(survey, questions, responses, null, 0);
        assertThat(result.responseCount()).isEqualTo(3);
        assertThat(result.validCount()).isEqualTo(2);
        assertThat(result.invalidCount()).isEqualTo(1);
        assertThat(result.effectiveRate()).isEqualTo(66.67);
        assertThat(result.invalidResponses()).hasSize(1);
        assertThat(result.invalidResponses().getFirst().studentNo()).isEqualTo("S2");

        QuestionStat stat = result.questionStats().stream()
                .filter(item -> item.questionId().equals(1L)).findFirst().orElseThrow();
        assertThat(stat.optionCounts()).containsEntry("A", 2).containsEntry("B", 0);
        assertThat(stat.totalAnswers()).isEqualTo(2);
        assertThat(result.dimensionStats()).singleElement().satisfies(dimension -> {
            assertThat(dimension.code()).isEqualTo("R");
            assertThat(dimension.mean()).isEqualTo(5.0);
            assertThat(dimension.answeredCount()).isEqualTo(3);
            assertThat(dimension.expectedCount()).isEqualTo(4);
        });

        String csv = new String(service.exportCsv(survey, questions, responses).bytes(),
                StandardCharsets.UTF_8);
        assertThat(csv).startsWith("\uFEFF学号,提交时间,有效标记");
        assertThat(csv).contains("S1", "S3").doesNotContain("S2");
    }

    @Test
    void statStrategiesDispatchByQuestionType() {
        assertThat(List.of("SINGLE", "MULTI", "TEXT"))
                .containsExactlyInAnyOrderElementsOf(List.of(
                        new SingleChoiceStatStrategy(jsonSupport).questionType(),
                        new MultiChoiceStatStrategy(jsonSupport).questionType(),
                        new TextStatStrategy().questionType()));
        Survey survey = new Survey();
        ReflectionTestUtils.setField(survey, "id", 10L);
        survey.setStatus(SurveyStatus.PUBLISHED);
        SurveyQuestion unknown = choiceQuestion(9, "未知题型", "D");
        unknown.setType("RANKING");
        assertThatThrownBy(() -> service.buildResult(
                survey, List.of(unknown), List.of(), null, 0))
                .isInstanceOf(BusinessException.class)
                .extracting("code").isEqualTo(40000);
    }

    private SurveyQuestion choiceQuestion(long id, String stem, String dimension) {
        SurveyQuestion question = new SurveyQuestion();
        ReflectionTestUtils.setField(question, "id", id);
        question.setType("SINGLE");
        question.setStem(stem);
        question.setDimensionCode(dimension);
        question.setOptionsJson(jsonSupport.write(List.of(
                new com.opencode.teachingplatform.survey.dto.SurveyQuestionOption("A", "高"),
                new com.opencode.teachingplatform.survey.dto.SurveyQuestionOption("B", "低"))));
        question.setOptionScoresJson(jsonSupport.write(Map.of("A", 5, "B", 1)));
        return question;
    }

    private SurveyStatsService.AnsweredResponse answered(long id, String studentNo, boolean valid,
                                                         Map<Long, List<String>> answers) {
        SurveyResponse response = new SurveyResponse();
        ReflectionTestUtils.setField(response, "id", id);
        response.setSurveyId(10L);
        response.setStudentNo(studentNo);
        response.setStatus(ResponseStatus.SUBMITTED);
        response.setValid(valid);
        response.setSubmittedAt(OffsetDateTime.parse("2026-12-07T10:00:00Z"));
        List<SurveyAnswer> rows = answers.entrySet().stream().map(entry -> {
            SurveyAnswer answer = new SurveyAnswer();
            answer.setResponseId(id);
            answer.setQuestionId(entry.getKey());
            answer.setOptionKeysJson(jsonSupport.write(entry.getValue()));
            return answer;
        }).toList();
        return new SurveyStatsService.AnsweredResponse(response, rows);
    }
}
