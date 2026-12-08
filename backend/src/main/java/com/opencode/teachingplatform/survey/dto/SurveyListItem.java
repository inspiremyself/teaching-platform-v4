package com.opencode.teachingplatform.survey.dto;

import java.time.OffsetDateTime;

public record SurveyListItem(
        Long id,
        String title,
        String status,
        OffsetDateTime startAt,
        OffsetDateTime endAt,
        Long responseCount,
        OffsetDateTime createdAt,
        Long sourceSurveyId
) {
}
