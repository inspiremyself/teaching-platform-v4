package com.opencode.teachingplatform.survey.dto;

import java.time.OffsetDateTime;

public record InvalidResponseView(
        Long responseId,
        String studentNo,
        OffsetDateTime submittedAt,
        String reason
) {
}
