package com.opencode.teachingplatform.exam.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.opencode.teachingplatform.assessment.model.GradingResultView;
import com.opencode.teachingplatform.assessment.model.QuestionAnswerPayload;
import com.opencode.teachingplatform.assessment.model.QuestionSnapshot;
import com.opencode.teachingplatform.assessment.service.AnswerPayloadNormalizer;
import com.opencode.teachingplatform.assessment.service.GradingAdapter;
import com.opencode.teachingplatform.assessment.service.QuestionSnapshotFactory;
import com.opencode.teachingplatform.assignment.dto.TargetSpec;
import com.opencode.teachingplatform.assignment.dto.TargetView;
import com.opencode.teachingplatform.assignment.enums.TaskType;
import com.opencode.teachingplatform.assignment.service.TaskAssignmentTargetService;
import com.opencode.teachingplatform.auth.entity.SysUser;
import com.opencode.teachingplatform.auth.repository.SysUserRepository;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.common.enums.ActivityStatus;
import com.opencode.teachingplatform.grading.BusinessType;
import com.opencode.teachingplatform.common.enums.EnumValueParser;
import com.opencode.teachingplatform.grading.service.ScoreReleaseSupport;
import com.opencode.teachingplatform.common.enums.ScoreVisibilityMode;
import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.common.exception.BusinessException;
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
import com.opencode.teachingplatform.grading.service.ScoreRecordWriter;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class ExamConfigService {

    public static final long SUBMIT_GRACE_SECONDS = 120L;
    private final ExamRepository examRepository;
    private final ExamQuestionRepository examQuestionRepository;
    private final ExamSubmissionRepository examSubmissionRepository;
    private final ExamAnswerRepository examAnswerRepository;
    private final QuestionBankRepository questionBankRepository;
    private final ClassMemberRepository classMemberRepository;
    private final ClassRoomRepository classRoomRepository;
    private final ClassAccessService classAccessService;
    private final TaskAssignmentTargetService taskAssignmentTargetService;
    private final ExamScoringService examScoringService;
    private final SysUserRepository sysUserRepository;
    private final ScoreRecordWriter scoreRecordWriter;
    private final TransactionTemplate transactionTemplate;
    private final GradingAdapter gradingAdapter;

    private final ExamServiceSupport support;

    public ExamConfigService(ExamRepository examRepository,
                       ExamQuestionRepository examQuestionRepository,
                       ExamSubmissionRepository examSubmissionRepository,
                       ExamAnswerRepository examAnswerRepository,
                       QuestionBankRepository questionBankRepository,
                       ClassMemberRepository classMemberRepository,
                       ClassRoomRepository classRoomRepository,
                       ClassAccessService classAccessService,
                       TaskAssignmentTargetService taskAssignmentTargetService,
                       ExamScoringService examScoringService,
                       SysUserRepository sysUserRepository,
                       ScoreRecordWriter scoreRecordWriter,
                       PlatformTransactionManager transactionManager,
                       GradingAdapter gradingAdapter,
                       ExamServiceSupport support) {
        this.examRepository = examRepository;
        this.examQuestionRepository = examQuestionRepository;
        this.examSubmissionRepository = examSubmissionRepository;
        this.examAnswerRepository = examAnswerRepository;
        this.questionBankRepository = questionBankRepository;
        this.classMemberRepository = classMemberRepository;
        this.classRoomRepository = classRoomRepository;
        this.classAccessService = classAccessService;
        this.taskAssignmentTargetService = taskAssignmentTargetService;
        this.examScoringService = examScoringService;
        this.sysUserRepository = sysUserRepository;
        this.scoreRecordWriter = scoreRecordWriter;
        // 开始考试需要“创建提交”独立事务：唯一键冲突必须在外层捕获后再重读，
        // 因此这里用事务模板实现，不新增 Bean 与独立类。
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.gradingAdapter = gradingAdapter;
        this.support = support;
    }


    public Object listExams(CurrentUser currentUser) {
        if (currentUser.role() == UserRole.TEACHER) {
            List<Exam> exams = examRepository.findBySchoolIdAndCreatedBy(currentUser.schoolId(), currentUser.id());
            List<Map<String, Object>> result = new ArrayList<>();
            for (Exam exam : exams) {
                var classRoom = classRoomRepository.findById(exam.getClassId()).orElse(null);
                long submissionCount = examSubmissionRepository.countByExamId(exam.getId());
                long questionCount = examQuestionRepository.findByExamIdOrderBySortOrder(exam.getId()).size();
                TargetView targetView = taskAssignmentTargetService.describe(
                        currentUser.schoolId(), TaskType.EXAM, exam.getId());
                Map<String, Object> map = new LinkedHashMap<>();
                map.put("id", exam.getId());
                map.put("title", exam.getTitle());
                map.put("description", exam.getDescription());
                map.put("classId", exam.getClassId());
                map.put("className", classRoom == null ? "" : classRoom.getName());
                map.put("targetType", targetView.targetType());
                map.put("targetCount", targetView.targetCount());
                map.put("targetLocked", exam.getStatus() != ActivityStatus.DRAFT);
                map.put("startAt", exam.getStartAt());
                map.put("endAt", exam.getEndAt());
                map.put("durationMinutes", exam.getDurationMinutes());
                map.put("status", exam.getStatus().name());
                map.put("submissionCount", submissionCount);
                map.put("questionCount", questionCount);
                result.add(map);
            }
            result.sort(Comparator.comparingLong((Map<String, Object> item) -> ((Number) item.get("id")).longValue()).reversed());
            return result;
        } else {
            // Student: show published exams, and also retain exams that already have a submission/result
            List<ClassMember> memberships = classMemberRepository.findByStudentUserId(currentUser.id());
            List<Map<String, Object>> result = new ArrayList<>();
            OffsetDateTime now = OffsetDateTime.now();
            for (ClassMember membership : memberships) {
                List<Exam> exams = examRepository.findBySchoolIdAndClassId(currentUser.schoolId(), membership.getClassId());
                Set<Long> visibleExamIds = taskAssignmentTargetService.visibleTaskIds(
                        currentUser.schoolId(), TaskType.EXAM,
                        exams.stream().map(Exam::getId).toList(), currentUser.id());
                for (Exam exam : exams) {
                    if (!visibleExamIds.contains(exam.getId())) {
                        continue;
                    }
                    Optional<ExamSubmission> submissionOpt = examSubmissionRepository.findByExamIdAndStudentId(exam.getId(), currentUser.id());
                    if (exam.getStatus() == ActivityStatus.DRAFT) {
                        continue;
                    }
                    if (exam.getStatus() == ActivityStatus.CLOSED && submissionOpt.isEmpty()) {
                        continue;
                    }
                    var classRoom = classRoomRepository.findById(exam.getClassId()).orElse(null);
                    boolean canStart = submissionOpt.isEmpty()
                            && (exam.getStartAt() == null || !now.isBefore(exam.getStartAt()))
                            && (exam.getEndAt() == null || now.isBefore(exam.getEndAt()));
                    boolean canResume = submissionOpt.isPresent()
                            && submissionOpt.get().getStatus() == ExamSubmissionStatus.IN_PROGRESS
                            && (submissionOpt.get().getDeadlineAt() == null
                                || !now.isAfter(submissionOpt.get().getDeadlineAt().plusSeconds(SUBMIT_GRACE_SECONDS)));
                    boolean canViewResult = submissionOpt.isPresent() && support.canStudentSeeScore(exam, submissionOpt.get());

                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("id", exam.getId());
                    map.put("title", exam.getTitle());
                    map.put("description", exam.getDescription());
                    map.put("classId", exam.getClassId());
                    map.put("className", classRoom == null ? "" : classRoom.getName());
                    map.put("startAt", exam.getStartAt());
                    map.put("endAt", exam.getEndAt());
                    map.put("durationMinutes", exam.getDurationMinutes());
                    map.put("status", exam.getStatus().name());
                    map.put("submissionStatus", submissionOpt.map(item -> item.getStatus().name()).orElse(null));
                    map.put("totalScore", canViewResult ? submissionOpt.map(ExamSubmission::getTotalScore).orElse(null) : null);
                    map.put("canStart", canStart);
                    map.put("canResume", canResume);
                    map.put("canViewResult", canViewResult);
                    map.put("lockdownEnabled", exam.isLockdownEnabled());
                    map.put("lockdownRequireFullscreen", exam.isLockdownRequireFullscreen());
                    result.add(map);
                }
            }
            result.sort(Comparator.comparingLong((Map<String, Object> item) -> ((Number) item.get("id")).longValue()).reversed());
            return result;
        }
    }



    @Transactional
    public Object createExam(CurrentUser currentUser, ExamRequests.CreateExamRequest request) {
        taskAssignmentTargetService.requireClassInSchool(currentUser, request.classId());
        classAccessService.assertTeacherAssignedToClass(currentUser, request.classId());
        TargetSpec targetSpec = taskAssignmentTargetService.parse(request.targetType(), request.studentIds());
        Exam exam = new Exam();
        exam.setTitle(request.title());
        exam.setDescription(request.description());
        exam.setClassId(request.classId());
        exam.setStartAt(request.startAt());
        exam.setEndAt(request.endAt());
        exam.setDurationMinutes(request.durationMinutes());
        exam.setStatus(EnumValueParser.parse(ActivityStatus.class, request.status(), "考试状态"));
        exam.setScoreVisibilityMode(request.scoreVisibilityMode() == null ? ScoreVisibilityMode.AFTER_TEACHER_CONFIRM : request.scoreVisibilityMode());
        exam.setShuffleQuestions(Boolean.TRUE.equals(request.shuffleQuestions()));
        exam.setCreatedBy(currentUser.id());
        if (currentUser.schoolId() == null) {
            throw new BusinessException(40000, "账号未绑定学校，无法创建教学数据");
        }
        exam.setSchoolId(currentUser.schoolId());
        exam.setSubjectId(request.subjectId());
        applyLockdownDefaults(exam, request);
        validateLockdown(exam.getLockdownMaxLeaveCount(), exam.isLockdownAutoSubmit());
        assertBankQuestions(request.questions());
        assertNoDuplicateQuestions(request.questions());
        Map<Long, QuestionBank> bankQuestions = loadOwnedBankQuestions(request.questions(), currentUser.id(), currentUser.schoolId());
        if (exam.getStatus() == ActivityStatus.PUBLISHED) {
            assertPublishableTimeWindow(request.startAt(), request.endAt(), OffsetDateTime.now());
        } else {
            assertTimeWindowOrder(request.startAt(), request.endAt());
        }
        examRepository.save(exam);
        taskAssignmentTargetService.resolveAndSave(currentUser, TaskType.EXAM, exam.getId(),
                request.classId(), targetSpec);

        if (request.questions() != null) {
            for (ExamRequests.ExamQuestionItem item : request.questions()) {
                examQuestionRepository.save(buildExamQuestion(exam.getId(), item, bankQuestions.get(item.questionId())));
            }
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", exam.getId());
        result.put("title", exam.getTitle());
        result.put("classId", exam.getClassId());
        result.put("status", exam.getStatus().name());
        return result;
    }

    /** 列表一键复制：任意状态源考试深拷为当前教师名下草稿，运行数据不迁移。 */
    @Transactional
    public Object copyExam(CurrentUser currentUser, Long sourceExamId) {
        Exam source = examRepository.findByIdAndSchoolId(sourceExamId, currentUser.schoolId())
                .orElseThrow(() -> new BusinessException(40400, "考试不存在"));
        if (!Objects.equals(source.getCreatedBy(), currentUser.id())) {
            throw new BusinessException(40300, "无权限访问该考试");
        }
        taskAssignmentTargetService.requireClassInSchool(currentUser, source.getClassId());
        classAccessService.assertTeacherAssignedToClass(currentUser, source.getClassId());
        if (currentUser.schoolId() == null) {
            throw new BusinessException(40000, "账号未绑定学校，无法创建教学数据");
        }

        Exam copy = new Exam();
        copy.setCreatedBy(currentUser.id());
        copy.setSchoolId(currentUser.schoolId());
        copy.setTitle(resolveExamCopyTitle(source.getTitle()));
        copy.setDescription(source.getDescription());
        copy.setClassId(source.getClassId());
        copy.setStartAt(source.getStartAt());
        copy.setEndAt(source.getEndAt());
        copy.setDurationMinutes(source.getDurationMinutes());
        copy.setStatus(ActivityStatus.DRAFT);
        copy.setScoreVisibilityMode(source.getScoreVisibilityMode());
        copy.setScoreReleased(false);
        copy.setShuffleQuestions(source.isShuffleQuestions());
        copy.setSubjectId(source.getSubjectId());
        copy.setLockdownEnabled(source.isLockdownEnabled());
        copy.setLockdownRequireFullscreen(source.isLockdownRequireFullscreen());
        copy.setLockdownBlockCopyPaste(source.isLockdownBlockCopyPaste());
        copy.setLockdownMaxLeaveCount(source.getLockdownMaxLeaveCount());
        copy.setLockdownAutoSubmit(source.isLockdownAutoSubmit());
        copy.setLockdownAllowSessionChange(source.isLockdownAllowSessionChange());
        copy.setLockdownShowWatermark(source.isLockdownShowWatermark());
        validateLockdown(copy.getLockdownMaxLeaveCount(), copy.isLockdownAutoSubmit());
        Exam saved = examRepository.save(copy);

        TargetSpec targetSpec = taskAssignmentTargetService.copyTarget(
                currentUser.schoolId(), TaskType.EXAM, source.getId());
        taskAssignmentTargetService.resolveAndSave(currentUser, TaskType.EXAM, saved.getId(),
                saved.getClassId(), targetSpec);

        for (ExamQuestion sourceQuestion : examQuestionRepository.findByExamIdOrderBySortOrder(source.getId())) {
            ExamQuestion question = new ExamQuestion();
            question.setExamId(saved.getId());
            question.setQuestionId(sourceQuestion.getQuestionId());
            question.setSortOrder(sourceQuestion.getSortOrder());
            question.setQuestionScore(sourceQuestion.getQuestionScore());
            question.setQuestionSnapshotJson(sourceQuestion.getQuestionSnapshotJson());
            examQuestionRepository.save(question);
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", saved.getId());
        result.put("title", saved.getTitle());
        result.put("classId", saved.getClassId());
        result.put("status", saved.getStatus().name());
        return result;
    }

    private String resolveExamCopyTitle(String sourceTitle) {
        String base = sourceTitle == null ? "" : sourceTitle;
        return (base.length() > 124 ? base.substring(0, 124) : base) + "（副本）";
    }

    @Transactional
    public Object updateExam(CurrentUser currentUser, Long id, ExamRequests.UpdateExamRequest request) {
        Exam exam = examRepository.findByIdAndSchoolId(id, currentUser.schoolId())
                .orElseThrow(() -> new BusinessException(40400, "考试不存在"));
        if (!exam.getCreatedBy().equals(currentUser.id())) {
            throw new BusinessException(40300, "无权限修改该考试");
        }
        taskAssignmentTargetService.requireClassInSchool(currentUser, request.classId());
        classAccessService.assertTeacherAssignedToClass(currentUser, request.classId());
        TargetSpec targetSpec = taskAssignmentTargetService.parse(request.targetType(), request.studentIds());
        // 非草稿的目标只读：先比较目标，未变时仍按现网规则拒绝；目标变化时给出专属错误。
        if (exam.getStatus() != ActivityStatus.DRAFT
                && !taskAssignmentTargetService.sameTarget(currentUser.schoolId(), TaskType.EXAM,
                        exam.getId(), targetSpec)) {
            throw new BusinessException(40000, "已有作答或提交，不能修改布置对象");
        }
        if (exam.getStatus() != ActivityStatus.DRAFT) {
            throw new BusinessException(40000, "只有草稿状态的考试可以修改");
        }

        classAccessService.assertTeacherAssignedToClass(currentUser, request.classId());

        // Validate question-bank ownership before any mutation so a 404 leaves the exam untouched.
        assertBankQuestions(request.questions());
        assertNoDuplicateQuestions(request.questions());
        Map<Long, QuestionBank> bankQuestions = loadOwnedBankQuestions(request.questions(), currentUser.id(), currentUser.schoolId());
        assertTimeWindowOrder(request.startAt(), request.endAt());

        exam.setTitle(request.title());
        exam.setDescription(request.description());
        exam.setClassId(request.classId());
        exam.setStartAt(request.startAt());
        exam.setEndAt(request.endAt());
        exam.setDurationMinutes(request.durationMinutes());
        exam.setScoreVisibilityMode(request.scoreVisibilityMode() == null ? exam.getScoreVisibilityMode() : request.scoreVisibilityMode());
        if (request.shuffleQuestions() != null) {
            exam.setShuffleQuestions(request.shuffleQuestions());
        }
        if (request.subjectId() != null) {
            exam.setSubjectId(request.subjectId());
        }
        applyLockdownUpdate(exam, request);
        validateLockdown(exam.getLockdownMaxLeaveCount(), exam.isLockdownAutoSubmit());
        examRepository.save(exam);
        taskAssignmentTargetService.resolveAndSave(currentUser, TaskType.EXAM, exam.getId(),
                request.classId(), targetSpec);

        if (request.questions() != null) {
            examQuestionRepository.deleteByExamId(id);
            for (ExamRequests.ExamQuestionItem item : request.questions()) {
                examQuestionRepository.save(buildExamQuestion(exam.getId(), item, bankQuestions.get(item.questionId())));
            }
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", exam.getId());
        result.put("title", exam.getTitle());
        result.put("classId", exam.getClassId());
        result.put("status", exam.getStatus().name());
        return result;
    }



    public Object getExamDetail(CurrentUser currentUser, Long id) {
        Exam exam = examRepository.findByIdAndSchoolId(id, currentUser.schoolId())
                .orElseThrow(() -> new BusinessException(40400, "考试不存在"));

        if (currentUser.role() == UserRole.TEACHER && !exam.getCreatedBy().equals(currentUser.id())) {
            throw new BusinessException(40300, "无权限查看该考试");
        }
        if (currentUser.role() == UserRole.TEACHER) {
            classAccessService.assertTeacherAssignedToClass(currentUser, exam.getClassId());
        }

        if (currentUser.role() == UserRole.STUDENT) {
            if (exam.getStatus() != ActivityStatus.PUBLISHED && exam.getStatus() != ActivityStatus.CLOSED) {
                throw new BusinessException(40300, "无权限查看该考试");
            }
            boolean isMember = classMemberRepository.findByClassIdAndStudentUserId(exam.getClassId(), currentUser.id()).isPresent();
            if (!isMember) {
                throw new BusinessException(40300, "无权限查看该考试");
            }
            if (!taskAssignmentTargetService.isVisibleToStudent(currentUser.schoolId(), TaskType.EXAM,
                    id, currentUser.id())) {
                throw new BusinessException(40300, "无权限查看该考试");
            }
        }

        // 学生未到开始时间时只下发基础信息：不下发题干/选项，也不回填任何提交与判分字段，避免提前泄题
        boolean notStarted = currentUser.role() == UserRole.STUDENT
                && exam.getStartAt() != null
                && OffsetDateTime.now().isBefore(exam.getStartAt());
        if (notStarted) {
            Map<String, Object> result = buildExamBaseView(exam);
            result.put("questions", List.of());
            result.put("notStarted", true);
            return result;
        }

        List<ExamQuestion> examQuestions = examQuestionRepository.findByExamIdOrderBySortOrder(id);

        List<Map<String, Object>> questionList = new ArrayList<>();
        boolean hasManualGrading = false;
        for (ExamQuestion eq : examQuestions) {
            QuestionSnapshot snapshot = support.resolveQuestionSnapshot(eq, currentUser.schoolId());
            if (!examScoringService.isObjective(snapshot.questionType())) {
                hasManualGrading = true;
            }
            Map<String, Object> qMap = new LinkedHashMap<>();
            qMap.put("questionId", eq.getQuestionId());
            qMap.put("sortOrder", eq.getSortOrder());
            qMap.put("questionScore", eq.getQuestionScore());

            qMap.put("type", snapshot.questionType());
            qMap.put("stem", snapshot.stem());
            qMap.put("optionsJson", snapshot.optionsJson());
            if (currentUser.role() == UserRole.TEACHER) {
                qMap.put("answerJson", snapshot.answerJson());
                if (eq.getQuestionId() != null) {
                    questionBankRepository.findByIdAndSchoolId(eq.getQuestionId(), currentUser.schoolId()).ifPresent(qb -> qMap.put("analysisText", qb.getAnalysisText()));
                }
            }

            questionList.add(qMap);
        }

        Map<String, Object> result = buildExamBaseView(exam, currentUser.role() == UserRole.TEACHER);
        result.put("questions", questionList);
        // 教师结果页需要知道当前考试是否已发布成绩，用于「发布 / 重新发布」入口。
        if (currentUser.role() == UserRole.TEACHER) {
            result.put("scoreReleased", exam.isScoreReleased());
        }

        // For students: enrich with submission state so frontend can restore progress/result
        if (currentUser.role() == UserRole.STUDENT) {
            result.put("hasManualGrading", hasManualGrading);
            Optional<ExamSubmission> submissionOpt = examSubmissionRepository.findByExamIdAndStudentId(id, currentUser.id());
            if (submissionOpt.isPresent()) {
                ExamSubmission submission = submissionOpt.get();
                boolean scoreVisible = support.canStudentSeeScore(exam, submission);
                result.put("submissionId", submission.getId());
                result.put("submissionStatus", submission.getStatus().name());
                result.put("startedAt", submission.getStartedAt());
                result.put("submittedAt", submission.getSubmittedAt());
                // 成绩不可见时不泄露任何判分字段，避免提前推断客观题对错。
                result.put("autoScore", scoreVisible ? submission.getAutoScore() : null);
                result.put("manualScore", scoreVisible ? submission.getManualScore() : null);
                result.put("totalScore", scoreVisible ? submission.getTotalScore() : null);
                result.put("resultAvailable", scoreVisible);
                // 阅卷中：仅 SUBMITTED / AUTO_SUBMITTED 为 true，IN_PROGRESS 与 GRADED 恒为 false。
                result.put("gradingInProgress",
                        submission.getStatus() == ExamSubmissionStatus.SUBMITTED
                                || submission.getStatus() == ExamSubmissionStatus.AUTO_SUBMITTED);

                if (submission.getStatus() == ExamSubmissionStatus.IN_PROGRESS) {
                    result.put("deadlineAt", submission.getDeadlineAt());
                    long remainingSeconds = 0;
                    if (submission.getDeadlineAt() != null) {
                        remainingSeconds = Math.max(0, Duration.between(OffsetDateTime.now(), submission.getDeadlineAt()).getSeconds());
                    }
                    result.put("remainingSeconds", remainingSeconds);
                    // 作答中仅回填草稿答案，不返回任何判分与解析字段。
                    Map<Long, ExamAnswer> draftMap = examAnswerRepository.findByExamSubmissionId(submission.getId())
                            .stream()
                            .collect(Collectors.toMap(ExamAnswer::getQuestionId, item -> item, (left, right) -> right));
                    for (Map<String, Object> qMap : questionList) {
                        ExamAnswer draft = draftMap.get((Long) qMap.get("questionId"));
                        if (draft != null) {
                            qMap.put("studentAnswer", draft.getAnswerJson());
                        }
                    }
                }

                if (submission.getStatus() == ExamSubmissionStatus.SUBMITTED
                        || submission.getStatus() == ExamSubmissionStatus.AUTO_SUBMITTED
                        || submission.getStatus() == ExamSubmissionStatus.GRADED) {
                    // Attach student answers + grading info to each question
                    List<ExamAnswer> answers = examAnswerRepository.findByExamSubmissionId(submission.getId());
                    Map<Long, ExamAnswer> answerMap = new HashMap<>();
                    for (ExamAnswer a : answers) {
                        answerMap.put(a.getQuestionId(), a);
                    }
                    for (Map<String, Object> qMap : questionList) {
                        Long questionId = (Long) qMap.get("questionId");
                        ExamAnswer ea = answerMap.get(questionId);
                        if (ea != null) {
                            qMap.put("studentAnswer", ea.getAnswerJson());
                            qMap.put("isCorrect", scoreVisible ? ea.getIsCorrect() : null);
                            qMap.put("earnedScore", scoreVisible ? ea.getScore() : null);
                            qMap.put("teacherComment", scoreVisible ? ea.getTeacherComment() : null);
                        }
                    }
                    if (scoreVisible) {
                        for (Map<String, Object> qMap : questionList) {
                            Long questionId = (Long) qMap.get("questionId");
                            examQuestions.stream()
                                    .filter(item -> Objects.equals(item.getQuestionId(), questionId))
                                    .findFirst()
                                    .ifPresent(item -> {
                                        qMap.put("answerJson", support.resolveQuestionSnapshot(item, currentUser.schoolId()).answerJson());
                                        if (item.getQuestionId() != null) {
                                            questionBankRepository.findByIdAndSchoolId(item.getQuestionId(), currentUser.schoolId())
                                                    .ifPresent(qb -> qMap.put("analysisText", qb.getAnalysisText()));
                                        }
                                    });
                        }
                    }
                }
            }
        }

        return result;
    }



    @Transactional
    public Object changeStatus(CurrentUser currentUser, Long id, ExamRequests.ChangeExamStatusRequest request) {
        Exam exam = examRepository.findByIdAndSchoolId(id, currentUser.schoolId())
                .orElseThrow(() -> new BusinessException(40400, "考试不存在"));
        if (!exam.getCreatedBy().equals(currentUser.id())) {
            throw new BusinessException(40300, "无权限修改该考试");
        }
        classAccessService.assertTeacherAssignedToClass(currentUser, exam.getClassId());

        ActivityStatus newStatus = EnumValueParser.parse(ActivityStatus.class, request.status(), "考试状态");
        if (exam.getStatus() == ActivityStatus.DRAFT && newStatus == ActivityStatus.PUBLISHED) {
            boolean hasLegacyInlineQuestion = examQuestionRepository
                    .findByExamIdOrderBySortOrder(id).stream()
                    .anyMatch(item -> item.getQuestionId() == null);
            if (hasLegacyInlineQuestion) {
                throw new BusinessException(40000, "请先将题目保存到题库后再组卷");
            }
            assertPublishableTimeWindow(exam.getStartAt(), exam.getEndAt(), OffsetDateTime.now());
            exam.setStatus(ActivityStatus.PUBLISHED);
        } else if (exam.getStatus() == ActivityStatus.PUBLISHED && newStatus == ActivityStatus.CLOSED) {
            exam.setStatus(ActivityStatus.CLOSED);
        } else {
            throw new BusinessException(40000, "不允许的状态变更: " + exam.getStatus() + " → " + newStatus);
        }
        examRepository.save(exam);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", exam.getId());
        result.put("status", exam.getStatus().name());
        return result;
    }



    @Transactional
    public Object releaseScores(CurrentUser currentUser, Long examId) {
        Exam exam = examRepository.findByIdAndSchoolId(examId, currentUser.schoolId())
                .orElseThrow(() -> new BusinessException(40400, "考试不存在"));
        if (!exam.getCreatedBy().equals(currentUser.id())) {
            throw new BusinessException(40300, "无权限发布该考试成绩");
        }
        classAccessService.assertTeacherAssignedToClass(currentUser, exam.getClassId());
        exam.setScoreReleased(true);
        examRepository.save(exam);
        // 幂等补写：对已结案（GRADED）但历史缺失成绩记录的提交补建 score_record。
        // 逐条对提交行加悲观锁，与教师批改 / 学生交卷串行，避免与批改并发读到中间态。
        OffsetDateTime now = OffsetDateTime.now();
        for (ExamSubmission candidate : examSubmissionRepository.findByExamId(examId)) {
            if (candidate.getStatus() != ExamSubmissionStatus.GRADED) {
                continue;
            }
            ExamSubmission locked = examSubmissionRepository
                    .findByExamIdAndStudentIdForUpdate(examId, candidate.getStudentId())
                    .orElse(null);
            if (locked == null || locked.getStatus() != ExamSubmissionStatus.GRADED) {
                continue;
            }
            Double lockedScore = locked.getTotalScore();
            scoreRecordWriter.write(BusinessType.EXAM, exam.getId(), locked.getStudentId(),
                    exam.getClassId(), lockedScore == null ? 0D : lockedScore, now, exam.getSchoolId());
        }
        return ScoreReleaseSupport.releasedView(exam.getScoreVisibilityMode().name());
    }



    /**
     * 构建考试详情的基础字段视图。
     *
     * <p>「未开始」短路返回与正常详情共用同一份基础字段，避免两处字段漂移。</p>
     */
    private Map<String, Object> buildExamBaseView(Exam exam) {
        return buildExamBaseView(exam, false);
    }

    /**
     * 教师详情需要点名名单用于编辑回显；学生（含未开始短路）只读取摘要，绝不返回 studentIds。
     */
    private Map<String, Object> buildExamBaseView(Exam exam, boolean includeStudentIds) {
        TargetView targetView = taskAssignmentTargetService.describe(
                exam.getSchoolId(), TaskType.EXAM, exam.getId());
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", exam.getId());
        result.put("title", exam.getTitle());
        result.put("description", exam.getDescription());
        result.put("classId", exam.getClassId());
        result.put("className", classRoomRepository.findById(exam.getClassId()).map(cr -> cr.getName()).orElse(""));
        result.put("targetType", targetView.targetType());
        result.put("targetCount", targetView.targetCount());
        result.put("targetLocked", exam.getStatus() != ActivityStatus.DRAFT);
        if (includeStudentIds) {
            result.put("studentIds", targetView.studentIds());
        }
        result.put("startAt", exam.getStartAt());
        result.put("endAt", exam.getEndAt());
        result.put("durationMinutes", exam.getDurationMinutes());
        result.put("status", exam.getStatus().name());
        result.put("scoreVisibilityMode", exam.getScoreVisibilityMode().name());
        result.put("shuffleQuestions", exam.isShuffleQuestions());
        result.put("lockdownEnabled", exam.isLockdownEnabled());
        result.put("lockdownRequireFullscreen", exam.isLockdownRequireFullscreen());
        result.put("lockdownBlockCopyPaste", exam.isLockdownBlockCopyPaste());
        result.put("lockdownMaxLeaveCount", exam.getLockdownMaxLeaveCount());
        result.put("lockdownAutoSubmit", exam.isLockdownAutoSubmit());
        result.put("lockdownAllowSessionChange", exam.isLockdownAllowSessionChange());
        result.put("lockdownShowWatermark", exam.isLockdownShowWatermark());
        return result;
    }

    /** 新建考试：缺省值与实体字段默认值一致，避免旧客户端调用后行为漂移。 */
    private void applyLockdownDefaults(Exam exam, ExamRequests.CreateExamRequest request) {
        exam.setLockdownEnabled(Boolean.TRUE.equals(request.lockdownEnabled()));
        exam.setLockdownRequireFullscreen(request.lockdownRequireFullscreen() == null || request.lockdownRequireFullscreen());
        exam.setLockdownBlockCopyPaste(request.lockdownBlockCopyPaste() == null || request.lockdownBlockCopyPaste());
        exam.setLockdownMaxLeaveCount(request.lockdownMaxLeaveCount() == null ? 0 : request.lockdownMaxLeaveCount());
        exam.setLockdownAutoSubmit(Boolean.TRUE.equals(request.lockdownAutoSubmit()));
        exam.setLockdownAllowSessionChange(request.lockdownAllowSessionChange() == null || request.lockdownAllowSessionChange());
        exam.setLockdownShowWatermark(request.lockdownShowWatermark() == null || request.lockdownShowWatermark());
    }

    /** 更新考试：null 表示保持原值，与 shuffleQuestions / subjectId 的现网语义一致。 */
    private void applyLockdownUpdate(Exam exam, ExamRequests.UpdateExamRequest request) {
        if (request.lockdownEnabled() != null) {
            exam.setLockdownEnabled(request.lockdownEnabled());
        }
        if (request.lockdownRequireFullscreen() != null) {
            exam.setLockdownRequireFullscreen(request.lockdownRequireFullscreen());
        }
        if (request.lockdownBlockCopyPaste() != null) {
            exam.setLockdownBlockCopyPaste(request.lockdownBlockCopyPaste());
        }
        if (request.lockdownMaxLeaveCount() != null) {
            exam.setLockdownMaxLeaveCount(request.lockdownMaxLeaveCount());
        }
        if (request.lockdownAutoSubmit() != null) {
            exam.setLockdownAutoSubmit(request.lockdownAutoSubmit());
        }
        if (request.lockdownAllowSessionChange() != null) {
            exam.setLockdownAllowSessionChange(request.lockdownAllowSessionChange());
        }
        if (request.lockdownShowWatermark() != null) {
            exam.setLockdownShowWatermark(request.lockdownShowWatermark());
        }
    }

    /** 阈值必须自洽：上限为 0 表示不统计阈值，不能同时开启自动交卷。 */
    private void validateLockdown(int maxLeaveCount, boolean autoSubmit) {
        if (maxLeaveCount < 0 || maxLeaveCount > 99) {
            throw new BusinessException(40000, "最大离开次数必须为 0–99");
        }
        if (autoSubmit && maxLeaveCount <= 0) {
            throw new BusinessException(40000, "开启自动交卷前请先设置最大离开次数");
        }
    }


    private ExamQuestion buildExamQuestion(Long examId, ExamRequests.ExamQuestionItem item, QuestionBank questionBank) {
        ExamQuestion examQuestion = new ExamQuestion();
        examQuestion.setExamId(examId);
        examQuestion.setQuestionId(item.questionId());
        examQuestion.setSortOrder(item.sortOrder());
        examQuestion.setQuestionScore(item.questionScore());
        examQuestion.setQuestionSnapshotJson(support.writeJson(support.toSnapshot(questionBank, item.sortOrder(), item.questionScore())));
        return examQuestion;
    }



    /**
     * 逐项加载当前教师拥有的题库题目；缺失或非本人统一返回 404。
     * 必须在写主表 / 批量删除题目之前调用，保证失败路径不产生任何写操作。
     */
    private Map<Long, QuestionBank> loadOwnedBankQuestions(List<ExamRequests.ExamQuestionItem> items, Long teacherId, Long schoolId) {
        Map<Long, QuestionBank> result = new LinkedHashMap<>();
        if (items == null) {
            return result;
        }
        for (ExamRequests.ExamQuestionItem item : items) {
            QuestionBank bank = questionBankRepository.findByIdAndSchoolIdAndCreatedBy(item.questionId(), schoolId, teacherId)
                    .orElseThrow(() -> new BusinessException(40400, "题库题目不存在"));
            result.put(item.questionId(), bank);
        }
        return result;
    }



    /**
     * 组卷题目必须全部来自题库；内联题已下线，历史数据仅允许读取。
     */
    private void assertBankQuestions(List<ExamRequests.ExamQuestionItem> items) {
        if (items == null) {
            return;
        }
        for (ExamRequests.ExamQuestionItem item : items) {
            if (item == null || item.questionId() == null || !"BANK".equalsIgnoreCase(item.resolvedSourceType())) {
                throw new BusinessException(40000, "考试题目必须来自题库");
            }
        }
    }



    /**
     * 组卷题目不能重复。
     *
     * <p>{@code exam_answer(exam_submission_id, question_id)} 已有唯一约束，
     * 若试卷本身含重复题目，交卷会同时插入多行同 questionId 答案而触发约束。
     * 写入侧直接拒绝，存量数据由交卷链路按 questionId 去重兼容。</p>
     */
    private void assertNoDuplicateQuestions(List<ExamRequests.ExamQuestionItem> items) {
        if (items == null || items.isEmpty()) {
            return;
        }
        Set<Long> seen = new HashSet<>();
        for (ExamRequests.ExamQuestionItem item : items) {
            if (item == null || item.questionId() == null) {
                continue;
            }
            if (!seen.add(item.questionId())) {
                throw new BusinessException(40000, "试卷题目不能重复");
            }
        }
    }

    private void assertTimeWindowOrder(OffsetDateTime startAt, OffsetDateTime endAt) {
        if (startAt != null && endAt != null && !startAt.isBefore(endAt)) {
            throw new BusinessException(40000, "开始时间必须早于结束时间");
        }
    }

    private void assertPublishableTimeWindow(OffsetDateTime startAt, OffsetDateTime endAt, OffsetDateTime now) {
        if (endAt == null) {
            throw new BusinessException(40000, "请先设置考试结束时间");
        }
        if (!endAt.isAfter(now)) {
            throw new BusinessException(40000, "结束时间必须晚于当前时间");
        }
        assertTimeWindowOrder(startAt, endAt);
    }

}
