package com.opencode.teachingplatform.assignment.service;

import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.auth.repository.SysUserRepository;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.assignment.dto.TargetSpec;
import com.opencode.teachingplatform.assignment.dto.TargetView;
import com.opencode.teachingplatform.assignment.entity.TaskAssignmentTarget;
import com.opencode.teachingplatform.assignment.enums.AssignmentTargetType;
import com.opencode.teachingplatform.assignment.enums.TaskType;
import com.opencode.teachingplatform.assignment.repository.TaskAssignmentTargetRepository;
import com.opencode.teachingplatform.clazz.repository.ClassRoomRepository;
import com.opencode.teachingplatform.clazz.service.ClassAccessService;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.student.repository.ClassMemberRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 三域共用的布置目标解析、写入与可见性服务。
 *
 * <p>只依赖 clazz / student / auth / common，不感知实验、作业、考试的实体与仓储；
 * 三域主表的 class_id 仍是租户与鉴权依据，目标行只表达「整班或点名到谁」。</p>
 */
@Service
public class TaskAssignmentTargetService {

    private final ClassRoomRepository classRoomRepository;
    private final ClassAccessService classAccessService;
    private final ClassMemberRepository classMemberRepository;
    private final SysUserRepository sysUserRepository;
    private final TaskAssignmentTargetRepository targetRepository;

    public TaskAssignmentTargetService(ClassRoomRepository classRoomRepository,
                                       ClassAccessService classAccessService,
                                       ClassMemberRepository classMemberRepository,
                                       SysUserRepository sysUserRepository,
                                       TaskAssignmentTargetRepository targetRepository) {
        this.classRoomRepository = classRoomRepository;
        this.classAccessService = classAccessService;
        this.classMemberRepository = classMemberRepository;
        this.sysUserRepository = sysUserRepository;
        this.targetRepository = targetRepository;
    }

    /**
     * 把请求中的可选字段归一化为唯一解释；非法组合在进入主表写入前拒绝。
     */
    public TargetSpec parse(String targetType, List<Long> studentIds) {
        AssignmentTargetType type = AssignmentTargetType.parse(targetType);
        List<Long> ids = studentIds == null ? List.of() : studentIds;
        if (type == null) {
            if (!ids.isEmpty()) {
                throw new BusinessException(40000, "未指定布置目标类型时不能传学生列表");
            }
            return TargetSpec.legacyClass();
        }
        if (type == AssignmentTargetType.CLASS) {
            if (!ids.isEmpty()) {
                throw new BusinessException(40000, "整班布置不能携带学生列表");
            }
            return new TargetSpec(AssignmentTargetType.CLASS, List.of(), true);
        }
        if (ids.isEmpty()) {
            throw new BusinessException(40000, "点名布置至少选择 1 名学生");
        }
        Set<Long> seen = new HashSet<>();
        List<Long> normalized = new ArrayList<>();
        for (Long studentId : ids) {
            if (studentId == null) {
                throw new BusinessException(40000, "学生列表包含无效学生 ID");
            }
            if (!seen.add(studentId)) {
                throw new BusinessException(40000, "学生列表存在重复项");
            }
            normalized.add(studentId);
        }
        return new TargetSpec(AssignmentTargetType.STUDENT, List.copyOf(normalized), true);
    }

    /**
     * 把已存在任务的布置目标读回为可写入副本的 TargetSpec。
     *
     * <p>无目标行的历史任务按整班解释；副本统一写成 specified=true，由 resolveAndSave 生成显式目标行。</p>
     */
    public TargetSpec copyTarget(Long schoolId, TaskType taskType, Long taskId) {
        List<TaskAssignmentTarget> rows = targetRepository
                .findBySchoolIdAndTaskTypeAndTaskId(schoolId, taskType, taskId);
        if (rows.isEmpty()) {
            return new TargetSpec(AssignmentTargetType.CLASS, List.of(), true);
        }
        if (rows.stream().anyMatch(row -> row.getTargetType() == AssignmentTargetType.STUDENT)) {
            List<Long> studentIds = rows.stream()
                    .filter(row -> row.getTargetType() == AssignmentTargetType.STUDENT)
                    .map(TaskAssignmentTarget::getTargetId)
                    .distinct()
                    .sorted()
                    .toList();
            return new TargetSpec(AssignmentTargetType.STUDENT, studentIds, true);
        }
        return new TargetSpec(AssignmentTargetType.CLASS, List.of(), true);
    }

    /**
     * 跨校班级必须在 ClassAccessService 的 40300 之前判定为 40400。
     */
    public void requireClassInSchool(CurrentUser currentUser, Long classId) {
        if (classId == null || classRoomRepository.findByIdAndSchoolId(classId, currentUser.schoolId()).isEmpty()) {
            throw new BusinessException(40400, "班级不存在");
        }
    }

