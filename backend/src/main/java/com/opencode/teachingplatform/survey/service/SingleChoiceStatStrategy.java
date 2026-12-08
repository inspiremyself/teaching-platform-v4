package com.opencode.teachingplatform.survey.service;

import com.opencode.teachingplatform.survey.dto.CrossTabCell;
import com.opencode.teachingplatform.survey.dto.QuestionStat;
import com.opencode.teachingplatform.survey.dto.SurveyQuestionOption;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import com.opencode.teachingplatform.survey.enums.SurveyTypeCodes;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** 单选题统计：频次、百分比与交叉表；MATRIX 章节的 SINGLE 题也由本策略处理。 */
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
}
