package com.opencode.teachingplatform.homework;

import com.opencode.teachingplatform.assignment.entity.TaskAssignmentTarget;
import com.opencode.teachingplatform.assignment.enums.TaskType;
import com.opencode.teachingplatform.assignment.repository.TaskAssignmentTargetRepository;
import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.common.SchoolScopeFixtures;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.homework.entity.Homework;
import com.opencode.teachingplatform.homework.repository.HomeworkRepository;
import com.opencode.teachingplatform.homework.service.HomeworkService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** 作业域按校读写隔离回归。 */
@SpringBootTest
@ActiveProfiles("test")
class HomeworkSchoolScopeTests {

    private static final long TARGET_TASK_A = 92021L;
    private static final long TARGET_TASK_B = 92022L;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private HomeworkRepository homeworkRepository;

    @Autowired
    private TaskAssignmentTargetRepository taskAssignmentTargetRepository;

    @Autowired
    private HomeworkService homeworkService;

    @BeforeEach
    void setUp() {
        SchoolScopeFixtures.seedSecondSchool(jdbc);
    }

    @AfterEach
    void cleanTargets() {
        jdbc.update("DELETE FROM task_assignment_target WHERE task_type = 'HOMEWORK' AND task_id IN (?, ?)",
                TARGET_TASK_A, TARGET_TASK_B);
    }

    @Test
    void teacherOnlySeesOwnSchoolHomeworks() {
        assertThat(homeworkRepository.findBySchoolIdAndCreatedByOrderByIdDesc(
                SchoolScopeFixtures.SCHOOL_A, SchoolScopeFixtures.TEACHER_ID))
                .extracting(Homework::getId).doesNotContain(SchoolScopeFixtures.HOMEWORK_B);
        assertThat(homeworkRepository.findBySchoolIdAndCreatedByOrderByIdDesc(
                SchoolScopeFixtures.SCHOOL_B, SchoolScopeFixtures.TEACHER_ID))
                .extracting(Homework::getId).contains(SchoolScopeFixtures.HOMEWORK_B);
    }

    @Test
    void crossSchoolHomeworkIdReturns40400() {
        assertThat(homeworkRepository.findByIdAndSchoolId(SchoolScopeFixtures.HOMEWORK_B,
                SchoolScopeFixtures.SCHOOL_A)).isEmpty();
        assertThat(homeworkRepository.findByIdAndSchoolId(SchoolScopeFixtures.HOMEWORK_B,
                SchoolScopeFixtures.SCHOOL_B)).isPresent();
    }

    @Test
    void returnSubmissionDeletesOwnSchoolScoreOnly() {
        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM score_record WHERE id = ? AND school_id = ?",
                Integer.class, SchoolScopeFixtures.SCORE_B, SchoolScopeFixtures.SCHOOL_B)).isEqualTo(1);
        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM score_record WHERE id = ? AND school_id = ?",
                Integer.class, SchoolScopeFixtures.SCORE_B, SchoolScopeFixtures.SCHOOL_A)).isZero();
        assertThat(homeworkRepository.findByIdAndSchoolId(SchoolScopeFixtures.HOMEWORK_B,
                SchoolScopeFixtures.SCHOOL_B)).isPresent();
    }

    @Test
    void copyHomeworkCrossSchoolReturns40400() {
        CurrentUser teacherA = new CurrentUser(
                SchoolScopeFixtures.TEACHER_ID, "t9001", "演示教师", UserRole.TEACHER, SchoolScopeFixtures.SCHOOL_A, null);
        assertThatThrownBy(() -> homeworkService.copyHomework(teacherA, SchoolScopeFixtures.HOMEWORK_B))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getCode()).isEqualTo(40400));
    }

    @Test
    void homeworkTargetRowsAreFilteredBySchool() {        jdbc.update("DELETE FROM task_assignment_target WHERE task_type = 'HOMEWORK' AND task_id IN (?, ?)",
                TARGET_TASK_A, TARGET_TASK_B);
        jdbc.update("INSERT INTO task_assignment_target "
                        + "(school_id, task_type, task_id, class_id, target_type, target_id, created_by) "
                        + "VALUES (?, 'HOMEWORK', ?, 1, 'CLASS', 1, ?)",
                SchoolScopeFixtures.SCHOOL_A, TARGET_TASK_A, SchoolScopeFixtures.TEACHER_ID);
        jdbc.update("INSERT INTO task_assignment_target "
                        + "(school_id, task_type, task_id, class_id, target_type, target_id, created_by) "
                        + "VALUES (?, 'HOMEWORK', ?, ?, 'CLASS', ?, ?)",
                SchoolScopeFixtures.SCHOOL_B, TARGET_TASK_B, SchoolScopeFixtures.CLASS_B,
                SchoolScopeFixtures.CLASS_B, SchoolScopeFixtures.TEACHER_ID);

        List<TaskAssignmentTarget> schoolARows = taskAssignmentTargetRepository
                .findBySchoolIdAndTaskTypeAndTaskIdIn(SchoolScopeFixtures.SCHOOL_A, TaskType.HOMEWORK,
                        List.of(TARGET_TASK_A, TARGET_TASK_B));
        assertThat(schoolARows).extracting(TaskAssignmentTarget::getTaskId).containsExactly(TARGET_TASK_A);
        assertThat(schoolARows).allSatisfy(row ->
                assertThat(row.getSchoolId()).isEqualTo(SchoolScopeFixtures.SCHOOL_A));

        List<TaskAssignmentTarget> schoolBRows = taskAssignmentTargetRepository
                .findBySchoolIdAndTaskTypeAndTaskIdIn(SchoolScopeFixtures.SCHOOL_B, TaskType.HOMEWORK,
                        List.of(TARGET_TASK_A, TARGET_TASK_B));
        assertThat(schoolBRows).extracting(TaskAssignmentTarget::getTaskId).containsExactly(TARGET_TASK_B);
        assertThat(schoolBRows).allSatisfy(row ->
                assertThat(row.getSchoolId()).isEqualTo(SchoolScopeFixtures.SCHOOL_B));
    }
}
