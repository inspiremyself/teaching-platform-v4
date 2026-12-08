package com.opencode.teachingplatform.survey.dto;

import java.util.List;

public record SurveyGroupedView(
        List<StudentSurveyItem> todo,
        List<StudentSurveyItem> ongoing,
        List<StudentSurveyItem> submitted,
        List<StudentSurveyItem> closed
) {
}
