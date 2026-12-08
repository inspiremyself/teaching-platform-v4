package com.opencode.teachingplatform.survey.dto;

public record SurveySummaryView(
        Long surveyId,
        String title,
        String status,
        Integer responseCount
) {
}
