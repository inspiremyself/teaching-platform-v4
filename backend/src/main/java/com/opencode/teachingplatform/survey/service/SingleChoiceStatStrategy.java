package com.opencode.teachingplatform.survey.service;

import com.opencode.teachingplatform.survey.dto.CrossTabCell;
import com.opencode.teachingplatform.survey.dto.DimensionStat;
import com.opencode.teachingplatform.survey.dto.QuestionStat;
import com.opencode.teachingplatform.survey.dto.SurveyDimension;
import com.opencode.teachingplatform.survey.dto.SurveyQuestionOption;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import com.opencode.teachingplatform.survey.enums.SurveyTypeCodes;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 单选题统计：频次、百分比、交叉表与维度均分。
 *
 * <p>MATRIX 章节仍存 SINGLE 题，维度聚合由本策略按 dimension_code 完成，不注册第 4 个策略。</p>
 */
@Component
public class SingleChoiceStatStrategy implements SurveyStatStrategy {

    private final SurveyJsonSupport jsonSupport;

    public SingleChoiceStatStrategy(SurveyJsonSupport jsonSupport) {
        this.jsonSupport = jsonSupport;
    }

    @Override
    public String questionType() {
        return SurveyTypeCodes.SINGLE;
    }

    @Override
    public List<QuestionStat> compute(List<SurveyQuestion> questions,
                                      List<SurveyStatsService.AnsweredResponse> responses) {
        List<QuestionStat> result = new ArrayList<>();
        for (SurveyQuestion question : questions) {
            if (!SurveyTypeCodes.SINGLE.equals(question.getType())) {
                continue;
            }
            List<SurveyQuestionOption> options = jsonSupport.options(question.getOptionsJson());
            Map<String, Integer> counts = new LinkedHashMap<>();
            for (SurveyQuestionOption option : options) {
                counts.put(option.key(), 0);
            }
            int totalAnswers = 0;
            for (SurveyStatsService.AnsweredResponse answered : responses) {
                List<String> keys = SurveyStatsService.optionKeys(answered)
                        .getOrDefault(question.getId(), List.of());
                if (keys.isEmpty()) {
                    continue;
                }
                totalAnswers++;
                for (String key : keys) {
                    counts.merge(key, 1, Integer::sum);
                }
            }
            Map<String, Double> percent = new LinkedHashMap<>();
            int answerCount = totalAnswers;
            counts.forEach((key, count) -> percent.put(key, SurveyStatsService.percent(count, answerCount)));
            result.add(new QuestionStat(question.getId(), question.getStem(), question.getType(),
                    options, counts, percent, totalAnswers));
        }
        return result;
    }

    @Override
    public List<DimensionStat> dimensionStats(List<SurveyDimension> dimensions,
                                              List<SurveyQuestion> questions,
                                              List<SurveyStatsService.AnsweredResponse> responses) {
        List<SurveyDimension> orderedDimensions = dimensions == null || dimensions.isEmpty()
                ? deriveDimensions(questions) : dimensions;
        List<DimensionStat> result = new ArrayList<>();
        for (SurveyDimension dimension : orderedDimensions) {
            List<SurveyQuestion> dimensionQuestions = questions.stream()
                    .filter(question -> dimension.code().equals(question.getDimensionCode()))
                    .filter(question -> SurveyTypeCodes.SINGLE.equals(question.getType()))
                    .toList();
            if (dimensionQuestions.isEmpty()) {
                continue;
            }
            double sum = 0.0;
            int answeredCount = 0;
            for (SurveyStatsService.AnsweredResponse answered : responses) {
                Map<Long, List<String>> options = SurveyStatsService.optionKeys(answered);
                for (SurveyQuestion question : dimensionQuestions) {
                    List<String> keys = options.getOrDefault(question.getId(), List.of());
                    if (keys.isEmpty()) {
                        continue;
                    }
                    Integer score = jsonSupport.optionScores(question.getOptionScoresJson()).get(keys.getFirst());
                    if (score != null) {
                        sum += score;
                        answeredCount++;
                    }
                }
            }
            double mean = answeredCount == 0 ? 0.0
                    : Math.round(sum / answeredCount * 100.0) / 100.0;
            result.add(new DimensionStat(dimension.code(), dimension.name(), mean,
                    answeredCount, responses.size() * dimensionQuestions.size()));
        }
        return result;
    }

    @Override
    public List<CrossTabCell> crossTabs(List<SurveyQuestion> questions,
                                        List<SurveyStatsService.AnsweredResponse> responses,
                                        Long groupQuestionId) {
        if (groupQuestionId == null) {
            return List.of();
        }
        SurveyQuestion groupQuestion = questions.stream()
                .filter(question -> groupQuestionId.equals(question.getId()))
                .filter(question -> SurveyTypeCodes.SINGLE.equals(question.getType()))
                .findFirst().orElse(null);
        if (groupQuestion == null) {
            return List.of();
        }
        List<SurveyQuestion> targets = questions.stream()
                .filter(question -> !groupQuestionId.equals(question.getId()))
                .filter(question -> SurveyTypeCodes.SINGLE.equals(question.getType()))
                .toList();
        Map<String, Integer> counts = new LinkedHashMap<>();
        for (SurveyStatsService.AnsweredResponse answered : responses) {
            Map<Long, List<String>> options = SurveyStatsService.optionKeys(answered);
            List<String> groupKeys = options.getOrDefault(groupQuestionId, List.of());
            for (String groupKey : groupKeys) {
                for (SurveyQuestion target : targets) {
                    for (String key : options.getOrDefault(target.getId(), List.of())) {
                        counts.merge(groupKey + "|" + key, 1, Integer::sum);
                    }
                }
            }
        }
        List<CrossTabCell> result = new ArrayList<>();
        counts.forEach((key, count) -> {
            String[] parts = key.split("\\|", 2);
            result.add(new CrossTabCell(groupQuestionId, parts[0], parts[1], count));
        });
        return result;
    }

    private List<SurveyDimension> deriveDimensions(List<SurveyQuestion> questions) {
        List<SurveyDimension> result = new ArrayList<>();
        for (SurveyQuestion question : questions) {
            if (question.getDimensionCode() == null || question.getDimensionCode().isBlank()) {
                continue;
            }
            boolean exists = result.stream()
                    .anyMatch(dimension -> dimension.code().equals(question.getDimensionCode()));
            if (!exists) {
                result.add(new SurveyDimension(question.getDimensionCode(), question.getDimensionCode()));
            }
        }
        return result;
    }
}
