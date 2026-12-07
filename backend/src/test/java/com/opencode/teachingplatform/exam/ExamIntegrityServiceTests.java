package com.opencode.teachingplatform.exam;

import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.common.enums.ScoreVisibilityMode;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.exam.dto.ExamRequests;
import com.opencode.teachingplatform.exam.integrity.service.ExamIntegrityIngestService;
import com.opencode.teachingplatform.exam.service.ExamService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * 考试完整性事件服务端判定回归。
 *
 * <p>前端事件不可信，因此幂等、非法类型、离开计数、阈值和会话拦截全部在服务端验证；
 * 不声明测试事务，才能观察 {@code REQUIRES_NEW} 事件在草稿保存回滚后仍然保留。</p>
 */
@SpringBootTest
@ActiveProfiles("test")
class ExamIntegrityServiceTests {

    private static final long TEACHER_ID = 1L;
    private static final long STUDENT_ID = 2L;
    private static final long CLASS_ID = 1L;
    private static final long SCHOOL_ID = 1L;
    private static final long QUESTION_ID = 1L;

    @Autowired
    private ExamService examService;

    @Autowired
    private ExamIntegrityIngestService ingestService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private final List<Long> createdExamIds = new ArrayList<>();

    @DynamicPropertySource
    static void registerProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () ->
                "jdbc:h2:mem:teaching_platform_exam_integrity_test;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1");
    }

    @AfterEach
    void cleanupExamFixtures() {
        for (Long examId : createdExamIds) {
            jdbcTemplate.update("DELETE FROM exam_integrity_event WHERE exam_id = ?", examId);
            jdbcTemplate.update("""
                    DELETE FROM exam_answer
                     WHERE exam_submission_id IN (SELECT id FROM exam_submission WHERE exam_id = ?)
                    """, examId);
            jdbcTemplate.update("DELETE FROM exam_submission WHERE exam_id = ?", examId);
            jdbcTemplate.update("DELETE FROM exam_question WHERE exam_id = ?", examId);
            jdbcTemplate.update("DELETE FROM score_record WHERE business_type = 'EXAM' AND business_id = ?", examId);
            jdbcTemplate.update("DELETE FROM exam WHERE id = ?", examId);
        }
        createdExamIds.clear();
    }

    @Test
    void duplicateEventUuidIsDroppedAndStoredOnce() {
        Long examId = createExam(0, false, true);
        Long submissionId = startExam(examId, student("session-a"));
        String uuid = UUID.randomUUID().toString();

        Map<String, Object> result = ingest(examId, student("session-a"),
                event(uuid, "VISIBILITY_HIDDEN"), event(uuid, "VISIBILITY_HIDDEN"));

        assertThat(result.get("accepted")).isEqualTo(1);
        assertThat(result.get("dropped")).isEqualTo(1);
        assertThat(countEvents(examId, "VISIBILITY_HIDDEN")).isEqualTo(1);
        assertThat(statusOf(submissionId)).isEqualTo("IN_PROGRESS");
    }

    @Test
    void invalidAndServerOnlyEventTypesAreDroppedIndividually() {
        Long examId = createExam(0, false, true);
        startExam(examId, student("session-a"));

        Map<String, Object> result = ingest(examId, student("session-a"),
                event(UUID.randomUUID().toString(), "UNKNOWN_EVENT"),
                event(UUID.randomUUID().toString(), "SESSION_CHANGED"),
                event(UUID.randomUUID().toString(), "VISIBILITY_HIDDEN"));

        assertThat(result.get("accepted")).isEqualTo(1);
        assertThat(result.get("dropped")).isEqualTo(2);
        assertThat(countEvents(examId, "VISIBILITY_HIDDEN")).isEqualTo(1);
    }

    @Test
    void studentOutsideClassAndTeacherAreRejected() {
        Long examId = createExam(0, false, true);
        startExam(examId, student("session-a"));
        CurrentUser outsider = new CurrentUser(999L, "outsider", "校外学生", UserRole.STUDENT, SCHOOL_ID, "session-x");
        CurrentUser teacher = new CurrentUser(TEACHER_ID, "t9001", "演示教师", UserRole.TEACHER, SCHOOL_ID, null);

        assertThatThrownBy(() -> ingest(examId, outsider, event(UUID.randomUUID().toString(), "VISIBILITY_HIDDEN")))
                .isInstanceOf(BusinessException.class)
                .extracting("code").isEqualTo(40300);
        assertThatThrownBy(() -> ingest(examId, teacher, event(UUID.randomUUID().toString(), "VISIBILITY_HIDDEN")))
                .isInstanceOf(BusinessException.class)
                .extracting("code").isEqualTo(40300);
    }

    @Test
    void visibilityHiddenIncrementsServerLeaveCount() {
        Long examId = createExam(0, false, true);
        startExam(examId, student("session-a"));

        Map<String, Object> result = ingest(examId, student("session-a"),
                event(UUID.randomUUID().toString(), "VISIBILITY_HIDDEN"));

        assertThat(result.get("leaveCount")).isEqualTo(1L);
        assertThat(result.get("violationCount")).isEqualTo(1L);
        assertThat(result.get("limitReached")).isEqualTo(false);
    }

    @Test
    void fullscreenExitIncrementsViolationCount() {
        Long examId = createExam(0, false, true);
        startExam(examId, student("session-a"));

        Map<String, Object> result = ingest(examId, student("session-a"),
                event(UUID.randomUUID().toString(), "FULLSCREEN_EXIT"));

        assertThat(result.get("violationCount")).isEqualTo(1L);
        assertThat(result.get("leaveCount")).isEqualTo(0L);
        assertThat(countEvents(examId, "FULLSCREEN_EXIT")).isEqualTo(1);
    }

    @Test
    void eventsWithinThreeSecondsAreDeduplicated() {
        Long examId = createExam(0, false, true);
        startExam(examId, student("session-a"));
        OffsetDateTime base = OffsetDateTime.now().minusSeconds(10);

        Map<String, Object> result = ingest(examId, student("session-a"),
                event(UUID.randomUUID().toString(), "FULLSCREEN_EXIT", base),
                event(UUID.randomUUID().toString(), "VISIBILITY_HIDDEN", base.plusSeconds(1)));

        assertThat(result.get("violationCount")).isEqualTo(1L);
    }

    @Test
    void eventsBeyondThreeSecondsCountSeparately() {
        Long examId = createExam(0, false, true);
        startExam(examId, student("session-a"));
        OffsetDateTime base = OffsetDateTime.now().minusSeconds(10);

        Map<String, Object> result = ingest(examId, student("session-a"),
                event(UUID.randomUUID().toString(), "VISIBILITY_HIDDEN", base),
                event(UUID.randomUUID().toString(), "VISIBILITY_HIDDEN", base.plusSeconds(4)));

        assertThat(result.get("violationCount")).isEqualTo(2L);
    }

    @Test
    void thresholdUsesViolationCountForAutoSubmit() {
        Long examId = createExam(1, true, true);
        Long submissionId = startExam(examId, student("session-a"));

        Map<String, Object> result = ingest(examId, student("session-a"),
                event(UUID.randomUUID().toString(), "FULLSCREEN_EXIT"));

        assertThat(result.get("autoSubmitted")).isEqualTo(true);
        assertThat(result.get("violationCount")).isEqualTo(1L);
        assertThat(statusOf(submissionId)).isEqualTo("AUTO_SUBMITTED");
        assertThat(countEvents(examId, "AUTO_SUBMIT_TRIGGERED")).isEqualTo(1);
    }

    @Test
    void rawSubCountsRemainUnchanged() {
        Long examId = createExam(0, false, true);
        startExam(examId, student("session-a"));
        OffsetDateTime base = OffsetDateTime.now().minusSeconds(10);

        Map<String, Object> result = ingest(examId, student("session-a"),
                event(UUID.randomUUID().toString(), "FULLSCREEN_EXIT", base),
                event(UUID.randomUUID().toString(), "VISIBILITY_HIDDEN", base.plusSeconds(4)));

        assertThat(result.get("leaveCount")).isEqualTo(1L);
        assertThat(result.get("violationCount")).isEqualTo(2L);
        assertThat(countEvents(examId, "FULLSCREEN_EXIT")).isEqualTo(1);
    }

    @Test
    void thresholdWithoutAutoSubmitOnlyRecordsLimit() {
        Long examId = createExam(1, false, true);
        Long submissionId = startExam(examId, student("session-a"));

        Map<String, Object> result = ingest(examId, student("session-a"),
                event(UUID.randomUUID().toString(), "VISIBILITY_HIDDEN"));

        assertThat(result.get("limitReached")).isEqualTo(true);
        assertThat(result.get("autoSubmitted")).isEqualTo(false);
        assertThat(statusOf(submissionId)).isEqualTo("IN_PROGRESS");
    }

    @Test
    void thresholdWithAutoSubmitUsesForcedStatusAndWritesServerEvent() {
        Long examId = createExam(1, true, true);
        Long submissionId = startExam(examId, student("session-a"));

        Map<String, Object> result = ingest(examId, student("session-a"),
                event(UUID.randomUUID().toString(), "VISIBILITY_HIDDEN"));

        assertThat(result.get("autoSubmitted")).isEqualTo(true);
        assertThat(statusOf(submissionId)).isEqualTo("AUTO_SUBMITTED");
        assertThat(countEvents(examId, "AUTO_SUBMIT_TRIGGERED")).isEqualTo(1);
    }

    @Test
    void blockedSessionChangePersistsEventEvenWhenDraftIsRejected() {
        Long examId = createExam(0, false, false);
        startExam(examId, student("session-a"));

        assertThatThrownBy(() -> examService.saveDraft(student("session-b"), examId, draft()))
                .isInstanceOf(BusinessException.class)
                .extracting("code").isEqualTo(40000);

        Integer blockedEvents = jdbcTemplate.queryForObject("""
                SELECT COUNT(*) FROM exam_integrity_event
                 WHERE exam_id = ? AND event_type = 'SESSION_CHANGED'
                   AND payload_json LIKE '%"blocked":true%'
                """, Integer.class, examId);
        assertThat(blockedEvents).isEqualTo(1);
    }

    @Test
    void allowedSessionChangeUpdatesBindingAndSavesDraft() {
        Long examId = createExam(0, false, true);
        Long submissionId = startExam(examId, student("session-a"));

        examService.saveDraft(student("session-b"), examId, draft());

        assertThat(jdbcTemplate.queryForObject(
                "SELECT session_key FROM exam_submission WHERE id = ?", String.class, submissionId))
                .isEqualTo("session-b");
        assertThat(countEvents(examId, "SESSION_CHANGED")).isEqualTo(1);
    }

    private CurrentUser teacher() {
        return new CurrentUser(TEACHER_ID, "t9001", "演示教师", UserRole.TEACHER, SCHOOL_ID, null);
    }

    private CurrentUser student(String sessionKey) {
        return new CurrentUser(STUDENT_ID, "20260001", "演示学生", UserRole.STUDENT, SCHOOL_ID, sessionKey);
    }

    private Long createExam(int maxLeaveCount, boolean autoSubmit, boolean allowSessionChange) {
        @SuppressWarnings("unchecked")
        Map<String, Object> created = (Map<String, Object>) examService.createExam(teacher(),
                new ExamRequests.CreateExamRequest(
                        "考试模式测试-" + System.nanoTime(),
                        "考试防作弊服务层验证",
                        CLASS_ID,
                        OffsetDateTime.now().minusHours(1),
                        OffsetDateTime.now().plusHours(2),
                        30,
                        "PUBLISHED",
                        ScoreVisibilityMode.IMMEDIATE,
                        List.of(new ExamRequests.ExamQuestionItem(QUESTION_ID, 1, 5.0)),
                        false,
                        null,
                        true,
                        true,
                        true,
                        maxLeaveCount,
                        autoSubmit,
                        allowSessionChange,
                        true
                ));
        Long examId = ((Number) created.get("id")).longValue();
        createdExamIds.add(examId);
        return examId;
    }

    private Long startExam(Long examId, CurrentUser currentUser) {
        @SuppressWarnings("unchecked")
        Map<String, Object> result = (Map<String, Object>) examService.startExam(currentUser, examId);
        return ((Number) result.get("submissionId")).longValue();
    }

    private Map<String, Object> ingest(Long examId, CurrentUser currentUser,
                                       ExamRequests.IntegrityEventItem... events) {
        @SuppressWarnings("unchecked")
        Map<String, Object> result = (Map<String, Object>) ingestService.ingest(
                currentUser, examId,
                new ExamRequests.IngestIntegrityEventsRequest(List.of(events)),
                "JUnit");
        return result;
    }

    private ExamRequests.IntegrityEventItem event(String uuid, String type) {
        return event(uuid, type, OffsetDateTime.now());
    }

    private ExamRequests.IntegrityEventItem event(String uuid, String type, OffsetDateTime occurredAt) {
        return new ExamRequests.IntegrityEventItem(uuid, type, occurredAt.toString(), Map.of());
    }

    private ExamRequests.SubmitExamRequest draft() {
        return new ExamRequests.SubmitExamRequest(List.of(
                new ExamRequests.SubmitAnswerItem(QUESTION_ID, List.of("A"), "A", null, null)));
    }

    private int countEvents(Long examId, String type) {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM exam_integrity_event WHERE exam_id = ? AND event_type = ?",
                Integer.class, examId, type);
    }

    private String statusOf(Long submissionId) {
        return jdbcTemplate.queryForObject(
                "SELECT status FROM exam_submission WHERE id = ?", String.class, submissionId);
    }
}
