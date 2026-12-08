package com.opencode.teachingplatform.survey.dto;

import java.util.List;
import java.util.Map;

public record QuestionStat(
        Long questionId,
        String stem,
        String type,
        List<SurveyQuestionOption> options,
        Map<String, Integer> optionCounts,
        Map<String, Double> percent,
        Integer totalAnswers
) {
}
