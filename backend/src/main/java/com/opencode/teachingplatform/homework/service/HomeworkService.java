package com.opencode.teachingplatform.homework.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.opencode.teachingplatform.assessment.model.GradingResultView;
import com.opencode.teachingplatform.assessment.model.QuestionAnswerPayload;
import com.opencode.teachingplatform.assessment.model.QuestionSnapshot;
import com.opencode.teachingplatform.assessment.service.QuestionSnapshotFactory;
import com.opencode.teachingplatform.assessment.service.AnswerPayloadNormalizer;
import com.opencode.teachingplatform.assessment.service.GradingAdapter;
import com.opencode.teachingplatform.assessment.service.QuestionContentSupport;
import com.opencode.teachingplatform.assessment.service.QuestionContentValidator;
import com.opencode.teachingplatform.analysis.repository.ScoreRecordRepository;
import com.opencode.teachingplatform.common.infra.audit.AuditAction;
import com.opencode.teachingplatform.common.infra.audit.AuditLogService;
import com.opencode.teachingplatform.common.infra.audit.AuditResourceType;
import com.opencode.teachingplatform.grading.BusinessType;
import com.opencode.teachingplatform.auth.entity.SysUser;
import com.opencode.teachingplatform.auth.repository.SysUserRepository;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.clazz.entity.ClassRoom;
import com.opencode.teachingplatform.clazz.repository.ClassRoomRepository;
import com.opencode.teachingplatform.clazz.service.ClassAccessService;
import com.opencode.teachingplatform.common.enums.ActivityStatus;
import com.opencode.teachingplatform.common.enums.EnumValueParser;
import com.opencode.teachingplatform.common.util.ActivityStatusParser;
import com.opencode.teachingplatform.grading.service.ScoreReleaseSupport;
import com.opencode.teachingplatform.common.enums.ScoreVisibilityMode;
import com.opencode.teachingplatform.common.enums.SubmissionStatus;
import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.common.api.ListQuery;
import com.opencode.teachingplatform.common.api.PagedResult;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.common.util.ListQuerySupport;
import com.opencode.teachingplatform.common.util.ListSortRegistry;
import com.opencode.teachingplatform.homework.dto.HomeworkRequests;
import com.opencode.teachingplatform.homework.entity.HomeworkAnswer;
import com.opencode.teachingplatform.homework.entity.Homework;
import com.opencode.teachingplatform.homework.entity.HomeworkQuestion;
import com.opencode.teachingplatform.homework.entity.HomeworkSubmission;
import com.opencode.teachingplatform.homework.repository.HomeworkAnswerRepository;
import com.opencode.teachingplatform.homework.repository.HomeworkQuestionRepository;
import com.opencode.teachingplatform.homework.repository.HomeworkRepository;
import com.opencode.teachingplatform.homework.repository.HomeworkSubmissionRepository;
import com.opencode.teachingplatform.question.entity.QuestionBank;
import com.opencode.teachingplatform.question.repository.QuestionBankRepository;
import com.opencode.teachingplatform.student.entity.ClassMember;
import com.opencode.teachingplatform.student.repository.ClassMemberRepository;
import com.opencode.teachingplatform.grading.service.ScoringEngine;
import com.opencode.teachingplatform.grading.service.ScoreRecordWriter;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
public class HomeworkService {

    private final HomeworkConfigService homeworkConfigService;
    private final HomeworkAnswerService homeworkAnswerService;
    private final HomeworkReportService homeworkReportService;

    private static final ListSortRegistry.SortSpec<Map<String, Object>> HOMEWORK_SORT_SPEC =
            ListSortRegistry.spec("id", "desc", Map.of(
                    "id", Comparator.comparing((Map<String, Object> view) -> firstNumber(view, "id")),
                    "title", textComparator("title"),
                    "deadline", textComparator("deadline", "dueAt", "endAt")));

    private static final ListSortRegistry.SortSpec<Map<String, Object>> SUBMISSION_SORT_SPEC =
            ListSortRegistry.spec("createdAt", "desc", Map.of(
                    "createdAt", textComparator("createdAt", "submittedAt"),
                    "id", Comparator.comparing((Map<String, Object> view) -> firstNumber(view, "id")),
                    "studentName", textComparator("studentName")));

