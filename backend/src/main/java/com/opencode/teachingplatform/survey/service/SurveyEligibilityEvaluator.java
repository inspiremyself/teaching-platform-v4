package com.opencode.teachingplatform.survey.service;

import com.opencode.teachingplatform.survey.entity.Survey;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import com.opencode.teachingplatform.survey.enums.SurveyTypeCodes;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * 质量核查题判定器：查询期按 survey 当前配置逐份判断答卷有效性，不写库、不回填。
 *
 * <p>判定顺序固定：未配置 → 题已删 → 非单选 → 未作答 → 多选 → 命中 → 不匹配；
 * 各分支的 reason 与 CSV「核查说明」列逐字一致，不另立第二套文案。</p>
 */
@Component
public class SurveyEligibilityEvaluator {

    public static final String REASON_HIT = "命中有效选项";
    public static final String REASON_UNANSWERED = "未作答";
    public static final String REASON_MULTI = "多选";
    public static final String REASON_DELETED = "核查题已删除";
    public static final String REASON_MISMATCH = "选项不匹配";
    public static final String REASON_UNCONFIGURED = "未配置核查题";

    private final SurveyJsonSupport jsonSupport;

    public SurveyEligibilityEvaluator(SurveyJsonSupport jsonSupport) {
        this.jsonSupport = jsonSupport;
    }

    public record Evaluation(boolean valid, String reason) {
    }

    public boolean isConfigured(Survey survey) {
        return survey != null && survey.getScreeningQuestionId() != null;
    }

    public Evaluation evaluate(Survey survey, List<SurveyQuestion> questions,
                               SurveyStatsService.AnsweredResponse answered) {
        if (!isConfigured(survey)) {
            return new Evaluation(false, REASON_UNCONFIGURED);
        }
        SurveyQuestion screening = null;
        for (SurveyQuestion question : questions) {
            if (survey.getScreeningQuestionId().equals(question.getId())) {
                screening = question;
                break;
            }
        }
        if (screening == null) {
            return new Evaluation(false, REASON_DELETED);
        }
        if (!SurveyTypeCodes.SINGLE.equals(screening.getType())) {
            return new Evaluation(false, REASON_MISMATCH);
        }
        Map<Long, List<String>> optionKeys = SurveyStatsService.optionKeys(answered);
        List<String> picked = optionKeys.get(screening.getId());
        if (picked == null || picked.isEmpty()) {
            return new Evaluation(false, REASON_UNANSWERED);
        }
        if (picked.size() > 1) {
            return new Evaluation(false, REASON_MULTI);
        }
        List<String> validKeys = jsonSupport.optionKeys(survey.getScreeningValidOptionKeysJson());
        if (validKeys.contains(picked.getFirst())) {
            return new Evaluation(true, REASON_HIT);
        }
        return new Evaluation(false, REASON_MISMATCH);
    }

    /** 按口径过滤答卷；ALL 原样返回，VALID/INVALID 按判定结果筛选。未配置口径的 40000 由调用方在过滤前抛。 */
    public List<SurveyStatsService.AnsweredResponse> filter(Survey survey, List<SurveyQuestion> questions,
                                                            List<SurveyStatsService.AnsweredResponse> answered,
                                                            String scope) {
        if ("ALL".equals(scope)) {
            return answered;
        }
        boolean wantValid = "VALID".equals(scope);
        List<SurveyStatsService.AnsweredResponse> result = new ArrayList<>();
        for (SurveyStatsService.AnsweredResponse row : answered) {
            if (evaluate(survey, questions, row).valid() == wantValid) {
                result.add(row);
            }
        }
        return result;
    }
}