    /**
     * 先校验全班合法性，再在同一事务内整组替换目标行；目标未显式携带时保留原样。
     */
    @Transactional(propagation = Propagation.REQUIRED)
    public void resolveAndSave(CurrentUser currentUser, TaskType taskType, Long taskId, Long classId,
                               TargetSpec spec) {
        requireClassInSchool(currentUser, classId);
        classAccessService.assertTeacherAssignedToClass(currentUser, classId);
        if (!spec.specified()) {
            return;
        }
        if (spec.type() == AssignmentTargetType.STUDENT) {
            for (Long studentId : spec.studentIds()) {
                if (sysUserRepository.findByIdAndSchoolIdAndRole(studentId, currentUser.schoolId(),
                        UserRole.STUDENT).isEmpty()) {
                    throw new BusinessException(40400, "学生不存在");
                }
                if (classMemberRepository.findByClassIdAndStudentUserId(classId, studentId).isEmpty()) {
                    throw new BusinessException(40400, "学生不属于该班级");
                }
            }
        }
        targetRepository.deleteBySchoolIdAndTaskTypeAndTaskId(currentUser.schoolId(), taskType, taskId);
        targetRepository.flush();
        if (spec.type() == AssignmentTargetType.CLASS) {
            targetRepository.save(new TaskAssignmentTarget(currentUser.schoolId(), taskType, taskId, classId,
                    AssignmentTargetType.CLASS, classId, currentUser.id()));
            return;
        }
        for (Long studentId : spec.studentIds()) {
            targetRepository.save(new TaskAssignmentTarget(currentUser.schoolId(), taskType, taskId, classId,
                    AssignmentTargetType.STUDENT, studentId, currentUser.id()));
        }
    }

    /**
     * 教师回显：没有目标行的历史任务按整班解释，点名任务返回排序后的学生 ID。
     */
    public TargetView describe(Long schoolId, TaskType taskType, Long taskId) {
        List<TaskAssignmentTarget> rows = targetRepository.findBySchoolIdAndTaskTypeAndTaskId(schoolId, taskType, taskId);
        if (rows.isEmpty() || rows.stream().anyMatch(row -> row.getTargetType() == AssignmentTargetType.CLASS)) {
            return new TargetView(AssignmentTargetType.CLASS.name(), 0, List.of());
        }
        List<Long> studentIds = rows.stream()
                .map(TaskAssignmentTarget::getTargetId)
                .sorted()
                .toList();
        return new TargetView(AssignmentTargetType.STUDENT.name(), studentIds.size(), studentIds);
    }

    /**
     * 学生列表可见集合：班级成员关系由调用方校验，本方法只按目标行过滤。
     */
    public Set<Long> visibleTaskIds(Long schoolId, TaskType taskType, Collection<Long> taskIds,
                                    Long studentUserId) {
        if (taskIds == null || taskIds.isEmpty()) {
            return Set.of();
        }
        Map<Long, List<TaskAssignmentTarget>> grouped = targetRepository
                .findBySchoolIdAndTaskTypeAndTaskIdIn(schoolId, taskType, taskIds)
                .stream()
                .collect(Collectors.groupingBy(TaskAssignmentTarget::getTaskId));
        return taskIds.stream()
                .filter(taskId -> {
                    List<TaskAssignmentTarget> rows = grouped.get(taskId);
                    if (rows == null || rows.isEmpty()
                            || rows.stream().anyMatch(row -> row.getTargetType() == AssignmentTargetType.CLASS)) {
                        return true;
                    }
                    return rows.stream().anyMatch(row -> row.getTargetType() == AssignmentTargetType.STUDENT
                            && Objects.equals(row.getTargetId(), studentUserId));
                })
                .collect(Collectors.toSet());
    }

    public boolean isVisibleToStudent(Long schoolId, TaskType taskType, Long taskId, Long studentUserId) {
        return visibleTaskIds(schoolId, taskType, List.of(taskId), studentUserId).contains(taskId);
    }

    /**
     * 有提交 / 作答时比较目标是否变化；旧请求未携带目标字段时视为未变更。
     */
    public boolean sameTarget(Long schoolId, TaskType taskType, Long taskId, TargetSpec spec) {
        if (!spec.specified()) {
            return true;
        }
        TargetView current = describe(schoolId, taskType, taskId);
        if (!spec.type().name().equals(current.targetType())) {
            return false;
        }
        if (spec.type() == AssignmentTargetType.CLASS) {
            return true;
        }
        return new HashSet<>(spec.studentIds()).equals(new HashSet<>(current.studentIds()));
    }
}