    public HomeworkService(
            HomeworkConfigService homeworkConfigService,
            HomeworkAnswerService homeworkAnswerService,
            HomeworkReportService homeworkReportService) {
        this.homeworkConfigService = homeworkConfigService;
        this.homeworkAnswerService = homeworkAnswerService;
        this.homeworkReportService = homeworkReportService;
    }


    @Transactional(readOnly = true)
    public PagedResult<Map<String, Object>> listTeacherHomeworks(CurrentUser currentUser,
                                                                 ListQuery query,
                                                                 String keyword,
                                                                 String status,
                                                                 Long classId,
                                                                 String deadlineBucket) {
        List<Map<String, Object>> views = homeworkConfigService.listTeacherHomeworks(currentUser);
        return ListQuerySupport.apply(query, views, HOMEWORK_SORT_SPEC, view ->
                matchesAny(view, keyword, "title", "description", "className")
                        && matchesStatus(view, status)
                        && matchesClassId(view, classId)
                        && matchesDeadlineBucket(view, deadlineBucket));
    }


    @Transactional
    public Map<String, Object> createHomework(CurrentUser currentUser, HomeworkRequests.CreateHomeworkRequest request) {
        return homeworkConfigService.createHomework(currentUser, request);
    }

    @Transactional
    public Map<String, Object> copyHomework(CurrentUser currentUser, Long sourceHomeworkId) {
        return homeworkConfigService.copyHomework(currentUser, sourceHomeworkId);
    }

    @Transactional
    public Map<String, Object> updateHomework(CurrentUser currentUser, Long homeworkId, HomeworkRequests.UpdateHomeworkRequest request) {
        return homeworkConfigService.updateHomework(currentUser, homeworkId, request);
    }


    @Transactional
    public Map<String, Object> changeHomeworkStatus(CurrentUser currentUser, Long homeworkId, HomeworkRequests.ChangeHomeworkStatusRequest request) {
        return homeworkConfigService.changeHomeworkStatus(currentUser, homeworkId, request);
    }


    @Transactional
    public Map<String, Object> releaseScores(CurrentUser currentUser, Long homeworkId) {
        return homeworkConfigService.releaseScores(currentUser, homeworkId);
    }


    @Transactional(readOnly = true)
    public PagedResult<Map<String, Object>> listStudentHomeworks(CurrentUser currentUser,
                                                                 ListQuery query,
                                                                 String keyword,
                                                                 String status,
                                                                 String submissionFilter) {
        List<Map<String, Object>> views = homeworkConfigService.listStudentHomeworks(currentUser);
        return ListQuerySupport.apply(query, views, HOMEWORK_SORT_SPEC, view ->
                matchesAny(view, keyword, "title", "description", "className")
                        && matchesStatus(view, status)
                        && matchesSubmissionFilter(view, submissionFilter));
    }


    @Transactional(readOnly = true)
    public Map<String, Object> getStudentHomeworkDetail(CurrentUser currentUser, Long homeworkId) {
        return homeworkConfigService.getStudentHomeworkDetail(currentUser, homeworkId);
    }


    @Transactional(readOnly = true)
    public PagedResult<Map<String, Object>> listTeacherSubmissions(CurrentUser currentUser,
                                                                   Long homeworkId,
                                                                   ListQuery query,
                                                                   String keyword,
                                                                   String status) {
        List<Map<String, Object>> views = homeworkConfigService.listTeacherSubmissions(currentUser, homeworkId);
        return ListQuerySupport.apply(query, views, SUBMISSION_SORT_SPEC, view ->
                matchesAny(view, keyword, "homeworkTitle", "title", "className", "studentName", "studentUsername", "studentNo", "answerText")
                        && matchesStatus(view, status));
    }


    @Transactional(readOnly = true)
    public Map<String, Object> getTeacherSubmissionDetail(CurrentUser currentUser, Long submissionId) {
        return homeworkConfigService.getTeacherSubmissionDetail(currentUser, submissionId);
    }


    /**
     * 教师作业详情：用于编辑弹窗回显与前端增量提交。
     *
     * <p>返回作业基础字段与题目列表，题目字段与新增/更新接口的响应保持一致。</p>
     */
    @Transactional(readOnly = true)
    public Map<String, Object> getTeacherHomeworkDetail(CurrentUser currentUser, Long homeworkId) {
        return homeworkConfigService.getTeacherHomeworkDetail(currentUser, homeworkId);
    }


