package com.opencode.teachingplatform.survey;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.ValidationRuleInput;
import com.opencode.teachingplatform.survey.entity.Survey;
import com.opencode.teachingplatform.survey.entity.SurveyAnswer;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import com.opencode.teachingplatform.survey.service.ConsistencyValidationRule;
import com.opencode.teachingplatform.survey.service.RequiredOptionValidationRule;
import com.opencode.teachingplatform.survey.service.StraightLineValidationRule;
import com.opencode.teachingplatform.survey.service.SurveyJsonSupport;
import com.opencode.teachingplatform.survey.service.SurveyValidationService;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** 三规则注册表：命中只标无效；引用题被删的规则失效并计数。 */
class SurveyValidationRuleTests {

    private final SurveyJsonSupport jsonSupport = new SurveyJsonSupport(new ObjectMapper());
    private final SurveyValidationService service = new SurveyValidationService(jsonSupport, List.of(
            new RequiredOptionValidationRule(),
            new StraightLineValidationRule(),
            new ConsistencyValidationRule()));

    @Test
    void threeRulesMarkResponsesInvalid() {
        List<ValidationRuleInput> rules = List.of(
                new ValidationRuleInput("REQUIRED_OPTION", 1L, "C", null, null, null),
                new ValidationRuleInput("STRAIGHT_LINE", null, null, 3, null, null),
                new ValidationRuleInput("CONSISTENCY", 2L, "A", null, 3L, "B"));
        Survey survey = survey(jsonSupport.write(rules));
        List<SurveyQuestion> questions = List.of(question(1), question(2), question(3));

        SurveyValidationService.ValidationOutcome straightAndMissingRequired = service.evaluate(
                survey, questions, answers(Map.of(
                        1L, List.of("A"), 2L, List.of("A"), 3L, List.of("A"))));
        assertThat(straightAndMissingRequired.valid()).isFalse();
        assertThat(straightAndMissingRequired.reasons())
                .contains("REQUIRED_OPTION", "STRAIGHT_LINE")
                .doesNotContain("CONSISTENCY");

        SurveyValidationService.ValidationOutcome contradiction = service.evaluate(
                survey, questions, answers(Map.of(
                        1L, List.of("C"), 2L, List.of("A"), 3L, List.of("B"))));
        assertThat(contradiction.valid()).isFalse();
        assertThat(contradiction.reasons()).containsExactly("CONSISTENCY");

        SurveyValidationService.ValidationOutcome consistent = service.evaluate(
                survey, questions, answers(Map.of(
                        1L, List.of("C"), 2L, List.of("B"), 3L, List.of("B"))));
        assertThat(consistent.valid()).isTrue();
        assertThat(consistent.reasons()).isEmpty();

        Survey staleSurvey = survey(jsonSupport.write(List.of(
                new ValidationRuleInput("REQUIRED_OPTION", 999L, "C", null, null, null))));
        SurveyValidationService.ValidationOutcome stale = service.evaluate(
                staleSurvey, questions, answers(Map.of(1L, List.of("A"))));
        assertThat(stale.valid()).isTrue();
        assertThat(stale.disabledRuleCount()).isEqualTo(1);
        assertThat(service.countDisabledRules(staleSurvey, questions)).isEqualTo(1);
    }

    private Survey survey(String rulesJson) {
        Survey survey = new Survey();
        ReflectionTestUtils.setField(survey, "id", 10L);
        survey.setValidationRulesJson(rulesJson);
        return survey;
    }

    private SurveyQuestion question(long id) {
        SurveyQuestion question = new SurveyQuestion();
        ReflectionTestUtils.setField(question, "id", id);
        question.setType("SINGLE");
        return question;
    }

    private List<SurveyAnswer> answers(Map<Long, List<String>> values) {
        return values.entrySet().stream().map(entry -> {
            SurveyAnswer answer = new SurveyAnswer();
            answer.setQuestionId(entry.getKey());
            answer.setOptionKeysJson(jsonSupport.write(entry.getValue()));
            return answer;
        }).toList();
    }
}
