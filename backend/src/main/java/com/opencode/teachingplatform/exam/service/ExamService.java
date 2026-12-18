package com.opencode.teachingplatform.exam.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.opencode.teachingplatform.assessment.model.GradingResultView;
import com.opencode.teachingplatform.assessment.model.QuestionAnswerPayload;
import com.opencode.teachingplatform.assessment.model.QuestionSnapshot;
import com.opencode.teachingplatform.assessment.service.AnswerPayloadNormalizer;
import com.opencode.teachingplatform.assessment.service.GradingAdapter;
import com.opencode.teachingplatform.assessment.service.QuestionSnapshotFactory;
import com.opencode.teachingplatform.auth.entity.SysUser;
import com.opencode.teachingplatform.auth.repository.SysUserRepository;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.common.enums.ActivityStatus;
import com.opencode.teachingplatform.grading.BusinessType;
import com.opencode.teachingplatform.common.enums.EnumValueParser;
import com.opencode.teachingplatform.grading.service.ScoreReleaseSupport;
import com.opencode.teachingplatform.common.enums.ScoreVisibilityMode;
import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.common.api.ListQuery;
import com.opencode.teachingplatform.common.api.PagedResult;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.common.util.ListQuerySupport;
import com.opencode.teachingplatform.common.util.ListSortRegistry;
import com.opencode.teachingplatform.exam.dto.ExamRequests;
import com.opencode.teachingplatform.exam.entity.Exam;
import com.opencode.teachingplatform.exam.entity.ExamAnswer;
import com.opencode.teachingplatform.exam.entity.ExamQuestion;
import com.opencode.teachingplatform.exam.entity.ExamSubmission;
import com.opencode.teachingplatform.exam.enums.ExamSubmissionStatus;
import com.opencode.teachingplatform.exam.repository.ExamAnswerRepository;
import com.opencode.teachingplatform.exam.repository.ExamQuestionRepository;
import com.opencode.teachingplatform.exam.repository.ExamRepository;
import com.opencode.teachingplatform.exam.repository.ExamSubmissionRepository;
import com.opencode.teachingplatform.question.entity.QuestionBank;
import com.opencode.teachingplatform.question.repository.QuestionBankRepository;
import com.opencode.teachingplatform.clazz.repository.ClassRoomRepository;
import com.opencode.teachingplatform.clazz.service.ClassAccessService;
import com.opencode.teachingplatform.student.entity.ClassMember;
import com.opencode.teachingplatform.student.repository.ClassMemberRepository;
import com.opencode.teachingplatform.grading.service.ScoringEngine;
import com.opencode.teachingplatform.grading.service.ScoreRecordWriter;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.Comparator;
import java.util.Date;
import java.util.List;
import java.util.Map;

@Service
public class ExamService {

    private final ExamConfigService examConfigService;
    private final ExamAnswerService examAnswerService;
    private final ExamReportService examReportService;

    public ExamService(
            ExamConfigService examConfigService,
            ExamAnswerService examAnswerService,
            ExamReportService examReportService) {
        this.examConfigService = examConfigService;
        this.examAnswerService = examAnswerService;
        this.examReportService = examReportService;
    }

    /** 交卷宽限期（秒）：截止时间后仍允许手动交卷，超时自动交卷同样以此边界判定。 */
    public static final long SUBMIT_GRACE_SECONDS = 120L;

    private static final ListSortRegistry.SortSpec<Map<String, Object>> EXAM_LIST_SORT_SPEC =
            ListSortRegistry.spec("id", "desc", Map.of(
                    "id", Comparator.comparing((Map<String, Object> view) -> firstNumber(view, "id")),
                    "title", textComparator("title"),
                    "createdAt", textComparator("createdAt")));

    private static final ListSortRegistry.SortSpec<Map<String, Object>> EXAM_RESULT_SORT_SPEC =
            ListSortRegistry.spec("submittedAt", "desc", Map.of(
                    "submittedAt", textComparator("submittedAt"),
                    "id", Comparator.comparing((Map<String, Object> view) -> firstNumber(view, "id", "submissionId")),
                    "studentName", textComparator("studentName")));


