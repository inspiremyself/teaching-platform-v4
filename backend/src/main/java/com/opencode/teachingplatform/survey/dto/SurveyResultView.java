package com.opencode.teachingplatform.survey.dto;

import java.util.List;

public record SurveyResultView(
        Long surveyId,
        String title,
        String status,
        Integer responseCount,
        Integer validCount,
        Integer invalidCount,
        Double effectiveRate,
        List<QuestionStat> questionStats,
        List<DimensionStat> dimensionStats,
        List<CrossTabCell> crossTabs,
        List<TextAnswerView> textAnswers,
        List<InvalidResponseView> invalidResponses,
        Integer disabledRuleCount,
        List<SurveyResponseItem> responses,
        Long crossTabQuestionId
) {
}
