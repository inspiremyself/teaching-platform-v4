package com.opencode.teachingplatform.survey.service;

import com.opencode.teachingplatform.survey.dto.QuestionStat;
import com.opencode.teachingplatform.survey.dto.SurveyQuestionOption;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import com.opencode.teachingplatform.survey.enums.SurveyTypeCodes;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** 多选题统计：按选项提及次数排序的提及率。 */
@Component
public class MultiChoiceStatStrategy implements SurveyStatStrategy {

    private final SurveyJsonSupport jsonSupport;

    public MultiChoiceStatStrategy(SurveyJsonSupport jsonSupport) {
        this.jsonSupport = jsonSupport;
    }

    @Override
    public String questionType() {
        return SurveyTypeCodes.MULTI;
    }

    @Override
    public List<QuestionStat> compute(List<SurveyQuestion> questions,
                                      List<SurveyStatsService.AnsweredResponse> responses) {
        List<QuestionStat> result = new ArrayList<>();
        for (SurveyQuestion question : questions) {
            if (!SurveyTypeCodes.MULTI.equals(question.getType())) {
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
            List<SurveyQuestionOption> sortedOptions = new ArrayList<>(options);
            sortedOptions.sort((left, right) -> {
                int byCount = counts.getOrDefault(right.key(), 0) - counts.getOrDefault(left.key(), 0);
                return byCount != 0 ? byCount : left.key().compareTo(right.key());
            });
            Map<String, Double> percent = new LinkedHashMap<>();
            int answerCount = totalAnswers;
            counts.forEach((key, count) -> percent.put(key, SurveyStatsService.percent(count, answerCount)));
            result.add(new QuestionStat(question.getId(), question.getStem(), question.getType(),
                    sortedOptions, counts, percent, totalAnswers));
        }
        return result;
    }
}
