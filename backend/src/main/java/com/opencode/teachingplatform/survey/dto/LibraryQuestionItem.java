package com.opencode.teachingplatform.survey.dto;

import java.util.List;
import java.util.Map;

public record LibraryQuestionItem(
        Long id,
        String type,
        String stem,
        List<SurveyQuestionOption> options,
        Integer maxSelect,
        String exclusiveOptionKey,
        String scoringMode,
        Map<String, Integer> optionScores,
        String dimensionHint
) {
}
