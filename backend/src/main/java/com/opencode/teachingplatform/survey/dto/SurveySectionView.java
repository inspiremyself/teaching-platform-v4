package com.opencode.teachingplatform.survey.dto;

import java.util.List;

public record SurveySectionView(
        Long id,
        String title,
        String description,
        Integer sortOrder,
        String renderMode,
        List<SurveyQuestionView> questions
) {
}
