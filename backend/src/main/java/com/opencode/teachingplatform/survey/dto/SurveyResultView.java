package com.opencode.teachingplatform.survey.dto;

import java.util.List;

public record SurveyResultView(
        Long surveyId,
        String title,
        String status,
        Integer responseCount,
        List<QuestionStat> questionStats,
        List<CrossTabCell> crossTabs,
        List<TextAnswerView> textAnswers,
        Long crossTabQuestionId,
        Boolean screeningConfigured
) {
}
