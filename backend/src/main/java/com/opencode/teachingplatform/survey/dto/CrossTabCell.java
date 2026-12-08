package com.opencode.teachingplatform.survey.dto;

public record CrossTabCell(
        Long groupQuestionId,
        String groupOptionKey,
        String optionKey,
        Integer count
) {
}
