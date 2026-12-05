package com.opencode.teachingplatform.assignment.repository;

import com.opencode.teachingplatform.assignment.entity.TaskAssignmentTarget;
import com.opencode.teachingplatform.assignment.enums.TaskType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

/**
 * 布置目标仓储：所有查询都显式带 schoolId，避免跨校读到目标行。
 */
public interface TaskAssignmentTargetRepository extends JpaRepository<TaskAssignmentTarget, Long> {

    List<TaskAssignmentTarget> findBySchoolIdAndTaskTypeAndTaskIdIn(Long schoolId, TaskType taskType,
                                                                    Collection<Long> taskIds);

    List<TaskAssignmentTarget> findBySchoolIdAndTaskTypeAndTaskId(Long schoolId, TaskType taskType, Long taskId);

    void deleteBySchoolIdAndTaskTypeAndTaskId(Long schoolId, TaskType taskType, Long taskId);
}
