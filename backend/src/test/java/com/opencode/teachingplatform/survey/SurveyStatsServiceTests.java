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
import com.opencode.teachingplatform.survey.service.SurveyEligibilityEvaluator;
import com.opencode.teachingplatform.survey.service.SurveyJsonSupport;
import com.opencode.teachingplatform.survey.service.SurveyStatsService;
import com.opencode.teachingplatform.survey.service.TextStatStrategy;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** 描述统计：频次/提及率、交叉表、文本原话与三策略精确分发。 */
class SurveyStatsServiceTests {

    private final SurveyJsonSupport jsonSupport = new SurveyJsonSupport(new ObjectMapper());
    private final SurveyEligibilityEvaluator eligibilityEvaluator = new SurveyEligibilityEvaluator(jsonSupport);
    private final SurveyStatsService service = new SurveyStatsService(
            List.of(new SingleChoiceStatStrategy(jsonSupport),
                    new MultiChoiceStatStrategy(jsonSupport),
                    new TextStatStrategy()),
            jsonSupport, eligibilityEvaluator);

    @Test
    void statsComputeFrequencyCrossTabsAndTextAnswers() {
        Survey survey = new Survey();
        ReflectionTestUtils.setField(survey, "id", 10L);
        survey.setTitle("统计测试");
        survey.setStatus(SurveyStatus.PUBLISHED);
        SurveyQuestion first = choiceQuestion(1, "Q1");
        SurveyQuestion second = choiceQuestion(2, "Q2");
        SurveyQuestion text = textQuestion(3, "Q3");
        List<SurveyQuestion> questions = List.of(first, second, text);

        List<SurveyStatsService.AnsweredResponse> responses = List.of(
                answered(11, "S1", Map.of(1L, List.of("A"), 2L, List.of("A")),
                        Map.of(3L, "很好")),
                answered(12, "S2", Map.of(1L, List.of("B"), 2L, List.of("B")),
                        Map.of(3L, "一般")),
                answered(13, "S3", Map.of(1L, List.of("A")), Map.of()));

        SurveyResultView result = service.buildResult(survey, questions, responses, 1L);
        assertThat(result.responseCount()).isEqualTo(3);

        QuestionStat stat = result.questionStats().stream()
                .filter(item -> item.questionId().equals(1L)).findFirst().orElseThrow();
        assertThat(stat.optionCounts()).containsEntry("A", 2).containsEntry("B", 1);
        assertThat(stat.totalAnswers()).isEqualTo(3);
        assertThat(result.questionStats().stream()
                .filter(item -> item.questionId().equals(3L)).findFirst().orElseThrow()
                .totalAnswers()).isEqualTo(2);
        assertThat(result.crossTabs()).containsExactlyInAnyOrder(
                new com.opencode.teachingplatform.survey.dto.CrossTabCell(1L, "A", "A", 1),
                new com.opencode.teachingplatform.survey.dto.CrossTabCell(1L, "B", "B", 1));
        assertThat(result.textAnswers()).extracting("textValue")
                .containsExactlyInAnyOrder("很好", "一般");

        String csv = new String(service.exportCsv(survey, questions, responses, "ALL").bytes(),
                StandardCharsets.UTF_8);
        assertThat(csv).startsWith("\uFEFF学号,提交时间,核查结果,核查说明");
        assertThat(csv).contains("S1", "S2", "S3").contains("未配置").doesNotContain("valid", "有效标记");
        assertThat(csv).contains("高", "低", "很好", "一般");
        assertThat(csv).doesNotContain(",\"A\",", ",\"B\",", ",A,", ",B,");
    }

