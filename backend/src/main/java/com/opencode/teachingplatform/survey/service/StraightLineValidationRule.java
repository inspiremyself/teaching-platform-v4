package com.opencode.teachingplatform.survey.service;

import com.opencode.teachingplatform.survey.dto.SurveyRequests.ValidationRuleInput;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import com.opencode.teachingplatform.survey.enums.SurveyTypeCodes;
import org.springframework.stereotype.Component;

import java.util.List;

/** 连续 N 道选择题选择同一选项判为直线作答。 */
@Component
public class StraightLineValidationRule implements SurveyValidationRule {

    private static final int DEFAULT_CONSECUTIVE_COUNT = 8;

    @Override
    public String ruleType() {
        return SurveyTypeCodes.STRAIGHT_LINE;
    }

    @Override
    public boolean violated(ValidationRuleInput rule, Context context) {
        int consecutive = rule.consecutiveCount() == null
                ? DEFAULT_CONSECUTIVE_COUNT : rule.consecutiveCount();
        List<SurveyQuestion> questions = context.orderedQuestions();
        if (consecutive < 2 || questions == null || questions.size() < consecutive) {
            return false;
        }
        for (int start = 0; start + consecutive <= questions.size(); start++) {
            String first = firstOption(questions.get(start).getId(), context);
            if (first == null) {
                continue;
            }
            boolean same = true;
            for (int offset = 1; offset < consecutive; offset++) {
                String current = firstOption(questions.get(start + offset).getId(), context);
                if (current == null || !current.equals(first)) {
                    same = false;
                    break;
                }
            }
            if (same) {
                return true;
            }
        }
        return false;
    }

    private String firstOption(Long questionId, Context context) {
        List<String> answers = context.optionAnswers().get(questionId);
        return answers == null || answers.isEmpty() ? null : answers.getFirst();
    }
}
