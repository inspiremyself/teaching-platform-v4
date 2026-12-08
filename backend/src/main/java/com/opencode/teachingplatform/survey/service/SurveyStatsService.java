package com.opencode.teachingplatform.survey.service;

import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.survey.dto.CrossTabCell;
import com.opencode.teachingplatform.survey.dto.DimensionStat;
import com.opencode.teachingplatform.survey.dto.InvalidResponseView;
import com.opencode.teachingplatform.survey.dto.QuestionStat;
import com.opencode.teachingplatform.survey.dto.SurveyDimension;
import com.opencode.teachingplatform.survey.dto.SurveyQuestionOption;
import com.opencode.teachingplatform.survey.dto.SurveyResponseAnswerView;
import com.opencode.teachingplatform.survey.dto.SurveyResponseItem;
import com.opencode.teachingplatform.survey.dto.SurveyResultView;
import com.opencode.teachingplatform.survey.dto.SurveySummaryView;
import com.opencode.teachingplatform.survey.dto.TextAnswerView;
import com.opencode.teachingplatform.survey.entity.Survey;
import com.opencode.teachingplatform.survey.entity.SurveyAnswer;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import com.opencode.teachingplatform.survey.entity.SurveyResponse;
import com.opencode.teachingplatform.survey.enums.ResponseStatus;
import com.opencode.teachingplatform.survey.enums.SurveyTypeCodes;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** 按题型分发的描述统计与 CSV 导出；无效卷不进任何统计与导出行。 */
@Service
public class SurveyStatsService {

    private static final DateTimeFormatter TIME_FORMATTER =
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private static final com.fasterxml.jackson.databind.ObjectMapper KEYS_MAPPER =
            new com.fasterxml.jackson.databind.ObjectMapper();

    private final List<SurveyStatStrategy> strategies;
    private final SurveyJsonSupport jsonSupport;

    public SurveyStatsService(List<SurveyStatStrategy> strategies, SurveyJsonSupport jsonSupport) {
        Map<String, SurveyStatStrategy> registry = new LinkedHashMap<>();
        for (SurveyStatStrategy strategy : strategies) {
            registry.put(strategy.questionType(), strategy);
        }
        this.strategies = List.copyOf(registry.values());
        this.jsonSupport = jsonSupport;
    }

    public record AnsweredResponse(SurveyResponse response, List<SurveyAnswer> answers) {
    }

    public record Download(String fileName, byte[] bytes) {
    }

    public SurveyResultView buildResult(Survey survey, List<SurveyQuestion> questions,
                                        List<AnsweredResponse> responses, Long crossTabQuestionId,
                                        int disabledRuleCount) {
        List<AnsweredResponse> valid = validResponses(responses);
        List<QuestionStat> questionStats = new ArrayList<>();
        for (SurveyQuestion question : questions) {
            SurveyStatStrategy strategy = strategyFor(question.getType());
            questionStats.addAll(strategy.compute(List.of(question), valid));
        }
        List<DimensionStat> dimensionStats = new ArrayList<>();
        List<CrossTabCell> crossTabs = new ArrayList<>();
        List<TextAnswerView> textAnswers = new ArrayList<>();
        for (SurveyStatStrategy strategy : strategies) {
            dimensionStats.addAll(strategy.dimensionStats(
                    jsonSupport.dimensions(survey.getDimensionsJson()), questions, valid));
            crossTabs.addAll(strategy.crossTabs(questions, valid, crossTabQuestionId));
            textAnswers.addAll(strategy.textAnswers(questions, valid));
        }
        List<InvalidResponseView> invalidViews = new ArrayList<>();
        for (AnsweredResponse answered : responses) {
            if (Boolean.TRUE.equals(answered.response().getValid())) {
                continue;
            }
            invalidViews.add(new InvalidResponseView(
                    answered.response().getId(),
                    answered.response().getStudentNo(),
                    answered.response().getSubmittedAt(),
                    "质检规则命中"));
        }
        return new SurveyResultView(
                survey.getId(),
                survey.getTitle(),
                survey.getStatus() == null ? null : survey.getStatus().name(),
                responses.size(),
                valid.size(),
                responses.size() - valid.size(),
                percent(valid.size(), responses.size()),
                questionStats,
                dimensionStats,
                crossTabs,
                textAnswers,
                invalidViews,
                disabledRuleCount,
                responseItems(responses),
                crossTabQuestionId);
    }

    public SurveySummaryView buildSummary(Survey survey, List<AnsweredResponse> responses) {
        List<AnsweredResponse> valid = validResponses(responses);
        return new SurveySummaryView(
                survey.getId(),
                survey.getTitle(),
                survey.getStatus() == null ? null : survey.getStatus().name(),
                responses.size(),
                valid.size(),
                responses.size() - valid.size(),
                percent(valid.size(), responses.size()));
    }

