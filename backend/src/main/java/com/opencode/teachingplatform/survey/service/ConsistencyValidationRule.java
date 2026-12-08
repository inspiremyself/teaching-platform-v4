package com.opencode.teachingplatform.survey.service;

import com.opencode.teachingplatform.survey.dto.SurveyRequests.ValidationRuleInput;
import com.opencode.teachingplatform.survey.enums.SurveyTypeCodes;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * 跨题矛盾：指定题选了 optionKey 且对照题选了 compareOptionKey 时判为矛盾。
 *
 * <p>例如「Q7=从不 且 Q8=不使用 AI 工具」判无效；任一条件不满足均不误标。</p>
 */
@Component
public class ConsistencyValidationRule implements SurveyValidationRule {

    @Override
    public String ruleType() {
        return SurveyTypeCodes.CONSISTENCY;
    }

    @Override
    public boolean violated(ValidationRuleInput rule, Context context) {
        if (rule.questionId() == null || rule.compareQuestionId() == null
                || rule.optionKey() == null || rule.compareOptionKey() == null) {
            return false;
        }
        List<String> first = context.optionAnswers().get(rule.questionId());
        List<String> second = context.optionAnswers().get(rule.compareQuestionId());
        return first != null && first.contains(rule.optionKey())
                && second != null && second.contains(rule.compareOptionKey());
    }
}
