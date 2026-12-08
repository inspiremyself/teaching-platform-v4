package com.opencode.teachingplatform.survey.service;

import com.opencode.teachingplatform.survey.dto.SurveyRequests.ValidationRuleInput;
import com.opencode.teachingplatform.survey.entity.Survey;
import com.opencode.teachingplatform.survey.entity.SurveyAnswer;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import com.opencode.teachingplatform.survey.enums.SurveyTypeCodes;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** 规则注册表分发：命中只标记无效，不删除答卷；引用题不存在的规则按失效跳过。 */
@Service
public class SurveyValidationService {

    private final SurveyJsonSupport jsonSupport;
    private final Map<String, SurveyValidationRule> rules;

    public SurveyValidationService(SurveyJsonSupport jsonSupport, List<SurveyValidationRule> rules) {
        this.jsonSupport = jsonSupport;
        Map<String, SurveyValidationRule> registry = new LinkedHashMap<>();
        for (SurveyValidationRule rule : rules) {
            registry.put(rule.ruleType(), rule);
        }
        this.rules = registry;
    }

    /** 按规则类型精确匹配；引用题已删除时计数失效并跳过，不影响其余规则。 */
    public ValidationOutcome evaluate(Survey survey, List<SurveyQuestion> questions,
                                      List<SurveyAnswer> answers) {
        List<String> reasons = new ArrayList<>();
        int disabled = countDisabledRules(survey, questions);
        List<ValidationRuleInput> configured = jsonSupport.rules(survey.getValidationRulesJson());
        Set<Long> questionIds = questionIdSet(questions);
        SurveyValidationRule.Context context = context(questions, answers);
        for (ValidationRuleInput rule : configured) {
            if (rule == null) {
                continue;
            }
            SurveyValidationRule handler = rules.get(SurveyTypeCodes.requireKnown(rule.ruleType(), "规则类型"));
            if (handler == null || referencesMissingQuestion(rule, questionIds)) {
                continue;
            }
            if (handler.violated(rule, context)) {
                reasons.add(rule.ruleType());
            }
        }
        return new ValidationOutcome(reasons.isEmpty(), disabled, reasons);
    }

    /** 结果页提示「因题目删除而失效」的规则条数。 */
    public int countDisabledRules(Survey survey, List<SurveyQuestion> questions) {
        Set<Long> questionIds = questionIdSet(questions);
        int disabled = 0;
        for (ValidationRuleInput rule : jsonSupport.rules(survey.getValidationRulesJson())) {
            if (rule == null) {
                continue;
            }
            String type = SurveyTypeCodes.requireKnown(rule.ruleType(), "规则类型");
            if (!rules.containsKey(type) || referencesMissingQuestion(rule, questionIds)) {
                disabled++;
            }
        }
        return disabled;
    }

    private boolean referencesMissingQuestion(ValidationRuleInput rule, Set<Long> questionIds) {
        if (rule.questionId() != null && !questionIds.contains(rule.questionId())) {
            return true;
        }
        return rule.compareQuestionId() != null && !questionIds.contains(rule.compareQuestionId());
    }

    private Set<Long> questionIdSet(List<SurveyQuestion> questions) {
        Set<Long> ids = new HashSet<>();
        if (questions != null) {
            for (SurveyQuestion question : questions) {
                if (question != null && question.getId() != null) {
                    ids.add(question.getId());
                }
            }
        }
        return ids;
    }

    private SurveyValidationRule.Context context(List<SurveyQuestion> questions,
                                                 List<SurveyAnswer> answers) {
        Map<Long, List<String>> optionAnswers = new HashMap<>();
        Map<Long, String> textAnswers = new HashMap<>();
        if (answers != null) {
            for (SurveyAnswer answer : answers) {
                if (answer == null || answer.getQuestionId() == null) {
                    continue;
                }
                optionAnswers.put(answer.getQuestionId(),
                        jsonSupport.optionKeys(answer.getOptionKeysJson()));
                if (answer.getTextValue() != null && !answer.getTextValue().isBlank()) {
                    textAnswers.put(answer.getQuestionId(), answer.getTextValue());
                }
            }
        }
        return new SurveyValidationRule.Context(optionAnswers, textAnswers,
                questions == null ? List.of() : questions);
    }

    public record ValidationOutcome(boolean valid, int disabledRuleCount, List<String> reasons) {
    }
}
