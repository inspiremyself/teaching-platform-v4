package com.opencode.teachingplatform.survey.service;

import com.opencode.teachingplatform.auth.repository.SysUserRepository;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.clazz.repository.ClassRoomRepository;
import com.opencode.teachingplatform.common.api.ListQuery;
import com.opencode.teachingplatform.common.api.PagedResult;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.survey.dto.SurveyDetailView;
import com.opencode.teachingplatform.survey.dto.SurveyGroupedView;
import com.opencode.teachingplatform.survey.dto.SurveyListItem;
import com.opencode.teachingplatform.survey.dto.SurveyQuestionOption;
import com.opencode.teachingplatform.survey.dto.SurveyQuestionView;
import com.opencode.teachingplatform.survey.dto.SurveyResponseAnswerView;
import com.opencode.teachingplatform.survey.dto.SurveyResponseItem;
import com.opencode.teachingplatform.survey.dto.SurveyResultView;
import com.opencode.teachingplatform.survey.dto.SurveySectionView;
import com.opencode.teachingplatform.survey.dto.SurveySummaryView;
import com.opencode.teachingplatform.survey.dto.SurveyTeacherSummary;
import com.opencode.teachingplatform.survey.dto.StudentSurveyItem;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.CreateSurveyRequest;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.ScreeningConfigRequest;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.UpdateSurveyRequest;
import com.opencode.teachingplatform.survey.entity.Survey;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import com.opencode.teachingplatform.survey.entity.SurveyQuestionLibrary;
import com.opencode.teachingplatform.survey.entity.SurveySection;
import com.opencode.teachingplatform.survey.entity.SurveyTarget;
import com.opencode.teachingplatform.survey.enums.SurveyResultScope;
import com.opencode.teachingplatform.survey.enums.SurveyStatus;
import com.opencode.teachingplatform.survey.enums.SurveyTypeCodes;
import com.opencode.teachingplatform.survey.repository.SurveyQuestionLibraryRepository;
import com.opencode.teachingplatform.survey.repository.SurveyQuestionRepository;
import com.opencode.teachingplatform.survey.repository.SurveyRepository;
import com.opencode.teachingplatform.survey.repository.SurveyResponseRepository;
import com.opencode.teachingplatform.survey.repository.SurveySectionRepository;
import com.opencode.teachingplatform.survey.repository.SurveyTargetRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/** 问卷主表、状态机、复制、教师列表与学生分组视图。 */
@Service
public class SurveyService {

    private final SurveyRepository surveyRepository;
    private final SurveySectionRepository sectionRepository;
    private final SurveyQuestionRepository questionRepository;
    private final SurveyQuestionLibraryRepository libraryRepository;
    private final SurveyTargetRepository targetRepository;
    private final SurveyResponseRepository responseRepository;
    private final SurveyAccessService accessService;
    private final SurveyTargetService targetService;
    private final SurveyDesignService designService;
    private final SurveyResponseService responseService;
    private final SurveyStatsService statsService;
    private final SurveyJsonSupport jsonSupport;
    private final SurveyEligibilityEvaluator eligibilityEvaluator;
    private final ClassRoomRepository classRoomRepository;
    private final SysUserRepository sysUserRepository;

    public SurveyService(SurveyRepository surveyRepository,
                         SurveySectionRepository sectionRepository,
                         SurveyQuestionRepository questionRepository,
                         SurveyQuestionLibraryRepository libraryRepository,
                         SurveyTargetRepository targetRepository,
                         SurveyResponseRepository responseRepository,
                         SurveyAccessService accessService,
                         SurveyTargetService targetService,
                         SurveyDesignService designService,
                         SurveyResponseService responseService,
                         SurveyStatsService statsService,
                         SurveyJsonSupport jsonSupport,
                         SurveyEligibilityEvaluator eligibilityEvaluator,
                         ClassRoomRepository classRoomRepository,
                         SysUserRepository sysUserRepository) {
        this.surveyRepository = surveyRepository;
        this.sectionRepository = sectionRepository;
        this.questionRepository = questionRepository;
        this.libraryRepository = libraryRepository;
        this.targetRepository = targetRepository;
        this.responseRepository = responseRepository;
        this.accessService = accessService;
        this.targetService = targetService;
        this.designService = designService;
        this.responseService = responseService;
        this.statsService = statsService;
        this.jsonSupport = jsonSupport;
        this.eligibilityEvaluator = eligibilityEvaluator;
        this.classRoomRepository = classRoomRepository;
        this.sysUserRepository = sysUserRepository;
    }

