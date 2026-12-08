package com.opencode.teachingplatform.survey.service;

import com.opencode.teachingplatform.survey.dto.SurveyRequests.ValidationRuleInput;
import com.opencode.teachingplatform.survey.enums.SurveyTypeCodes;
import org.springframework.stereotype.Component;

import java.util.List;

/** 指定题必须选择指定选项。 */
@Component
public class RequiredOptionValidationRule implements SurveyValidationRule {

    @Override
    public String ruleType() {
        return SurveyTypeCodes.REQUIRED_OPTION;
    }

    @Override
    public boolean violated(ValidationRuleInput rule, Context context) {
        if (rule.questionId() == null || rule.optionKey() == null || rule.optionKey().isBlank()) {
            return false;
        }
        List<String> answers = context.optionAnswers().get(rule.questionId());
        return answers == null || !answers.contains(rule.optionKey());
    }
}
