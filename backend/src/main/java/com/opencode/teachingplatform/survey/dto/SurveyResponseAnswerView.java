package com.opencode.teachingplatform.survey.dto;

import java.util.List;

public record SurveyResponseAnswerView(Long questionId, List<String> optionKeys, String textValue) {
}