    @Transactional
    public SurveyDetailView create(CurrentUser currentUser, CreateSurveyRequest request) {
        accessService.requireTeacher(currentUser);
        if (!SurveyTypeCodes.BIND_LOGIN.equals(SurveyTypeCodes.requireKnown(
                request.identityMode(), "身份模式"))) {
            throw new BusinessException(40000, "一期仅支持登录绑定");
        }
        Survey survey = new Survey();
        survey.setSchoolId(currentUser.schoolId());
        survey.setTitle(request.title());
        survey.setCreatedBy(currentUser.id());
        survey.setStatus(SurveyStatus.DRAFT);
        survey.setIdentityMode(SurveyTypeCodes.BIND_LOGIN);
        survey.setIsTemplate(Boolean.FALSE);
        Survey saved = surveyRepository.save(survey);
        Long surveyId = saved == null ? survey.getId() : saved.getId();
        ScreeningIdentity screeningIdentity = captureScreeningIdentity(surveyId, request.screeningQuestionId());
        designService.saveDesign(currentUser, surveyId, new UpdateSurveyRequest(
                request.title(), request.description(), request.startAt(), request.endAt(),
                request.sections(), request.targets(),
                request.screeningQuestionId(), request.screeningValidOptionKeys()));
        Long resolvedScreeningId = requireScreeningQuestionId(request.screeningQuestionId(),
                resolveScreeningQuestionId(surveyId, screeningIdentity));
        applyScreeningConfig(saved, resolvedScreeningId, request.screeningValidOptionKeys());
        surveyRepository.save(saved);
        return detail(currentUser, surveyId);
    }

    @Transactional
    public SurveyDetailView update(CurrentUser currentUser, Long surveyId, UpdateSurveyRequest request) {
        Survey survey = accessService.requireTeacherOwner(currentUser, surveyId);
        if (survey.getStatus() == SurveyStatus.PUBLISHED) {
            if (!Objects.equals(request.startAt(), survey.getStartAt())) {
                throw new BusinessException(40000, "已发布问卷不可修改开始时间");
            }
            if (request.endAt() != null && survey.getEndAt() != null
                    && request.endAt().isAfter(survey.getEndAt())) {
                throw new BusinessException(40000, "已发布问卷不可延长结束时间");
            }
        }
        ScreeningIdentity screeningIdentity = captureScreeningIdentity(surveyId, request.screeningQuestionId());
        designService.saveDesign(currentUser, surveyId, request);
        Long resolvedScreeningId = requireScreeningQuestionId(request.screeningQuestionId(),
                resolveScreeningQuestionId(surveyId, screeningIdentity));
        applyScreeningConfig(survey, resolvedScreeningId, request.screeningValidOptionKeys());
        surveyRepository.save(survey);
        return detail(currentUser, surveyId);
    }

    /**
     * 受限编辑态专用：只更新核查配置两列，不重建题目、不改目标与时间窗。
     *
     * <p>题目在本方法中不变，传入的 screeningQuestionId 即本问卷现题 ID，直接交由
     * {@link #applyScreeningConfig} 完成题存在/单选/非空/子集四校验；不使用 saveDesign 的 ID 重映射。</p>
     */
    @Transactional
    public SurveyDetailView updateScreeningConfig(CurrentUser currentUser, Long surveyId,
                                                   ScreeningConfigRequest request) {
        Survey survey = accessService.requireTeacherOwner(currentUser, surveyId);
        applyScreeningConfig(survey, request.screeningQuestionId(), request.screeningValidOptionKeys());
        surveyRepository.save(survey);
        return detail(currentUser, surveyId);
    }

