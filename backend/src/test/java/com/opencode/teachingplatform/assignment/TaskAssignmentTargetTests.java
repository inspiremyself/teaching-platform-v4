package com.opencode.teachingplatform.assignment;

import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.assignment.dto.TargetSpec;
import com.opencode.teachingplatform.assignment.dto.TargetView;
import com.opencode.teachingplatform.assignment.entity.TaskAssignmentTarget;
import com.opencode.teachingplatform.assignment.enums.AssignmentTargetType;
import com.opencode.teachingplatform.assignment.enums.TaskType;
import com.opencode.teachingplatform.assignment.repository.TaskAssignmentTargetRepository;
import com.opencode.teachingplatform.assignment.service.TaskAssignmentTargetService;
import com.opencode.teachingplatform.common.SchoolScopeFixtures;
import com.opencode.teachingplatform.common.exception.BusinessException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** 共用布置目标服务：参数归一化、目标行展开、跨校校验与学生可见性。 */
@SpringBootTest
@ActiveProfiles("test")
@Transactional
class TaskAssignmentTargetTests {

    private static final long SCHOOL_ID = 1L;
    private static final long CLASS_ID = 1L;
    private static final long TEACHER_ID = 1L;
    private static final long STUDENT_ID = 2L;
    private static final long OTHER_STUDENT_ID = 930001L;
    private static final long SECOND_STUDENT_ID = 930002L;
    private static final long SCHOOL_B_STUDENT_ID = 930003L;

    @Autowired
    private TaskAssignmentTargetService service;

    @Autowired
    private TaskAssignmentTargetRepository repository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void cleanRows() {
        jdbcTemplate.update("DELETE FROM task_assignment_target WHERE task_id >= ?", 900000);
        jdbcTemplate.update("DELETE FROM class_member WHERE id >= ?", 930000);
        jdbcTemplate.update("DELETE FROM sys_user WHERE id >= ?", 930000);
    }

    @Test
    void parseAppliesAllDefaultAndExplicitCombinations() {
        TargetSpec legacy = service.parse(null, null);
        assertThat(legacy.type()).isEqualTo(AssignmentTargetType.CLASS);
        assertThat(legacy.specified()).isFalse();

        TargetSpec explicitClass = service.parse("CLASS", List.of());
        assertThat(explicitClass.type()).isEqualTo(AssignmentTargetType.CLASS);
        assertThat(explicitClass.specified()).isTrue();
        assertThat(explicitClass.studentIds()).isEmpty();

        TargetSpec named = service.parse("STUDENT", List.of(2L, 3L));
        assertThat(named.type()).isEqualTo(AssignmentTargetType.STUDENT);
        assertThat(named.studentIds()).containsExactly(2L, 3L);

        assertBadRequest(() -> service.parse(null, List.of(2L)), "未指定布置目标类型时不能传学生列表");
        assertBadRequest(() -> service.parse("CLASS", List.of(2L)), "整班布置不能携带学生列表");
        assertBadRequest(() -> service.parse("STUDENT", List.of()), "点名布置至少选择 1 名学生");
        assertBadRequest(() -> service.parse("STUDENT", List.of(2L, 2L)), "学生列表存在重复项");
        assertBadRequest(() -> service.parse("GROUP", List.of(2L)), "布置目标类型非法");
    }

