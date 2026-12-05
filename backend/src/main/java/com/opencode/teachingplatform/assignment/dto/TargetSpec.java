package com.opencode.teachingplatform.assignment.dto;

import com.opencode.teachingplatform.assignment.enums.AssignmentTargetType;

import java.util.List;

/**
 * 归一化后的布置目标。
 *
 * <p>{@code specified=false} 表示请求未携带 targetType：旧客户端语义为整班，创建时不写目标行、
 * 更新时保留原目标，避免只改其他字段的老请求静默把点名任务改成整班。</p>
 */
public record TargetSpec(AssignmentTargetType type, List<Long> studentIds, boolean specified) {

    public static TargetSpec legacyClass() {
        return new TargetSpec(AssignmentTargetType.CLASS, List.of(), false);
    }
}