    /**
     * 写入并校验核查题配置：核查题必须存在且为单选，有效选项必须非空且全是该题选项 key 的子集。
     *
     * <p>设计先于本方法落库，故校验时能拿到本轮保存后的题目。</p>
     */
    private void applyScreeningConfig(Survey survey, Long screeningQuestionId, List<String> validKeys) {
        if (screeningQuestionId == null) {
            survey.setScreeningQuestionId(null);
            survey.setScreeningValidOptionKeysJson(null);
            return;
        }
        SurveyQuestion question = null;
        for (SurveyQuestion row : questionRepository.findBySurveyIdInDisplayOrder(survey.getId())) {
            if (screeningQuestionId.equals(row.getId())) {
                question = row;
                break;
            }
        }
        if (question == null) {
            throw new BusinessException(40000, "核查题不存在");
        }
        if (!SurveyTypeCodes.SINGLE.equals(question.getType())) {
            throw new BusinessException(40000, "核查题必须为单选题");
        }
        if (validKeys == null || validKeys.isEmpty()) {
            throw new BusinessException(40000, "有效选项不能为空");
        }
        Set<String> allowed = new java.util.HashSet<>();
        for (SurveyQuestionOption option : jsonSupport.options(question.getOptionsJson())) {
            allowed.add(option.key());
        }
        if (!allowed.containsAll(validKeys)) {
            throw new BusinessException(40000, "有效选项必须是核查题选项的子集");
        }
        survey.setScreeningQuestionId(screeningQuestionId);
        survey.setScreeningValidOptionKeysJson(jsonSupport.write(validKeys));
    }

    /**
     * saveDesign 会删除并重建题目，前端传入的旧题目 ID 在保存后失效。
     * 保存前先记录题干 / 题型 / 展示位，保存后据此映射回新题目 ID。
     */
    private record ScreeningIdentity(String stem, String type, int displayIndex) {
    }

    private ScreeningIdentity captureScreeningIdentity(Long surveyId, Long requestedQuestionId) {
        if (requestedQuestionId == null) {
            return null;
        }
        List<SurveyQuestion> before = questionRepository.findBySurveyIdInDisplayOrder(surveyId);
        for (int index = 0; index < before.size(); index++) {
            SurveyQuestion row = before.get(index);
            if (requestedQuestionId.equals(row.getId())) {
                return new ScreeningIdentity(row.getStem(), row.getType(), index);
            }
        }
        return new ScreeningIdentity(null, null, -1);
    }

    private Long resolveScreeningQuestionId(Long surveyId, ScreeningIdentity identity) {
        if (identity == null) {
            return null;
        }
        List<SurveyQuestion> after = questionRepository.findBySurveyIdInDisplayOrder(surveyId);
        if (identity.displayIndex() >= 0 && identity.displayIndex() < after.size()) {
            SurveyQuestion candidate = after.get(identity.displayIndex());
            boolean sameQuestion = identity.stem() == null
                    || (identity.stem().equals(candidate.getStem())
                        && Objects.equals(identity.type(), candidate.getType()));
            if (sameQuestion) {
                return candidate.getId();
            }
        }
        if (identity.stem() != null && identity.type() != null) {
            for (SurveyQuestion row : after) {
                if (identity.stem().equals(row.getStem()) && identity.type().equals(row.getType())) {
                    return row.getId();
                }
            }
        }
        return null;
    }

    private Long requireScreeningQuestionId(Long requestedQuestionId, Long resolvedQuestionId) {
        if (requestedQuestionId != null && resolvedQuestionId == null) {
            throw new BusinessException(40000, "核查题不存在");
        }
        return resolvedQuestionId;
    }

    @Transactional
    public void delete(CurrentUser currentUser, Long surveyId) {
        Survey survey = accessService.requireTeacherOwner(currentUser, surveyId);
        if (survey.getStatus() != SurveyStatus.DRAFT) {
            throw new BusinessException(40000, "只有草稿问卷可以删除");
        }
        targetService.assertTargetsEditable(surveyId);
        questionRepository.deleteBySurveyId(surveyId);
        sectionRepository.deleteBySurveyId(surveyId);
        targetRepository.deleteBySurveyId(surveyId);
        surveyRepository.deleteById(surveyId);
    }

    @Transactional
    public SurveyDetailView publish(CurrentUser currentUser, Long surveyId) {
        Survey survey = accessService.requireTeacherOwner(currentUser, surveyId);
        if (survey.getStatus() != SurveyStatus.DRAFT) {
            throw new BusinessException(40000, "只有草稿问卷可以发布");
        }
        targetService.validateExistingTargets(currentUser, surveyId);
        if (!targetRepository.existsBySurveyId(surveyId)) {
            throw new BusinessException(40000, "发布前至少选择 1 个目标");
        }
        if (questionRepository.countBySurveyId(surveyId) == 0) {
            throw new BusinessException(40000, "发布前至少配置 1 道题目");
        }
        survey.setStatus(SurveyStatus.PUBLISHED);
        surveyRepository.save(survey);
        return detail(currentUser, surveyId);
    }

