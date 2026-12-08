package com.opencode.teachingplatform.survey.dto;

import java.time.OffsetDateTime;
import java.util.List;

public record SurveyDetailView(
        Long id,
        String title,
        String description,
        String status,
        String identityMode,
        OffsetDateTime startAt,
        OffsetDateTime endAt,
        List<SurveyDimension> dimensions,
        List<ValidationRuleView> rules,
        List<SurveySectionView> sections,
        List<SurveyTargetView> targets,
        Long sourceSurveyId,
        Long createdBy,
        Boolean submitted,
        String studentNo
) {
}
