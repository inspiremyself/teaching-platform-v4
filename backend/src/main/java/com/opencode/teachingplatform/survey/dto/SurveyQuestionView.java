package com.opencode.teachingplatform.survey.dto;

import java.util.List;
import java.util.Map;

public record SurveyQuestionView(
        Long id,
        Long sourceQuestionId,
        String type,
        String stem,
        Integer sortOrder,
        List<SurveyQuestionOption> options,
        Integer maxSelect,
        String exclusiveOptionKey,
        Boolean required,
        String scoringMode,
        Map<String, Integer> optionScores,
        String dimensionCode,
        Boolean sourceDeleted
) {
}