    @Transactional
    public SurveyDetailView close(CurrentUser currentUser, Long surveyId) {
        Survey survey = accessService.requireTeacherOwner(currentUser, surveyId);
        if (survey.getStatus() != SurveyStatus.PUBLISHED) {
            throw new BusinessException(40000, "只有已发布问卷可以结束");
        }
        survey.setStatus(SurveyStatus.CLOSED);
        surveyRepository.save(survey);
        return detail(currentUser, surveyId);
    }

    @Transactional
    public SurveyDetailView copy(CurrentUser currentUser, Long surveyId) {
        Survey source = accessService.requireTeacherOwner(currentUser, surveyId);
        targetService.validateExistingTargets(currentUser, surveyId);
        Survey copy = new Survey();
        copy.setSchoolId(currentUser.schoolId());
        copy.setCreatedBy(currentUser.id());
        copy.setStatus(SurveyStatus.DRAFT);
        copy.setIdentityMode(source.getIdentityMode());
        copy.setTitle(source.getTitle() + "（副本）");
        copy.setDescription(source.getDescription());
        copy.setStartAt(source.getStartAt());
        copy.setEndAt(source.getEndAt());
        copy.setIsTemplate(Boolean.FALSE);
        copy.setSourceSurveyId(source.getId());
        copy.setScreeningValidOptionKeysJson(source.getScreeningValidOptionKeysJson());
        Survey savedCopy = surveyRepository.save(copy);
        Long copyId = savedCopy == null ? copy.getId() : savedCopy.getId();
        Map<Long, Long> sourceToCopyQuestionId = new LinkedHashMap<>();

        for (SurveyTarget target : targetRepository.findBySurveyId(surveyId)) {
            SurveyTarget row = new SurveyTarget();
            row.setSchoolId(currentUser.schoolId());
            row.setSurveyId(copyId);
            row.setTargetType(target.getTargetType());
            row.setTargetId(target.getTargetId());
            row.setCreatedBy(currentUser.id());
            targetRepository.save(row);
        }
        for (SurveySection section : sectionRepository.findBySurveyIdOrderBySortOrderAscIdAsc(surveyId)) {
            SurveySection sectionCopy = new SurveySection();
            sectionCopy.setSurveyId(copyId);
            sectionCopy.setTitle(section.getTitle());
            sectionCopy.setDescription(section.getDescription());
            sectionCopy.setSortOrder(section.getSortOrder());
            sectionCopy.setRenderMode(section.getRenderMode());
            SurveySection savedSection = sectionRepository.save(sectionCopy);
            Long sectionId = savedSection == null ? null : savedSection.getId();
            for (SurveyQuestion question : questionRepository.findBySectionIdOrderBySortOrderAscIdAsc(
                    section.getId())) {
                SurveyQuestion questionCopy = new SurveyQuestion();
                questionCopy.setSurveyId(copyId);
                questionCopy.setSectionId(sectionId);
                questionCopy.setSourceQuestionId(question.getSourceQuestionId());
                questionCopy.setType(question.getType());
                questionCopy.setStem(question.getStem());
                questionCopy.setSortOrder(question.getSortOrder());
                questionCopy.setOptionsJson(question.getOptionsJson());
                questionCopy.setMaxSelect(question.getMaxSelect());
                questionCopy.setExclusiveOptionKey(question.getExclusiveOptionKey());
                questionCopy.setRequired(question.getRequired());
                questionCopy.setScoringMode(question.getScoringMode());
                questionCopy.setOptionScoresJson(question.getOptionScoresJson());
                SurveyQuestion savedQuestion = questionRepository.save(questionCopy);
                sourceToCopyQuestionId.put(question.getId(),
                        savedQuestion == null ? questionCopy.getId() : savedQuestion.getId());
            }
        }
        if (source.getScreeningQuestionId() != null) {
            Long mapped = sourceToCopyQuestionId.get(source.getScreeningQuestionId());
            copy.setScreeningQuestionId(mapped);
            surveyRepository.save(copy);
        }
        return detail(currentUser, copyId);
    }

