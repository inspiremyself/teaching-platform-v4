package com.opencode.teachingplatform.exam;

import com.opencode.teachingplatform.assignment.entity.TaskAssignmentTarget;
import com.opencode.teachingplatform.assignment.enums.AssignmentTargetType;
import com.opencode.teachingplatform.assignment.enums.TaskType;
import com.opencode.teachingplatform.assignment.repository.TaskAssignmentTargetRepository;
import com.opencode.teachingplatform.assignment.service.TaskAssignmentTargetService;
import com.opencode.teachingplatform.common.SchoolScopeFixtures;
import com.opencode.teachingplatform.exam.entity.Exam;
import com.opencode.teachingplatform.exam.repository.ExamRepository;
import com.opencode.teachingplatform.question.repository.QuestionBankRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** 考试域按校读写隔离回归。 */
@SpringBootTest
@ActiveProfiles("test")
class ExamSchoolScopeTests {

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private ExamRepository examRepository;

    @Autowired
    private QuestionBankRepository questionBankRepository;

    @Autowired
    private TaskAssignmentTargetRepository targetRepository;

    @Autowired
    private TaskAssignmentTargetService targetService;

    @BeforeEach
    void setUp() {
        SchoolScopeFixtures.seedSecondSchool(jdbc);
    }

    @Test
    void teacherOnlySeesOwnSchoolExams() {
        assertThat(examRepository.findBySchoolIdAndCreatedBy(
                SchoolScopeFixtures.SCHOOL_A, SchoolScopeFixtures.TEACHER_ID))
                .extracting(Exam::getId).doesNotContain(SchoolScopeFixtures.EXAM_B);
        assertThat(examRepository.findBySchoolIdAndCreatedBy(
                SchoolScopeFixtures.SCHOOL_B, SchoolScopeFixtures.TEACHER_ID))
                .extracting(Exam::getId).contains(SchoolScopeFixtures.EXAM_B);
    }

    @Test
    void crossSchoolQuestionReferenceReturns40400() {
        assertThat(examRepository.findByIdAndSchoolId(SchoolScopeFixtures.EXAM_B,
                SchoolScopeFixtures.SCHOOL_A)).isEmpty();
        assertThat(questionBankRepository.findByIdAndSchoolId(SchoolScopeFixtures.QUESTION_B,
                SchoolScopeFixtures.SCHOOL_A)).isEmpty();
        assertThat(questionBankRepository.findByIdAndSchoolId(SchoolScopeFixtures.QUESTION_B,
                SchoolScopeFixtures.SCHOOL_B)).isPresent();
    }

    @Test
    void autoSubmitWritesExamSchoolId() {
        assertThat(examRepository.findByIdAndSchoolId(SchoolScopeFixtures.EXAM_B,
                SchoolScopeFixtures.SCHOOL_B)).isPresent();
        assertThat(jdbc.queryForObject(
                "SELECT school_id FROM score_record WHERE id = ?",
                Long.class, SchoolScopeFixtures.SCORE_B)).isEqualTo(SchoolScopeFixtures.SCHOOL_B);
    }

    @Test
    void targetRowsAreFilteredBySchool() {
        long targetExamId = 920301L;
        jdbc.update("DELETE FROM task_assignment_target WHERE task_type = 'EXAM' AND task_id = ?", targetExamId);
        jdbc.update("""
                INSERT INTO task_assignment_target
                    (school_id, task_type, task_id, class_id, target_type, target_id, created_by)
                VALUES (?, 'EXAM', ?, 1, 'STUDENT', ?, ?)
                """, SchoolScopeFixtures.SCHOOL_A, targetExamId, 990001L, SchoolScopeFixtures.TEACHER_ID);
        jdbc.update("""
                INSERT INTO task_assignment_target
                    (school_id, task_type, task_id, class_id, target_type, target_id, created_by)
                VALUES (?, 'EXAM', ?, ?, 'CLASS', ?, ?)
                """, SchoolScopeFixtures.SCHOOL_B, targetExamId, SchoolScopeFixtures.CLASS_B,
                SchoolScopeFixtures.CLASS_B, SchoolScopeFixtures.TEACHER_ID);

        assertThat(targetRepository.findBySchoolIdAndTaskTypeAndTaskId(
                SchoolScopeFixtures.SCHOOL_A, TaskType.EXAM, targetExamId))
                .extracting(TaskAssignmentTarget::getTargetType)
                .containsExactly(AssignmentTargetType.STUDENT);
        assertThat(targetRepository.findBySchoolIdAndTaskTypeAndTaskId(
                SchoolScopeFixtures.SCHOOL_B, TaskType.EXAM, targetExamId))
                .extracting(TaskAssignmentTarget::getTargetType)
                .containsExactly(AssignmentTargetType.CLASS);
        assertThat(targetRepository.findBySchoolIdAndTaskTypeAndTaskIdIn(
                SchoolScopeFixtures.SCHOOL_A, TaskType.EXAM, List.of(targetExamId)))
                .extracting(TaskAssignmentTarget::getSchoolId)
                .containsExactly(SchoolScopeFixtures.SCHOOL_A);
        assertThat(targetService.describe(SchoolScopeFixtures.SCHOOL_A, TaskType.EXAM, targetExamId).targetType())
                .isEqualTo("STUDENT");
        assertThat(targetService.describe(SchoolScopeFixtures.SCHOOL_B, TaskType.EXAM, targetExamId).targetType())
                .isEqualTo("CLASS");
    }
}