    public PagedResult<Map<String, Object>> listExams(CurrentUser currentUser,
                                                       ListQuery query,
                                                       String keyword,
                                                       String status,
                                                       Long classId,
                                                       String deadlineBucket,
                                                       String stage) {
        List<Map<String, Object>> views = castExamViews(examConfigService.listExams(currentUser));
        boolean teacher = currentUser != null && UserRole.TEACHER == currentUser.role();
        return ListQuerySupport.apply(query, views, EXAM_LIST_SORT_SPEC, view -> {
            if (!matchesAny(view, keyword, "title", "description", "className")) {
                return false;
            }
            if (teacher) {
                return matchesStatus(view, status)
                        && matchesClassId(view, classId)
                        && matchesDeadlineBucket(view, deadlineBucket);
            }
            return matchesStage(view, stage);
        });
    }


    @Transactional
    public Object createExam(CurrentUser currentUser, ExamRequests.CreateExamRequest request) {
        return examConfigService.createExam(currentUser, request);
    }

    @Transactional
    public Object copyExam(CurrentUser currentUser, Long sourceExamId) {
        return examConfigService.copyExam(currentUser, sourceExamId);
    }

    @Transactional
    public Object updateExam(CurrentUser currentUser, Long id, ExamRequests.UpdateExamRequest request) {
        return examConfigService.updateExam(currentUser, id, request);
    }


    public Object getExamDetail(CurrentUser currentUser, Long id) {
        return examConfigService.getExamDetail(currentUser, id);
    }


    @Transactional
    public Object changeStatus(CurrentUser currentUser, Long id, ExamRequests.ChangeExamStatusRequest request) {
        return examConfigService.changeStatus(currentUser, id, request);
    }


    @Transactional
    public Object releaseScores(CurrentUser currentUser, Long examId) {
        return examConfigService.releaseScores(currentUser, examId);
    }


    public Object startExam(CurrentUser currentUser, Long examId) {
        return examAnswerService.startExam(currentUser, examId);
    }


    @Transactional
    public Object submitExam(CurrentUser currentUser, Long examId, ExamRequests.SubmitExamRequest request) {
        return examAnswerService.submitExam(currentUser, examId, request);
    }


    /**
     * 考试结算：手动交卷与超时自动交卷共用。
     *
     * <p>调用方必须已持有提交行悲观写锁并开启事务（本方法为 {@code MANDATORY}）。
     * 结算流程：状态判定 → 快照已持久化草稿 → 删除旧答案 → 逐题评分写答案 →
     * 汇总分数与提交时间 → 全客观题结案 → 结案时写成绩记录 → 组装响应。</p>
     *
     * <p>自动交卷传入空 payload，所有题目回退 {@code exam_answer.answer_json} 草稿，
     * 保证断线场景不会提交空白卷。</p>
     *
     * @param submission  已锁定的提交行
     * @param exam        所属考试
     * @param submitItems 请求体作答条目（按 questionId 索引），自动交卷传空 Map
     * @return 与学生交卷接口一致的响应体
     */
    public Map<String, Object> finalizeExamSubmission(ExamSubmission submission,
                                                      Exam exam,
                                                      Map<Long, ExamRequests.SubmitAnswerItem> submitItems) {
        return finalizeExamSubmission(submission, exam, submitItems, false);
    }

    /** 违规自动交卷与普通结算共用同一事务契约，仅状态判定不同。 */
    @Transactional(propagation = Propagation.MANDATORY)
    public Map<String, Object> finalizeExamSubmission(ExamSubmission submission,
                                                      Exam exam,
                                                      Map<Long, ExamRequests.SubmitAnswerItem> submitItems,
                                                      boolean forcedAutoSubmitted) {
        return examAnswerService.finalizeExamSubmission(submission, exam, submitItems, forcedAutoSubmitted);
    }


    /**
     * 保存考试草稿。
     *
     * <p>只写 {@code exam_answer.answer_json}，不评分、不改提交状态、不写成绩记录。
     * 提交行悲观写锁与交卷串行；同请求内按 questionId 去重（后写覆盖前写）。</p>
     *
     * @param currentUser 当前学生
     * @param examId      考试 id
     * @param request     作答内容，与交卷请求体一致
     * @return {@code submissionId / savedAt / savedCount}
     */
    @Transactional
    public Object saveDraft(CurrentUser currentUser, Long examId, ExamRequests.SubmitExamRequest request) {
        return examAnswerService.saveDraft(currentUser, examId, request);
    }


    public PagedResult<Map<String, Object>> getExamResults(CurrentUser currentUser,
                                                            Long examId,
                                                            ListQuery query,
                                                            String keyword,
                                                            String status) {
        List<Map<String, Object>> views = castExamViews(examReportService.getExamResults(currentUser, examId));
        return ListQuerySupport.apply(query, views, EXAM_RESULT_SORT_SPEC,
                view -> matchesAny(view, keyword, "examTitle", "title", "className", "studentName", "studentUsername", "studentNo")
                        && matchesStatus(view, status));
    }


