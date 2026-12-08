package com.opencode.teachingplatform.survey.dto;

import java.time.OffsetDateTime;

public record StudentSurveyItem(
        Long id,
        String title,
        String description,
        String status,
        OffsetDateTime startAt,
        OffsetDateTime endAt,
        Boolean submitted
) {
}
