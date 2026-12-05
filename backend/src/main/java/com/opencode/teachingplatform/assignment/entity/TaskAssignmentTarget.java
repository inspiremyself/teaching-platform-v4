package com.opencode.teachingplatform.assignment.entity;

import com.opencode.teachingplatform.assignment.enums.AssignmentTargetType;
import com.opencode.teachingplatform.assignment.enums.TaskType;
import com.opencode.teachingplatform.common.model.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

/**
 * 三域共用的布置目标行。
 *
 * <p>CLASS 行的 target_id 为 class_id，STUDENT 行的 target_id 为 student_user_id；
 * 多态设计不建指向任务表或学生的数据库外键，完整性由服务层按班级成员关系校验。</p>
 */
@Entity
@Table(name = "task_assignment_target")
public class TaskAssignmentTarget extends BaseEntity {

    @Column(name = "school_id", nullable = false)
    private Long schoolId;

    @Enumerated(EnumType.STRING)
    @Column(name = "task_type", nullable = false, length = 16)
    private TaskType taskType;

    @Column(name = "task_id", nullable = false)
    private Long taskId;

    @Column(name = "class_id", nullable = false)
    private Long classId;

    @Enumerated(EnumType.STRING)
    @Column(name = "target_type", nullable = false, length = 16)
    private AssignmentTargetType targetType;

    @Column(name = "target_id", nullable = false)
    private Long targetId;

    @Column(name = "created_by", nullable = false)
    private Long createdBy;

    public TaskAssignmentTarget() {
    }

    public TaskAssignmentTarget(Long schoolId, TaskType taskType, Long taskId, Long classId,
                                AssignmentTargetType targetType, Long targetId, Long createdBy) {
        this.schoolId = schoolId;
        this.taskType = taskType;
        this.taskId = taskId;
        this.classId = classId;
        this.targetType = targetType;
        this.targetId = targetId;
        this.createdBy = createdBy;
    }

    public Long getSchoolId() {
        return schoolId;
    }

    public void setSchoolId(Long schoolId) {
        this.schoolId = schoolId;
    }

    public TaskType getTaskType() {
        return taskType;
    }

    public void setTaskType(TaskType taskType) {
        this.taskType = taskType;
    }

    public Long getTaskId() {
        return taskId;
    }

    public void setTaskId(Long taskId) {
        this.taskId = taskId;
    }

    public Long getClassId() {
        return classId;
    }

    public void setClassId(Long classId) {
        this.classId = classId;
    }

    public AssignmentTargetType getTargetType() {
        return targetType;
    }

    public void setTargetType(AssignmentTargetType targetType) {
        this.targetType = targetType;
    }

    public Long getTargetId() {
        return targetId;
    }

    public void setTargetId(Long targetId) {
        this.targetId = targetId;
    }

    public Long getCreatedBy() {
        return createdBy;
    }

    public void setCreatedBy(Long createdBy) {
        this.createdBy = createdBy;
    }
}