    public Object getSubmissionDetail(CurrentUser currentUser, Long submissionId) {
        return examReportService.getSubmissionDetail(currentUser, submissionId);
    }


    @Transactional
    public Object gradeSubmission(CurrentUser currentUser, Long submissionId, ExamRequests.GradeExamSubmissionRequest request) {
        return examReportService.gradeSubmission(currentUser, submissionId, request);
    }


    @Transactional
    public Object confirmAnswer(CurrentUser currentUser, Long submissionId, ExamRequests.ConfirmExamAnswerRequest request) {
        return examReportService.confirmAnswer(currentUser, submissionId, request);
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> castExamViews(Object source) {
        return source == null ? List.of() : (List<Map<String, Object>>) source;
    }

    private static Comparator<Map<String, Object>> textComparator(String... keys) {
        return Comparator.comparing(
                (Map<String, Object> view) -> firstText(view, keys),
                Comparator.nullsLast(String::compareTo));
    }

    private static long firstNumber(Map<String, Object> view, String... keys) {
        for (String key : keys) {
            Object value = view.get(key);
            if (value instanceof Number number) {
                return number.longValue();
            }
        }
        return Long.MIN_VALUE;
    }

    private static String firstText(Map<String, Object> view, String... keys) {
        for (String key : keys) {
            String value = text(view, key);
            if (value != null && !value.isBlank()) {
                return value;
            }
        }
        return null;
    }

    private static String text(Map<String, Object> view, String key) {
        Object value = view.get(key);
        return value == null ? null : value.toString();
    }

    private static boolean matchesAny(Map<String, Object> view, String keyword, String... keys) {
        if (keyword == null || keyword.isBlank()) {
            return true;
        }
        for (String key : keys) {
            if (ListQuerySupport.matches(text(view, key), keyword)) {
                return true;
            }
        }
        return false;
    }

    private static boolean matchesStatus(Map<String, Object> view, String status) {
        if (status == null || status.isBlank()) {
            return true;
        }
        String actual = firstText(view, "status", "submitStatus");
        return actual != null && actual.equalsIgnoreCase(status);
    }

    private static boolean matchesClassId(Map<String, Object> view, Long classId) {
        if (classId == null) {
            return true;
        }
        Object value = view.get("classId");
        return value != null && classId.toString().equals(value.toString());
    }

    private static boolean matchesDeadlineBucket(Map<String, Object> view, String deadlineBucket) {
        if (deadlineBucket == null || deadlineBucket.isBlank() || "ALL".equalsIgnoreCase(deadlineBucket)) {
            return true;
        }
        String viewBucket = firstText(view, "deadlineBucket");
        if (viewBucket != null) {
            return viewBucket.equalsIgnoreCase(deadlineBucket);
        }
        String deadline = firstText(view, "endAt", "deadline", "dueAt");
        return deadlineBucketOf(deadline).equalsIgnoreCase(deadlineBucket);
    }

    private static String deadlineBucketOf(String deadline) {
        if (deadline == null || deadline.isBlank()) {
            return "UNDATED";
        }
        Long millis = parseDeadlineMillis(deadline);
        if (millis == null) {
            return "UNDATED";
        }
        return millis >= System.currentTimeMillis() ? "UPCOMING" : "OVERDUE";
    }

    private static Long parseDeadlineMillis(String deadline) {
        try {
            return Date.parse(deadline);
        } catch (IllegalArgumentException ignored) {
            // 继续尝试标准 ISO 偏移时间格式
        }
        try {
            return OffsetDateTime.parse(deadline).toInstant().toEpochMilli();
        } catch (DateTimeParseException ignored) {
            return null;
        }
    }

    private static boolean matchesStage(Map<String, Object> view, String stage) {
        if (stage == null || stage.isBlank()) {
            return true;
        }
        return stageOf(view).equalsIgnoreCase(stage);
    }

    private static String stageOf(Map<String, Object> view) {
        if (isTrue(view.get("canResume"))) {
            return "RESUME";
        }
        if (isTrue(view.get("canStart"))) {
            return "START";
        }
        if (isTrue(view.get("canViewResult"))) {
            return "RESULT";
        }
        return "LOCKED";
    }

    private static boolean isTrue(Object value) {
        if (value instanceof Boolean bool) {
            return bool;
        }
        return value != null && "true".equalsIgnoreCase(value.toString());
    }
}