    public SurveyDetailView detail(CurrentUser currentUser, Long surveyId) {
        Survey survey = accessService.requireTeacherOwner(currentUser, surveyId);
        return buildDetail(survey, false, null, List.of());
    }

    public SurveyDetailView preview(CurrentUser currentUser, Long surveyId) {
        return detail(currentUser, surveyId);
    }

    public SurveyResultView results(CurrentUser currentUser, Long surveyId, String scope,
                                    Long crossTabQuestionId) {
        Survey survey = accessService.requireTeacherOwner(currentUser, surveyId);
        List<SurveyQuestion> questions = questionRepository.findBySurveyIdInDisplayOrder(surveyId);
        List<SurveyStatsService.AnsweredResponse> responses = scopedAnswers(survey, questions, scope);
        return statsService.buildResult(survey, questions, responses, crossTabQuestionId);
    }

    public PagedResult<SurveyResponseItem> responsePage(CurrentUser currentUser, Long surveyId,
                                                        String scope, ListQuery query) {
        Survey survey = accessService.requireTeacherOwner(currentUser, surveyId);
        List<SurveyQuestion> questions = questionRepository.findBySurveyIdInDisplayOrder(surveyId);
        List<SurveyStatsService.AnsweredResponse> answered = scopedAnswers(survey, questions, scope);
        List<SurveyResponseItem> items = SurveyStatsService.responseItems(
                answered, responseService.mapStudentNames(
                        answered.stream().map(SurveyStatsService.AnsweredResponse::response).toList()));
        int from = Math.min((query.page() - 1) * query.pageSize(), items.size());
        int to = Math.min(from + query.pageSize(), items.size());
        return new PagedResult<>(items.subList(from, to), query.page(), query.pageSize(), items.size());
    }

    public SurveyStatsService.Download export(CurrentUser currentUser, Long surveyId, String scope) {
        Survey survey = accessService.requireTeacherOwner(currentUser, surveyId);
        List<SurveyQuestion> questions = questionRepository.findBySurveyIdInDisplayOrder(surveyId);
        return statsService.exportCsv(survey, questions, scopedAnswers(survey, questions, scope), scope);
    }

    /** 三处口径的统一过滤入口：未配置问卷禁止 VALID/INVALID，其余按判定器过滤。 */
    private List<SurveyStatsService.AnsweredResponse> scopedAnswers(
            Survey survey, List<SurveyQuestion> questions, String scope) {
        SurveyResultScope parsed = SurveyResultScope.from(scope);
        if (parsed != SurveyResultScope.ALL && !eligibilityEvaluator.isConfigured(survey)) {
            throw new BusinessException(40000, "请先在编辑器配置核查题");
        }
        return eligibilityEvaluator.filter(survey, questions, responseService.loadAnswered(survey.getId()),
                parsed.name());
    }

    public PagedResult<SurveyListItem> teacherList(CurrentUser currentUser, ListQuery query,
                                                    String keyword, String status) {
        accessService.requireTeacher(currentUser);
        List<Survey> surveys = surveyRepository.findBySchoolIdAndCreatedByOrderByIdDesc(
                currentUser.schoolId(), currentUser.id());
        return page(filteredSurveys(surveys, keyword, status), query);
    }

    public SurveyTeacherSummary teacherSummary(CurrentUser currentUser, String keyword, String status) {
        accessService.requireTeacher(currentUser);
        List<Survey> surveys = surveyRepository.findBySchoolIdAndCreatedByOrderByIdDesc(
                currentUser.schoolId(), currentUser.id());
        List<Survey> filtered = filteredSurveys(surveys, keyword, status);
        long inProgress = filtered.stream()
                .filter(survey -> survey.getStatus() == SurveyStatus.PUBLISHED).count();
        long closed = filtered.stream()
                .filter(survey -> survey.getStatus() == SurveyStatus.CLOSED).count();
        return new SurveyTeacherSummary(surveys.size(), filtered.size(),
                (int) inProgress, (int) closed);
    }

    public PagedResult<SurveyListItem> adminList(CurrentUser currentUser, ListQuery query, String keyword) {
        accessService.requireSchoolScope(currentUser, currentUser.schoolId());
        // D27：校管列表不含草稿。
        List<Survey> surveys = surveyRepository.findBySchoolIdAndStatusInOrderByIdDesc(
                currentUser.schoolId(), List.of(SurveyStatus.PUBLISHED, SurveyStatus.CLOSED));
        return page(filteredSurveys(surveys, keyword, null), query);
    }

