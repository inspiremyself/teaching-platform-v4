package com.opencode.teachingplatform.assignment.enums;

import com.opencode.teachingplatform.common.exception.BusinessException;

/**
 * 布置对象类型：整班或班内点名学生。
 */
public enum AssignmentTargetType {
    CLASS,
    STUDENT;

    /**
     * 解析请求中的目标类型；空白表示旧客户端未携带该字段，非法字面量按参数错误拒绝。
     */
    public static AssignmentTargetType parse(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return valueOf(raw.trim());
        } catch (IllegalArgumentException exception) {
            throw new BusinessException(40000, "布置目标类型非法");
        }
    }
}