    @Transactional
    public Map<String, Object> addQuestionFromBank(CurrentUser currentUser, Long homeworkId, HomeworkRequests.AddHomeworkQuestionFromBankRequest request) {
        return homeworkConfigService.addQuestionFromBank(currentUser, homeworkId, request);
    }


    @Transactional
    public Map<String, Object> addInlineQuestion(CurrentUser currentUser, Long homeworkId, HomeworkRequests.SaveHomeworkQuestionRequest request) {
        return homeworkConfigService.addInlineQuestion(currentUser, homeworkId, request);
    }


    /**
     * 更新作业题目。
     *
     * <p>锁定矩阵：草稿可全量修改（已有作答的题禁止改分值）；已发布仅允许调整排序；
     * 已关闭全部禁止。已发布场景使用归一后结构做一致性比较，避免原始字符串差异被误判为内容变更。</p>
     */
    @Transactional
    public Map<String, Object> updateQuestion(CurrentUser currentUser,
                                              Long homeworkId,
                                              Long homeworkQuestionId,
                                              HomeworkRequests.SaveHomeworkQuestionRequest request) {
        return homeworkConfigService.updateQuestion(currentUser, homeworkId, homeworkQuestionId, request);
    }


    /**
     * 删除作业题目：仅草稿允许，且已有学生作答的题目不允许删除。
     */
    @Transactional
    public Map<String, Object> deleteQuestion(CurrentUser currentUser, Long homeworkId, Long homeworkQuestionId) {
        return homeworkConfigService.deleteQuestion(currentUser, homeworkId, homeworkQuestionId);
    }


    @Transactional
    public Map<String, Object> submitHomework(CurrentUser currentUser, Long homeworkId, HomeworkRequests.SubmitHomeworkRequest request) {
        return homeworkAnswerService.submitHomework(currentUser, homeworkId, request);
    }


    /**
     * 学生保存作业草稿。
     *
     * <p>草稿只落学生作答，不触发评分、不写成绩记录、不触发查重：
     * 因此本方法不调用 {@code applyQuestionAnswers} / {@code applyScoring} /
     * {@code refreshSubmissionGradeState}。校验顺序固定为：身份 → 可访问的已发布作业 →
     * 已关闭 → 未开始 → 已截止，全部命中都在任何写操作之前返回。</p>
     */
    @Transactional
    public Map<String, Object> saveHomeworkDraft(CurrentUser currentUser, Long homeworkId, HomeworkRequests.SubmitHomeworkRequest request) {
        return homeworkAnswerService.saveHomeworkDraft(currentUser, homeworkId, request);
    }


    @Transactional
    public Map<String, Object> gradeSubmission(CurrentUser currentUser, Long submissionId, HomeworkRequests.GradeHomeworkRequest request) {
        return homeworkReportService.gradeSubmission(currentUser, submissionId, request);
    }


    /**
     * 教师打回作业提交。
     *
     * <p>语义：状态回到 {@code SAVED}，清空提交时间以外的评分痕迹（总分、教师评语、逐题得分与判定），
     * 但保留学生作答内容；无论打回前是已提交还是已批改，均删除对应成绩记录。
     * 学生因此可重新编辑并提交。</p>
     */
    @Transactional
    public Map<String, Object> returnHomeworkSubmission(CurrentUser currentUser, Long submissionId) {
        return homeworkReportService.returnHomeworkSubmission(currentUser, submissionId);
    }


    @Transactional
    public Map<String, Object> gradeAnswer(CurrentUser currentUser, Long answerId, HomeworkRequests.GradeHomeworkAnswerRequest request) {
        return homeworkReportService.gradeAnswer(currentUser, answerId, request);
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
        String deadline = firstText(view, "deadline", "endAt", "dueAt");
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

    private static boolean matchesSubmissionFilter(Map<String, Object> view, String submissionFilter) {
        if (submissionFilter == null || submissionFilter.isBlank()) {
            return true;
        }
        String actual = text(view, "submissionStatus");
        if ("NONE".equalsIgnoreCase(submissionFilter)) {
            return actual == null || actual.isBlank();
        }
        return actual != null && actual.equalsIgnoreCase(submissionFilter);
    }
}
