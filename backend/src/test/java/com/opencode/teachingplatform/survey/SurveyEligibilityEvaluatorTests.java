package com.opencode.teachingplatform.survey;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.opencode.teachingplatform.survey.entity.Survey;
import com.opencode.teachingplatform.survey.entity.SurveyAnswer;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import com.opencode.teachingplatform.survey.entity.SurveyResponse;
import com.opencode.teachingplatform.survey.enums.SurveyTypeCodes;
import com.opencode.teachingplatform.survey.service.SurveyEligibilityEvaluator;
import com.opencode.teachingplatform.survey.service.SurveyJsonSupport;
import com.opencode.teachingplatform.survey.service.SurveyStatsService;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** 质量核查题判定：六条 reason 逐字匹配，三口径守恒。 */
class SurveyEligibilityEvaluatorTests {

    private final SurveyJsonSupport jsonSupport = new SurveyJsonSupport(new ObjectMapper());
    private final SurveyEligibilityEvaluator evaluator = new SurveyEligibilityEvaluator(jsonSupport);

    private Survey surveyWithConfig(Long questionId, String validKeysJson) {
        Survey survey = new Survey();
        survey.setScreeningQuestionId(questionId);
        survey.setScreeningValidOptionKeysJson(validKeysJson);
        return survey;
    }

    private SurveyQuestion singleQuestion(Long id) {
        SurveyQuestion question = new SurveyQuestion();
        ReflectionTestUtils.setField(question, "id", id);
        question.setType(SurveyTypeCodes.SINGLE);
        return question;
    }

    private SurveyStatsService.AnsweredResponse answered(Long questionId, List<String> keys) {
        SurveyResponse response = new SurveyResponse();
        SurveyAnswer answer = new SurveyAnswer();
        answer.setQuestionId(questionId);
        answer.setOptionKeysJson(jsonSupport.write(keys));
        return new SurveyStatsService.AnsweredResponse(response, List.of(answer));
    }

    @Test
    void evaluateHitValidOption() {
        Survey survey = surveyWithConfig(1L, "[\"C\"]");
        var result = evaluator.evaluate(survey, List.of(singleQuestion(1L)), answered(1L, List.of("C")));
        assertThat(result.valid()).isTrue();
        assertThat(result.reason()).isEqualTo(SurveyEligibilityEvaluator.REASON_HIT);
    }

    @Test
    void evaluateUnanswered() {
        Survey survey = surveyWithConfig(1L, "[\"C\"]");
        var result = evaluator.evaluate(survey, List.of(singleQuestion(1L)),
                new SurveyStatsService.AnsweredResponse(new SurveyResponse(), List.of()));
        assertThat(result.valid()).isFalse();
        assertThat(result.reason()).isEqualTo(SurveyEligibilityEvaluator.REASON_UNANSWERED);
    }

    @Test
    void evaluateMultiSelect() {
        Survey survey = surveyWithConfig(1L, "[\"C\"]");
        var result = evaluator.evaluate(survey, List.of(singleQuestion(1L)),
                answered(1L, List.of("C", "D")));
        assertThat(result.valid()).isFalse();
        assertThat(result.reason()).isEqualTo(SurveyEligibilityEvaluator.REASON_MULTI);
    }

    @Test
    void evaluateQuestionDeleted() {
        Survey survey = surveyWithConfig(1L, "[\"C\"]");
        var result = evaluator.evaluate(survey, List.of(singleQuestion(2L)), answered(1L, List.of("C")));
        assertThat(result.valid()).isFalse();
        assertThat(result.reason()).isEqualTo(SurveyEligibilityEvaluator.REASON_DELETED);
    }

    @Test
    void evaluateOptionMismatch() {
        Survey survey = surveyWithConfig(1L, "[\"C\"]");
        var result = evaluator.evaluate(survey, List.of(singleQuestion(1L)), answered(1L, List.of("A")));
        assertThat(result.valid()).isFalse();
        assertThat(result.reason()).isEqualTo(SurveyEligibilityEvaluator.REASON_MISMATCH);
    }

    @Test
    void evaluateUnconfigured() {
        Survey survey = surveyWithConfig(null, null);
        var result = evaluator.evaluate(survey, List.of(singleQuestion(1L)), answered(1L, List.of("C")));
        assertThat(result.valid()).isFalse();
        assertThat(result.reason()).isEqualTo(SurveyEligibilityEvaluator.REASON_UNCONFIGURED);
        assertThat(evaluator.isConfigured(survey)).isFalse();
    }

    @Test
    void filterKeepsAllEqualsValidPlusInvalid() {
        Survey survey = surveyWithConfig(1L, "[\"C\"]");
        List<SurveyQuestion> questions = List.of(singleQuestion(1L));
        List<SurveyStatsService.AnsweredResponse> all = List.of(
                answered(1L, List.of("C")), answered(1L, List.of("A")), answered(1L, List.of("C", "A")));
        assertThat(evaluator.filter(survey, questions, all, "ALL")).hasSize(3);
        assertThat(evaluator.filter(survey, questions, all, "VALID")).hasSize(1);
        assertThat(evaluator.filter(survey, questions, all, "INVALID")).hasSize(2);
    }
}