    public SurveySummaryView adminSummary(CurrentUser currentUser, Long surveyId) {
        accessService.requireSchoolScope(currentUser, currentUser.schoolId());
        Survey survey = surveyRepository.findByIdAndSchoolId(surveyId, currentUser.schoolId())
                .orElseThrow(() -> new BusinessException(40400, "问卷不存在"));
        if (survey.getStatus() == SurveyStatus.DRAFT) {
            throw new BusinessException(40400, "问卷不存在");
        }
        return statsService.buildSummary(survey, responseService.loadAnswered(surveyId));
    }

    public SurveyGroupedView groupedForStudent(CurrentUser currentUser) {
        List<StudentSurveyItem> todo = new ArrayList<>();
        List<StudentSurveyItem> ongoing = new ArrayList<>();
        List<StudentSurveyItem> submitted = new ArrayList<>();
        List<StudentSurveyItem> closed = new ArrayList<>();
        Set<Long> visibleIds = targetService.visibleSurveyIds(currentUser.schoolId(), currentUser.id());
        if (visibleIds.isEmpty()) {
            return new SurveyGroupedView(todo, ongoing, submitted, closed);
        }
        OffsetDateTime now = OffsetDateTime.now();
        for (Survey survey : surveyRepository.findByIdIn(visibleIds)) {
            if (survey.getStatus() == SurveyStatus.DRAFT) {
                continue;
            }
            boolean hasSubmitted = responseRepository.findBySurveyIdAndStudentUserId(
                    survey.getId(), currentUser.id()).isPresent();
            StudentSurveyItem item = toStudentItem(survey, hasSubmitted);
            if (hasSubmitted) {
                submitted.add(item);
            } else if (survey.getStatus() == SurveyStatus.CLOSED) {
                closed.add(item);
            } else if (survey.getStartAt() != null && now.isBefore(survey.getStartAt())) {
                todo.add(item);
            } else if (survey.getEndAt() != null && now.isAfter(survey.getEndAt())) {
                closed.add(item);
            } else {
                ongoing.add(item);
            }
        }
        return new SurveyGroupedView(todo, ongoing, submitted, closed);
    }

    public SurveyDetailView studentDetail(CurrentUser currentUser, Long surveyId) {
        if (!targetService.visibleSurveyIds(currentUser.schoolId(), currentUser.id()).contains(surveyId)) {
            throw new BusinessException(40300, "无权访问该问卷");
        }
        Survey survey = surveyRepository.findByIdAndSchoolId(surveyId, currentUser.schoolId())
                .orElseThrow(() -> new BusinessException(40300, "无权访问该问卷"));
        if (survey.getStatus() == SurveyStatus.DRAFT) {
            throw new BusinessException(40300, "无权访问该问卷");
        }
        var response = responseRepository.findBySurveyIdAndStudentUserId(surveyId, currentUser.id());
        List<SurveyResponseAnswerView> answers = response
                .map(item -> responseService.loadByResponseId(item.getId()))
                .orElse(List.of());
        return buildDetail(survey, response.isPresent(),
                response.map(item -> item.getStudentNo()).orElse(null), answers);
    }

    private List<Survey> filteredSurveys(List<Survey> surveys, String keyword, String status) {
        String normalized = keyword == null ? "" : keyword.trim().toLowerCase(Locale.ROOT);
        SurveyStatus parsedStatus = parseStatus(status);
        return surveys.stream()
                .filter(survey -> normalized.isEmpty()
                        || (survey.getTitle() != null
                        && survey.getTitle().toLowerCase(Locale.ROOT).contains(normalized)))
                .filter(survey -> parsedStatus == null || survey.getStatus() == parsedStatus)
                .toList();
    }