    /** UTF-8 BOM + 逐题一列；无效卷不进导出。 */
    public Download exportCsv(Survey survey, List<SurveyQuestion> questions,
                              List<AnsweredResponse> responses) {
        StringBuilder csv = new StringBuilder("\uFEFF学号,提交时间,有效标记");
        for (SurveyQuestion question : questions) {
            csv.append(',').append(escape(question.getStem() == null ? "" : question.getStem()));
        }
        for (AnsweredResponse answered : validResponses(responses)) {
            SurveyResponse response = answered.response();
            csv.append('\n').append(escape(response.getStudentNo() == null ? "" : response.getStudentNo()))
                    .append(',')
                    .append(escape(response.getSubmittedAt() == null
                            ? "" : response.getSubmittedAt().format(TIME_FORMATTER)))
                    .append(',')
                    .append(Boolean.TRUE.equals(response.getValid()) ? "是" : "否");
            Map<Long, List<String>> options = optionKeys(answered);
            Map<Long, String> texts = textValues(answered);
            for (SurveyQuestion question : questions) {
                Long questionId = question.getId();
                String value;
                if (SurveyTypeCodes.TEXT.equals(question.getType())) {
                    value = texts.getOrDefault(questionId, "");
                } else {
                    value = String.join(";", options.getOrDefault(questionId, List.of()));
                }
                csv.append(',').append(escape(value));
            }
        }
        return new Download("survey-" + survey.getId() + ".csv",
                csv.toString().getBytes(StandardCharsets.UTF_8));
    }

    public List<AnsweredResponse> validResponses(List<AnsweredResponse> responses) {
        if (responses == null) {
            return List.of();
        }
        return responses.stream()
                .filter(answered -> answered != null && answered.response() != null
                        && Boolean.TRUE.equals(answered.response().getValid()))
                .toList();
    }

    public static Map<Long, List<String>> optionKeys(AnsweredResponse answered) {
        Map<Long, List<String>> values = new LinkedHashMap<>();
        for (SurveyAnswer answer : answered.answers()) {
            if (answer != null && answer.getQuestionId() != null) {
                values.put(answer.getQuestionId(),
                        answer.getOptionKeysJson() == null
                                ? List.of() : parseKeys(answer));
            }
        }
        return values;
    }

    public static Map<Long, String> textValues(AnsweredResponse answered) {
        Map<Long, String> values = new LinkedHashMap<>();
        for (SurveyAnswer answer : answered.answers()) {
            if (answer != null && answer.getQuestionId() != null && answer.getTextValue() != null) {
                values.put(answer.getQuestionId(), answer.getTextValue());
            }
        }
        return values;
    }

    public static List<SurveyResponseItem> responseItems(List<AnsweredResponse> responses) {
        List<SurveyResponseItem> items = new ArrayList<>();
        if (responses == null) {
            return items;
        }
        for (AnsweredResponse answered : responses) {
            SurveyResponse response = answered.response();
            List<SurveyResponseAnswerView> answers = new ArrayList<>();
            for (SurveyAnswer answer : answered.answers()) {
                answers.add(new SurveyResponseAnswerView(
                        answer.getQuestionId(), parseKeys(answer), answer.getTextValue()));
            }
            items.add(new SurveyResponseItem(
                    response.getId(), response.getSurveyId(), response.getStudentNo(),
                    response.getStudentUserId(),
                    response.getStatus() == null ? null : response.getStatus().name(),
                    response.getValid(), response.getSubmittedAt(), answers));
        }
        return items;
    }

    private static List<String> parseKeys(SurveyAnswer answer) {
        if (answer.getOptionKeysJson() == null || answer.getOptionKeysJson().isBlank()) {
            return List.of();
        }
        try {
            List<String> keys = KEYS_MAPPER.readValue(
                    answer.getOptionKeysJson(), new com.fasterxml.jackson.core.type.TypeReference<List<String>>() {});
            return keys == null ? List.of() : keys;
        } catch (com.fasterxml.jackson.core.JsonProcessingException exception) {
            return List.of();
        }
    }

    private SurveyStatStrategy strategyFor(String type) {
        String normalizedType = SurveyTypeCodes.requireKnown(type, "题型");
        for (SurveyStatStrategy strategy : strategies) {
            if (normalizedType.equals(strategy.questionType())) {
                return strategy;
            }
        }
        throw new BusinessException(40000, "题型未注册统计策略：" + normalizedType);
    }

    public static double percent(int numerator, int denominator) {
        if (denominator == 0) {
            return 0.0;
        }
        return Math.round(numerator * 10000.0 / denominator) / 100.0;
    }

    private static String escape(String value) {
        if (value == null || value.isEmpty()) {
            return "";
        }
        if (value.contains(",") || value.contains("\"") || value.contains("\n")) {
            return "\"" + value.replace("\"", "\"\"") + "\"";
        }
        return value;
    }

    /** 供策略读取选项标签，避免各处重复 JSON 解析。 */
    public List<SurveyQuestionOption> options(SurveyQuestion question) {
        return jsonSupport.options(question.getOptionsJson());
    }

    public Map<String, Integer> scores(SurveyQuestion question) {
        return jsonSupport.optionScores(question.getOptionScoresJson());
    }

    /** 预先构造答卷上下文，避免每个策略重复解析 JSON。 */
    public Map<Long, List<String>> optionsOf(AnsweredResponse answered) {
        return optionKeys(answered);
    }

    public Map<Long, String> textsOf(AnsweredResponse answered) {
        return textValues(answered);
    }

    public boolean isSubmitted(AnsweredResponse answered) {
        return answered.response().getStatus() == ResponseStatus.SUBMITTED;
    }
}
