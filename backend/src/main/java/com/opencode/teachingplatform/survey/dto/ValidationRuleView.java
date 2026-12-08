package com.opencode.teachingplatform.survey.dto;

public record ValidationRuleView(
        String ruleType,
        Long questionId,
        String optionKey,
        Integer consecutiveCount,
        Long compareQuestionId,
        String compareOptionKey
) {
}
