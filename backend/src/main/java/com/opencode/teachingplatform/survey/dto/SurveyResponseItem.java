package com.opencode.teachingplatform.survey.dto;

import java.time.OffsetDateTime;
import java.util.List;

public record SurveyResponseItem(
        Long id,
        Long surveyId,
        String studentNo,
        Long studentUserId,
        String status,
        Boolean valid,
        OffsetDateTime submittedAt,
        List<SurveyResponseAnswerView> answers
) {
}
