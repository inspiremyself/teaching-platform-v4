package com.opencode.teachingplatform.survey.enums;

import com.opencode.teachingplatform.common.exception.BusinessException;

/**
 * 结果页统计口径：全部 / 有效 / 无效答卷。
 *
 * <p>口径只在查询期对答卷集合做过滤，不落库、不写 valid 结果列。</p>
 */
public enum SurveyResultScope {
    ALL,
    VALID,
    INVALID;

    /** 口径参数唯一校验入口；非法值统一 40000，避免未知口径静默按"全部"处理。 */
    public static SurveyResultScope from(String scope) {
        if (scope == null || scope.isBlank()) {
            return ALL;
        }
        return switch (scope) {
            case "ALL" -> ALL;
            case "VALID" -> VALID;
            case "INVALID" -> INVALID;
            default -> throw new BusinessException(40000, "口径参数不支持：" + scope);
        };
    }
}
