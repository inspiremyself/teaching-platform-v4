package com.opencode.teachingplatform.survey.service;

import com.opencode.teachingplatform.survey.dto.SurveyRequests.ValidationRuleInput;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;

import java.util.List;
import java.util.Map;

/** 质检规则扩展点：新增规则只加实现与 rule_type 常量，核心服务不改。 */
public interface SurveyValidationRule {

    String ruleType();

    boolean violated(ValidationRuleInput rule, Context context);

    /** 题目按问卷顺序排列；引用题被删后由调用方按未知规则忽略。 */
    record Context(Map<Long, List<String>> optionAnswers,
                   Map<Long, String> textAnswers,
                   List<SurveyQuestion> orderedQuestions) {
    }
}