    private SurveyStatus parseStatus(String status) {
        if (status == null || status.trim().isEmpty()) {
            return null;
        }
        try {
            return SurveyStatus.valueOf(status.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            throw new BusinessException(40000, "状态参数无效");
        }
    }

    private PagedResult<SurveyListItem> page(List<Survey> surveys, ListQuery query) {
        List<SurveyListItem> filtered = surveys.stream().map(this::toListItem).toList();
        int from = Math.min((query.page() - 1) * query.pageSize(), filtered.size());
        int to = Math.min(from + query.pageSize(), filtered.size());
        return new PagedResult<>(filtered.subList(from, to), query.page(), query.pageSize(), filtered.size());
    }

    private SurveyListItem toListItem(Survey survey) {
        return new SurveyListItem(
                survey.getId(), survey.getTitle(),
                survey.getStatus() == null ? null : survey.getStatus().name(),
                survey.getStartAt(), survey.getEndAt(),
                responseRepository.countBySurveyId(survey.getId()),
                survey.getCreatedAt(), survey.getSourceSurveyId());
    }

    private StudentSurveyItem toStudentItem(Survey survey, boolean submitted) {
        return new StudentSurveyItem(survey.getId(), survey.getTitle(), survey.getDescription(),
                survey.getStatus() == null ? null : survey.getStatus().name(),
                survey.getStartAt(), survey.getEndAt(), submitted);
    }

    private SurveyDetailView buildDetail(Survey survey, boolean submitted, String studentNo,
                                         List<SurveyResponseAnswerView> answers) {
        Long surveyId = survey.getId();
        List<SurveyQuestion> questions = questionRepository.findBySurveyIdOrderBySortOrderAscIdAsc(surveyId);
        Set<Long> sourceIds = questions.stream()
                .map(SurveyQuestion::getSourceQuestionId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Set<Long> existingSourceIds = sourceIds.isEmpty()
                ? Set.of()
                : libraryRepository.findByIdInAndSchoolId(sourceIds, survey.getSchoolId()).stream()
                        .map(SurveyQuestionLibrary::getId)
                        .collect(Collectors.toSet());
        Map<Long, List<SurveyQuestion>> grouped = questions.stream()
                .collect(Collectors.groupingBy(SurveyQuestion::getSectionId, LinkedHashMap::new,
                        Collectors.toList()));
        List<SurveySectionView> sections = new ArrayList<>();
        for (SurveySection section : sectionRepository.findBySurveyIdOrderBySortOrderAscIdAsc(surveyId)) {
            List<SurveyQuestionView> questionViews = new ArrayList<>();
            for (SurveyQuestion question : grouped.getOrDefault(section.getId(), List.of())) {
                questionViews.add(new SurveyQuestionView(
                        question.getId(), question.getSourceQuestionId(), question.getType(),
                        question.getStem(), question.getSortOrder(),
                        jsonSupport.options(question.getOptionsJson()), question.getMaxSelect(),
                        question.getExclusiveOptionKey(), question.getRequired(), question.getScoringMode(),
                        jsonSupport.optionScores(question.getOptionScoresJson()),
                        question.getSourceQuestionId() != null
                                && !existingSourceIds.contains(question.getSourceQuestionId())));
            }
            sections.add(new SurveySectionView(section.getId(), section.getTitle(), section.getDescription(),
                    section.getSortOrder(), section.getRenderMode(), questionViews));
        }
        return new SurveyDetailView(
                surveyId, survey.getTitle(), survey.getDescription(),
                survey.getStatus() == null ? null : survey.getStatus().name(),
                survey.getIdentityMode(), survey.getStartAt(), survey.getEndAt(),
                sections, describeTargets(surveyId),
                survey.getSourceSurveyId(), survey.getCreatedBy(), submitted, studentNo, answers,
                survey.getScreeningQuestionId(), jsonSupport.optionKeys(survey.getScreeningValidOptionKeysJson()));
    }

    private List<com.opencode.teachingplatform.survey.dto.SurveyTargetView> describeTargets(Long surveyId) {
        List<com.opencode.teachingplatform.survey.dto.SurveyTargetView> views = new ArrayList<>();
        for (SurveyTarget target : targetRepository.findBySurveyId(surveyId)) {
            String name = null;
            if (SurveyTypeCodes.CLASS.equals(target.getTargetType())) {
                name = classRoomRepository.findByIdAndSchoolId(target.getTargetId(), target.getSchoolId())
                        .map(room -> room.getName()).orElse(null);
            } else if (SurveyTypeCodes.STUDENT.equals(target.getTargetType())) {
                name = sysUserRepository.findByIdAndSchoolId(target.getTargetId(), target.getSchoolId())
                        .map(user -> user.getUsername()).orElse(null);
            }
            views.add(new com.opencode.teachingplatform.survey.dto.SurveyTargetView(
                    target.getId(), target.getTargetType(), target.getTargetId(), name));
        }
        return views;
    }
}
