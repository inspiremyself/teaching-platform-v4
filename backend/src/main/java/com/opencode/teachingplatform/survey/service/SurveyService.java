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
import com.opencode.teachingplatform.survey.dto.SurveyRequests.UpdateSurveyRequest;
import com.opencode.teachingplatform.survey.entity.Survey;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import com.opencode.teachingplatform.survey.entity.SurveyQuestionLibrary;
import com.opencode.teachingplatform.survey.entity.SurveySection;
import com.opencode.teachingplatform.survey.entity.SurveyTarget;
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
        designService.saveDesign(currentUser, surveyId, new UpdateSurveyRequest(
                request.title(), request.description(), request.startAt(), request.endAt(),
                request.sections(), request.targets()));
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
        designService.saveDesign(currentUser, surveyId, request);
        return detail(currentUser, surveyId);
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
        Survey savedCopy = surveyRepository.save(copy);
        Long copyId = savedCopy == null ? copy.getId() : savedCopy.getId();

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
                questionRepository.save(questionCopy);
            }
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

    public SurveyResultView results(CurrentUser currentUser, Long surveyId, Long crossTabQuestionId) {
        Survey survey = accessService.requireTeacherOwner(currentUser, surveyId);
        List<SurveyQuestion> questions = questionRepository.findBySurveyIdInDisplayOrder(surveyId);
        List<SurveyStatsService.AnsweredResponse> responses = responseService.loadAnswered(surveyId);
        return statsService.buildResult(survey, questions, responses, crossTabQuestionId);
    }

    public PagedResult<SurveyResponseItem> responsePage(CurrentUser currentUser, Long surveyId,
                                                        ListQuery query) {
        List<SurveyResponseItem> items = responseService.listResponses(currentUser, surveyId);
        int from = Math.min((query.page() - 1) * query.pageSize(), items.size());
        int to = Math.min(from + query.pageSize(), items.size());
        return new PagedResult<>(items.subList(from, to), query.page(), query.pageSize(), items.size());
    }

    public SurveyStatsService.Download export(CurrentUser currentUser, Long surveyId) {
        Survey survey = accessService.requireTeacherOwner(currentUser, surveyId);
        List<SurveyQuestion> questions = questionRepository.findBySurveyIdInDisplayOrder(surveyId);
        return statsService.exportCsv(survey, questions, responseService.loadAnswered(surveyId));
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
                survey.getSourceSurveyId(), survey.getCreatedBy(), submitted, studentNo, answers);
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