    @Test
    void resolveAndSaveExpandsClassAndStudentRows() {
        seedStudent(OTHER_STUDENT_ID, SCHOOL_ID, "s930001", "甲学生");
        seedClassMember(930001L, OTHER_STUDENT_ID);
        seedStudent(SECOND_STUDENT_ID, SCHOOL_ID, "s930002", "乙学生");
        seedClassMember(930002L, SECOND_STUDENT_ID);

        service.resolveAndSave(teacher(), TaskType.LAB, 900101L, CLASS_ID,
                service.parse("CLASS", List.of()));
        List<TaskAssignmentTarget> classRows = repository.findBySchoolIdAndTaskTypeAndTaskId(
                SCHOOL_ID, TaskType.LAB, 900101L);
        assertThat(classRows).hasSize(1);
        assertThat(classRows.get(0).getTargetType()).isEqualTo(AssignmentTargetType.CLASS);
        assertThat(classRows.get(0).getTargetId()).isEqualTo(CLASS_ID);

        service.resolveAndSave(teacher(), TaskType.LAB, 900101L, CLASS_ID,
                service.parse("STUDENT", List.of(OTHER_STUDENT_ID, SECOND_STUDENT_ID)));
        List<TaskAssignmentTarget> namedRows = repository.findBySchoolIdAndTaskTypeAndTaskId(
                SCHOOL_ID, TaskType.LAB, 900101L);
        assertThat(namedRows).hasSize(2)
                .allSatisfy(row -> assertThat(row.getTargetType()).isEqualTo(AssignmentTargetType.STUDENT))
                .extracting(TaskAssignmentTarget::getTargetId)
                .containsExactlyInAnyOrder(OTHER_STUDENT_ID, SECOND_STUDENT_ID);

        assertThatThrownBy(() -> service.resolveAndSave(teacher(), TaskType.LAB, 900102L, CLASS_ID,
                service.parse("STUDENT", List.of(OTHER_STUDENT_ID, OTHER_STUDENT_ID))))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getCode()).isEqualTo(40000));
        assertThat(repository.findBySchoolIdAndTaskTypeAndTaskId(SCHOOL_ID, TaskType.LAB, 900102L)).isEmpty();
    }

    @Test
    void resolveAndSaveRejectsCrossSchoolClassAndStudent() {
        SchoolScopeFixtures.seedSecondSchool(jdbcTemplate);
        seedStudent(SCHOOL_B_STUDENT_ID, SchoolScopeFixtures.SCHOOL_B, "s930003", "B校学生");
        jdbcTemplate.update("INSERT INTO class_member (id, class_id, student_user_id, joined_at) "
                + "VALUES (?, ?, ?, CURRENT_TIMESTAMP)", 930003L, CLASS_ID, SCHOOL_B_STUDENT_ID);

        assertThatThrownBy(() -> service.resolveAndSave(teacher(), TaskType.LAB, 900103L,
                SchoolScopeFixtures.CLASS_B, service.parse("CLASS", List.of())))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getCode()).isEqualTo(40400));

        jdbcTemplate.update("INSERT INTO class_room (name, code, status, school_id) "
                + "VALUES ('A校未任教班级', 'CLASS-A-9304', 'ACTIVE', ?)", SCHOOL_ID);
        Long unassignedClassId = jdbcTemplate.queryForObject(
                "SELECT id FROM class_room WHERE code = ?", Long.class, "CLASS-A-9304");
        assertThatThrownBy(() -> service.resolveAndSave(teacher(), TaskType.LAB, 900104L,
                unassignedClassId, service.parse("CLASS", List.of())))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getCode()).isEqualTo(40300));

        assertThatThrownBy(() -> service.resolveAndSave(teacher(), TaskType.LAB, 900105L, CLASS_ID,
                service.parse("STUDENT", List.of(SCHOOL_B_STUDENT_ID))))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getCode()).isEqualTo(40400));
    }

    @Test
    void copyTargetReadsClassAndStudentRows() {
        assertThat(service.copyTarget(SCHOOL_ID, TaskType.LAB, 900301L))
                .isEqualTo(new TargetSpec(AssignmentTargetType.CLASS, List.of(), true));

        repository.save(row(900302L, AssignmentTargetType.CLASS, CLASS_ID));
        assertThat(service.copyTarget(SCHOOL_ID, TaskType.LAB, 900302L))
                .isEqualTo(new TargetSpec(AssignmentTargetType.CLASS, List.of(), true));

        repository.save(row(900303L, AssignmentTargetType.STUDENT, OTHER_STUDENT_ID));
        repository.save(row(900303L, AssignmentTargetType.STUDENT, STUDENT_ID));
        repository.flush();
        assertThat(service.copyTarget(SCHOOL_ID, TaskType.LAB, 900303L))
                .isEqualTo(new TargetSpec(AssignmentTargetType.STUDENT,
                        List.of(STUDENT_ID, OTHER_STUDENT_ID), true));
    }

    @Test
    void visibleTaskIdsIncludesLegacyClassAndNamedRowsOnly() {
        seedStudent(OTHER_STUDENT_ID, SCHOOL_ID, "s930001", "甲学生");
        repository.save(row(900201L, AssignmentTargetType.CLASS, CLASS_ID));
        repository.save(row(900202L, AssignmentTargetType.CLASS, CLASS_ID));
        repository.save(row(900203L, AssignmentTargetType.STUDENT, STUDENT_ID));
        repository.save(row(900204L, AssignmentTargetType.STUDENT, OTHER_STUDENT_ID));
        repository.flush();

        assertThat(service.visibleTaskIds(SCHOOL_ID, TaskType.LAB,
                List.of(900201L, 900202L, 900203L, 900204L), STUDENT_ID))
                .containsExactlyInAnyOrder(900201L, 900202L, 900203L);
        assertThat(service.visibleTaskIds(SCHOOL_ID, TaskType.LAB,
                List.of(900201L, 900202L, 900203L, 900204L), OTHER_STUDENT_ID))
                .containsExactlyInAnyOrder(900201L, 900202L, 900204L);
        assertThat(service.isVisibleToStudent(SCHOOL_ID, TaskType.LAB, 900204L, STUDENT_ID)).isFalse();
        assertThat(service.isVisibleToStudent(SCHOOL_ID, TaskType.LAB, 900201L, STUDENT_ID)).isTrue();

        TargetView named = service.describe(SCHOOL_ID, TaskType.LAB, 900204L);
        assertThat(named.targetType()).isEqualTo("STUDENT");
        assertThat(named.targetCount()).isEqualTo(1);
        assertThat(named.studentIds()).containsExactly(OTHER_STUDENT_ID);
        assertThat(service.sameTarget(SCHOOL_ID, TaskType.LAB, 900204L,
                service.parse("STUDENT", List.of(OTHER_STUDENT_ID)))).isTrue();
        assertThat(service.sameTarget(SCHOOL_ID, TaskType.LAB, 900204L,
                service.parse("STUDENT", List.of(STUDENT_ID)))).isFalse();
    }

    private CurrentUser teacher() {
        return new CurrentUser(TEACHER_ID, "t9001", "演示教师", UserRole.TEACHER, SCHOOL_ID, null);
    }

    private TaskAssignmentTarget row(long taskId, AssignmentTargetType targetType, long targetId) {
        return new TaskAssignmentTarget(SCHOOL_ID, TaskType.LAB, taskId, CLASS_ID, targetType, targetId, TEACHER_ID);
    }

    private void seedStudent(long id, long schoolId, String username, String displayName) {
        jdbcTemplate.update("INSERT INTO sys_user (id, school_id, username, password_hash, role, display_name, status) "
                        + "VALUES (?, ?, ?, '{noop}test', 'STUDENT', ?, 'ACTIVE')",
                id, schoolId, username, displayName);
    }

    private void seedClassMember(long id, long studentId) {
        jdbcTemplate.update("INSERT INTO class_member (id, class_id, student_user_id, joined_at) "
                + "VALUES (?, ?, ?, CURRENT_TIMESTAMP)", id, CLASS_ID, studentId);
    }

    private void assertBadRequest(Runnable action, String message) {
        assertThatThrownBy(action::run)
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    assertThat(((BusinessException) ex).getCode()).isEqualTo(40000);
                    assertThat(ex).hasMessage(message);
                });
    }
}