    @Test
    void exportCsvAddsScreeningMetadataColumns() {
        Survey survey = new Survey();
        ReflectionTestUtils.setField(survey, "id", 10L);
        survey.setTitle("统计测试");
        survey.setStatus(SurveyStatus.PUBLISHED);
        survey.setScreeningQuestionId(1L);
        survey.setScreeningValidOptionKeysJson(jsonSupport.write(List.of("A")));
        SurveyQuestion question = choiceQuestion(1, "核查题");
        List<SurveyStatsService.AnsweredResponse> responses = List.of(
                answered(11, "S1", Map.of(1L, List.of("A")), Map.of()),
                answered(12, "S2", Map.of(1L, List.of("B")), Map.of()));

        var all = service.exportCsv(survey, List.of(question), responses, "ALL");
        assertThat(all.fileName()).isEqualTo("统计测试-全部.csv");
        String csv = new String(all.bytes(), StandardCharsets.UTF_8);
        assertThat(csv).startsWith("\uFEFF学号,提交时间,核查结果,核查说明,核查题");
        assertThat(csv).contains("有效,命中有效选项").contains("无效,选项不匹配");
        assertThat(service.exportCsv(survey, List.of(question), responses, "VALID").fileName())
                .isEqualTo("统计测试-有效.csv");
        assertThat(service.exportCsv(survey, List.of(question), responses, "INVALID").fileName())
                .isEqualTo("统计测试-无效.csv");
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
        SurveyQuestion unknown = choiceQuestion(9, "未知题型");
        unknown.setType("RANKING");
        assertThatThrownBy(() -> service.buildResult(
                survey, List.of(unknown), List.of(), null))
                .isInstanceOf(BusinessException.class)
                .extracting("code").isEqualTo(40000);
    }

    @Test
    void responseItemsFillsStudentNameAndFallsBack() {
        SurveyStatsService.AnsweredResponse named =
                answered(21, "20260001", Map.of(), Map.of());
        ReflectionTestUtils.setField(named.response(), "studentUserId", 2L);
        SurveyStatsService.AnsweredResponse unnamed =
                answered(22, "20260002", Map.of(), Map.of());
        ReflectionTestUtils.setField(unnamed.response(), "studentUserId", 3L);

        var mapped = SurveyStatsService.responseItems(
                List.of(named, unnamed), Map.of(2L, "张小明"));
        assertThat(mapped).hasSize(2);
        assertThat(mapped.get(0).studentName()).isEqualTo("张小明");
        assertThat(mapped.get(1).studentName()).isEqualTo("20260002");
        assertThat(mapped.get(0).studentUserId()).isEqualTo(2L);
    }

    private SurveyQuestion choiceQuestion(long id, String stem) {
        SurveyQuestion question = new SurveyQuestion();
        ReflectionTestUtils.setField(question, "id", id);
        question.setType("SINGLE");
        question.setStem(stem);
        question.setOptionsJson(jsonSupport.write(List.of(
                new com.opencode.teachingplatform.survey.dto.SurveyQuestionOption("A", "高"),
                new com.opencode.teachingplatform.survey.dto.SurveyQuestionOption("B", "低"))));
        question.setOptionScoresJson(jsonSupport.write(Map.of("A", 5, "B", 1)));
        return question;
    }

    private SurveyQuestion textQuestion(long id, String stem) {
        SurveyQuestion question = new SurveyQuestion();
        ReflectionTestUtils.setField(question, "id", id);
        question.setType("TEXT");
        question.setStem(stem);
        return question;
    }

    private SurveyStatsService.AnsweredResponse answered(long id, String studentNo,
                                                         Map<Long, List<String>> answers,
                                                         Map<Long, String> texts) {
        SurveyResponse response = new SurveyResponse();
        ReflectionTestUtils.setField(response, "id", id);
        response.setSurveyId(10L);
        response.setStudentNo(studentNo);
        response.setStatus(ResponseStatus.SUBMITTED);
        response.setSubmittedAt(OffsetDateTime.parse("2026-12-07T10:00:00Z"));
        List<SurveyAnswer> rows = new ArrayList<>();
        answers.forEach((questionId, keys) -> {
            SurveyAnswer answer = new SurveyAnswer();
            answer.setResponseId(id);
            answer.setQuestionId(questionId);
            answer.setOptionKeysJson(jsonSupport.write(keys));
            rows.add(answer);
        });
        texts.forEach((questionId, text) -> {
            SurveyAnswer answer = new SurveyAnswer();
            answer.setResponseId(id);
            answer.setQuestionId(questionId);
            answer.setTextValue(text);
            rows.add(answer);
        });
        return new SurveyStatsService.AnsweredResponse(response, rows);
    }
}
