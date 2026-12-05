package com.opencode.teachingplatform.assignment.enums;

/**
 * 共用布置目标表所指向的任务类型。
 *
 * <p>与实验、作业、考试三张主表一一对应；不覆盖课件侧 courseware_assignment 的目标语义。</p>
 */
public enum TaskType {
    LAB,
    HOMEWORK,
    EXAM
}
