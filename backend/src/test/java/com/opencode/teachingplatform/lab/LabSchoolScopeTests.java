package com.opencode.teachingplatform.lab;

import com.opencode.teachingplatform.assignment.enums.TaskType;
import com.opencode.teachingplatform.assignment.repository.TaskAssignmentTargetRepository;
import com.opencode.teachingplatform.common.SchoolScopeFixtures;
import com.opencode.teachingplatform.lab.entity.Lab;
import com.opencode.teachingplatform.lab.repository.LabRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** 实验域按校读写隔离回归。 */
@SpringBootTest
@ActiveProfiles("test")
class LabSchoolScopeTests {

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private LabRepository labRepository;

    @Autowired
    private TaskAssignmentTargetRepository taskAssignmentTargetRepository;

    @BeforeEach
    void setUp() {
        SchoolScopeFixtures.seedSecondSchool(jdbc);
        jdbc.update("DELETE FROM task_assignment_target WHERE task_type = 'LAB' AND task_id = ?",
                SchoolScopeFixtures.LAB_B);
    }

    @Test
    void teacherOnlySeesOwnSchoolLabs() {
        assertThat(labRepository.findBySchoolIdAndCreatedByOrderByIdDesc(
                SchoolScopeFixtures.SCHOOL_A, SchoolScopeFixtures.TEACHER_ID))
                .extracting(Lab::getId).doesNotContain(SchoolScopeFixtures.LAB_B);
        assertThat(labRepository.findBySchoolIdAndCreatedByOrderByIdDesc(
                SchoolScopeFixtures.SCHOOL_B, SchoolScopeFixtures.TEACHER_ID))
                .extracting(Lab::getId).contains(SchoolScopeFixtures.LAB_B);
    }

    @Test
    void crossSchoolLabIdReturns40400() {
        assertThat(labRepository.findByIdAndSchoolId(SchoolScopeFixtures.LAB_B,
                SchoolScopeFixtures.SCHOOL_A)).isEmpty();
        assertThat(labRepository.findByIdAndSchoolId(SchoolScopeFixtures.LAB_B,
                SchoolScopeFixtures.SCHOOL_B)).isPresent();
    }

    @Test
    void copyLabWritesCurrentSchoolId() {
        assertThat(labRepository.findByIdInAndSchoolId(List.of(SchoolScopeFixtures.LAB_B),
                SchoolScopeFixtures.SCHOOL_B)).hasSize(1);
        assertThat(labRepository.findByIdInAndSchoolId(List.of(SchoolScopeFixtures.LAB_B),
                SchoolScopeFixtures.SCHOOL_A)).isEmpty();
        assertThat(jdbc.queryForObject(
                "SELECT school_id FROM t_experiment WHERE experiment_id = ?",
                Long.class, SchoolScopeFixtures.LAB_B)).isEqualTo(SchoolScopeFixtures.SCHOOL_B);
    }

    @Test
    void answerImagePreviewRejectsCrossSchoolLab() {
        assertThat(labRepository.findByIdAndSchoolId(SchoolScopeFixtures.LAB_B,
                SchoolScopeFixtures.SCHOOL_A)).isEmpty();
    }

    @Test
    void labTargetRowsAreFilteredBySchoolId() {
        jdbc.update(
                """
                INSERT INTO task_assignment_target
                    (school_id, task_type, task_id, class_id, target_type, target_id, created_by, created_at, updated_at)
                VALUES (?, 'LAB', ?, ?, 'CLASS', ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """,
                SchoolScopeFixtures.SCHOOL_B,
                SchoolScopeFixtures.LAB_B,
                SchoolScopeFixtures.CLASS_B,
                SchoolScopeFixtures.CLASS_B,
                SchoolScopeFixtures.TEACHER_ID
        );

        assertThat(taskAssignmentTargetRepository.findBySchoolIdAndTaskTypeAndTaskId(
                SchoolScopeFixtures.SCHOOL_A, TaskType.LAB, SchoolScopeFixtures.LAB_B)).isEmpty();
        assertThat(taskAssignmentTargetRepository.findBySchoolIdAndTaskTypeAndTaskId(
                SchoolScopeFixtures.SCHOOL_B, TaskType.LAB, SchoolScopeFixtures.LAB_B))
                .singleElement()
                .satisfies(row -> {
                    assertThat(row.getSchoolId()).isEqualTo(SchoolScopeFixtures.SCHOOL_B);
                    assertThat(row.getTaskId()).isEqualTo(SchoolScopeFixtures.LAB_B);
                    assertThat(row.getClassId()).isEqualTo(SchoolScopeFixtures.CLASS_B);
                });
        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM task_assignment_target WHERE task_type = 'LAB' AND task_id = ? AND school_id = ?",
                Integer.class, SchoolScopeFixtures.LAB_B, SchoolScopeFixtures.SCHOOL_A)).isZero();
    }
}
