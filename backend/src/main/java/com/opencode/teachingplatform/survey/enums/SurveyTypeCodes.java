package com.opencode.teachingplatform.survey.enums;

import com.opencode.teachingplatform.common.exception.BusinessException;

/**
 * 判别字段取值单一来源。
 *
 * <p>这些值全部以字符串落库；新增题型、目标类型或规则类型只需扩这里与对应注册表实现，不改表结构。</p>
 */
public final class SurveyTypeCodes {

    public static final String SINGLE = "SINGLE";
    public static final String MULTI = "MULTI";
    public static final String TEXT = "TEXT";
    public static final String LIST = "LIST";
    public static final String MATRIX = "MATRIX";
    public static final String CLASS = "CLASS";
    public static final String STUDENT = "STUDENT";
    public static final String BIND_LOGIN = "BIND_LOGIN";
    public static final String REQUIRED_OPTION = "REQUIRED_OPTION";
    public static final String STRAIGHT_LINE = "STRAIGHT_LINE";
    public static final String CONSISTENCY = "CONSISTENCY";

    public static final String NONE = "NONE";
    public static final String LIKERT = "LIKERT";
    public static final String CUSTOM = "CUSTOM";
    public static final String TEACHER = "TEACHER";

    private SurveyTypeCodes() {
    }

    /** 非法判别值统一返回 40000，避免未知类型在统计与规则分发时静默兜底。 */
    public static String requireKnown(String code, String field) {
        if (code == null || code.isBlank()) {
            throw new BusinessException(40000, field + "不能为空");
        }
        return switch (code) {
            case SINGLE, MULTI, TEXT, LIST, MATRIX, CLASS, STUDENT, BIND_LOGIN,
                    REQUIRED_OPTION, STRAIGHT_LINE, CONSISTENCY, NONE, LIKERT, CUSTOM, TEACHER -> code;
            default -> throw new BusinessException(40000, field + "取值不支持：" + code);
        };
    }
}
