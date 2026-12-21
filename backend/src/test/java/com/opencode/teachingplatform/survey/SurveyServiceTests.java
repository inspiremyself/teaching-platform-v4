package com.opencode.teachingplatform.survey;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.clazz.repository.ClassRoomRepository;
import com.opencode.teachingplatform.auth.repository.SysUserRepository;
import com.opencode.teachingplatform.common.api.ListQuery;
import com.opencode.teachingplatform.common.api.PagedResult;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.survey.dto.SurveyDetailView;
import com.opencode.teachingplatform.survey.dto.SurveyGroupedView;
import com.opencode.teachingplatform.survey.dto.SurveyQuestionOption;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.AnswerInput;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.CreateSurveyRequest;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.ScreeningConfigRequest;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.SubmitSurveyRequest;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.TargetInput;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.UpdateSurveyRequest;
import com.opencode.teachingplatform.survey.dto.SurveyResponseAnswerView;
import com.opencode.teachingplatform.survey.dto.SurveyResponseItem;
import com.opencode.teachingplatform.survey.dto.SurveySummaryView;
import com.opencode.teachingplatform.survey.entity.Survey;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import com.opencode.teachingplatform.survey.entity.SurveyResponse;
import com.opencode.teachingplatform.survey.entity.SurveySection;
import com.opencode.teachingplatform.survey.enums.ResponseStatus;
import com.opencode.teachingplatform.survey.enums.SurveyStatus;
import com.opencode.teachingplatform.survey.repository.SurveyAnswerRepository;
import com.opencode.teachingplatform.survey.repository.SurveyQuestionLibraryRepository;
import com.opencode.teachingplatform.survey.repository.SurveyQuestionRepository;
import com.opencode.teachingplatform.survey.repository.SurveyRepository;
import com.opencode.teachingplatform.survey.repository.SurveyResponseRepository;
import com.opencode.teachingplatform.survey.repository.SurveySectionRepository;
import com.opencode.teachingplatform.survey.repository.SurveyTargetRepository;
import com.opencode.teachingplatform.survey.service.SurveyAccessService;
import com.opencode.teachingplatform.survey.service.SurveyDesignService;
import com.opencode.teachingplatform.survey.service.SurveyEligibilityEvaluator;
import com.opencode.teachingplatform.survey.service.SurveyJsonSupport;
import com.opencode.teachingplatform.survey.service.SurveyResponseService;
import com.opencode.teachingplatform.survey.service.SurveyService;
import com.opencode.teachingplatform.survey.service.SurveyStatsService;
import com.opencode.teachingplatform.survey.service.SurveyTargetService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** 主表状态机、学生可见性、校管汇总范围与重复提交。 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class SurveyServiceTests {

    private static final CurrentUser TEACHER =
            new CurrentUser(1L, "t9001", "教师", UserRole.TEACHER, 1L, "session");
    private static final CurrentUser STUDENT =
            new CurrentUser(2L, "20260001", "学生", UserRole.STUDENT, 1L, "session");
    private static final CurrentUser ADMIN =
            new CurrentUser(3L, "admin9001", "校管", UserRole.SCHOOL_ADMIN, 1L, "session");

    @Mock private SurveyRepository surveyRepository;
    @Mock private SurveySectionRepository sectionRepository;
    @Mock private SurveyQuestionRepository questionRepository;
    @Mock private SurveyQuestionLibraryRepository libraryRepository;
    @Mock private SurveyTargetRepository targetRepository;
    @Mock private SurveyResponseRepository responseRepository;
    @Mock private SurveyAnswerRepository answerRepository;
    @Mock private SurveyAccessService accessService;
    @Mock private SurveyTargetService targetService;
    @Mock private SurveyDesignService designService;
    @Mock private SurveyResponseService responseService;
    @Mock private SurveyStatsService statsService;
    @Mock private SurveyJsonSupport jsonSupport;
    @Mock private SurveyEligibilityEvaluator eligibilityEvaluator;
    @Mock private ClassRoomRepository classRoomRepository;
    @Mock private SysUserRepository sysUserRepository;

    @InjectMocks
    private SurveyService surveyService;

    @BeforeEach
    void setUp() {
        when(sectionRepository.findBySurveyIdOrderBySortOrderAscIdAsc(anyLong())).thenReturn(List.of());
        when(questionRepository.findBySurveyIdOrderBySortOrderAscIdAsc(anyLong())).thenReturn(List.of());
        when(targetRepository.findBySurveyId(anyLong())).thenReturn(List.of());
        when(responseRepository.countBySurveyId(anyLong())).thenReturn(0L);
    }

    @Test
    void teacherCreatesPublishesClosesAndCopiesSurvey() {
        AtomicLong ids = new AtomicLong(10L);
        java.util.concurrent.atomic.AtomicReference<Survey> savedCopy = new java.util.concurrent.atomic.AtomicReference<>();
        when(surveyRepository.save(any(Survey.class))).thenAnswer(invocation -> {
            Survey survey = invocation.getArgument(0);
            if (survey.getId() == null) {
                ReflectionTestUtils.setField(survey, "id", ids.getAndIncrement());
            }
            if (survey.getSourceSurveyId() != null) {
                savedCopy.set(survey);
            }
            return survey;
        });
        when(accessService.requireTeacherOwner(TEACHER, 10L)).thenReturn(survey(10L, SurveyStatus.DRAFT));
        when(accessService.requireTeacherOwner(TEACHER, 11L)).thenAnswer(invocation -> savedCopy.get());
        when(targetRepository.existsBySurveyId(10L)).thenReturn(true);
        when(questionRepository.countBySurveyId(10L)).thenReturn(1L);

        SurveyDetailView created = surveyService.create(TEACHER, new CreateSurveyRequest(
                "问卷", "", "BIND_LOGIN", null, null, List.of(),
                List.of(new TargetInput("CLASS", 11L)), null, List.of()));
        assertThat(created.id()).isEqualTo(10L);
        assertThat(created.status()).isEqualTo("DRAFT");
        ArgumentCaptor<Survey> savedSurvey = ArgumentCaptor.forClass(Survey.class);
        verify(surveyRepository, org.mockito.Mockito.atLeastOnce()).save(savedSurvey.capture());
        assertThat(savedSurvey.getAllValues().getFirst().getTitle()).isEqualTo("问卷");

        assertThat(surveyService.publish(TEACHER, 10L).status()).isEqualTo("PUBLISHED");
        assertThat(surveyService.close(TEACHER, 10L).status()).isEqualTo("CLOSED");
        SurveyDetailView copy = surveyService.copy(TEACHER, 10L);
        assertThat(copy.status()).isEqualTo("DRAFT");
        assertThat(copy.sourceSurveyId()).isEqualTo(10L);

        CurrentUser other = new CurrentUser(9L, "other", "他人", UserRole.TEACHER, 1L, "session");
        when(accessService.requireTeacherOwner(other, 10L))
                .thenThrow(new BusinessException(40300, "无权限访问该问卷"));
        assertThatThrownBy(() -> surveyService.detail(other, 10L))
                .isInstanceOf(BusinessException.class).extracting("code").isEqualTo(40300);
    }

    @Test
    void studentOnlySeesPublishedTargetsInEffectivePeriod() {
        OffsetDateTime now = OffsetDateTime.now();
        Survey upcoming = survey(10L, SurveyStatus.PUBLISHED);
        upcoming.setStartAt(now.plusDays(1));
        Survey ongoing = survey(11L, SurveyStatus.PUBLISHED);
        Survey draft = survey(12L, SurveyStatus.DRAFT);
        Survey expired = survey(13L, SurveyStatus.PUBLISHED);
        expired.setEndAt(now.minusSeconds(1));

        when(targetService.visibleSurveyIds(1L, 2L)).thenReturn(Set.of(10L, 11L, 12L, 13L));
        when(surveyRepository.findByIdIn(Set.of(10L, 11L, 12L, 13L)))
                .thenReturn(List.of(upcoming, ongoing, draft, expired));
        when(responseRepository.findBySurveyIdAndStudentUserId(anyLong(), eq(2L)))
                .thenReturn(Optional.empty());

        SurveyGroupedView grouped = surveyService.groupedForStudent(STUDENT);
        assertThat(grouped.todo()).extracting("id").containsExactly(10L);
        assertThat(grouped.ongoing()).extracting("id").containsExactly(11L);
        assertThat(grouped.closed()).extracting("id").containsExactly(13L);
        assertThat(grouped.submitted()).isEmpty();
        List<Long> allShownIds = new java.util.ArrayList<>();
        grouped.todo().forEach(item -> allShownIds.add(item.id()));
        grouped.ongoing().forEach(item -> allShownIds.add(item.id()));
        grouped.submitted().forEach(item -> allShownIds.add(item.id()));
        grouped.closed().forEach(item -> allShownIds.add(item.id()));
        assertThat(allShownIds).doesNotContain(12L);

        CurrentUser outsider = new CurrentUser(4L, "20260004", "旁人", UserRole.STUDENT, 1L, "s");
        when(targetService.visibleSurveyIds(1L, 4L)).thenReturn(Set.of());
        assertThatThrownBy(() -> surveyService.studentDetail(outsider, 10L))
                .isInstanceOf(BusinessException.class).extracting("code").isEqualTo(40300);
    }

    @Test
    void schoolAdminSummaryExcludesDrafts() {
        Survey published = survey(10L, SurveyStatus.PUBLISHED);
        Survey draft = survey(12L, SurveyStatus.DRAFT);
        when(surveyRepository.findBySchoolIdAndStatusInOrderByIdDesc(
                1L, List.of(SurveyStatus.PUBLISHED, SurveyStatus.CLOSED)))
                .thenReturn(List.of(published));
        when(surveyRepository.findByIdAndSchoolId(10L, 1L)).thenReturn(Optional.of(published));
        when(surveyRepository.findByIdAndSchoolId(12L, 1L)).thenReturn(Optional.of(draft));
        when(responseService.loadAnswered(10L)).thenReturn(List.of());
        when(statsService.buildSummary(eq(published), anyList())).thenReturn(
                new SurveySummaryView(10L, "问卷", "PUBLISHED", 0));

        PagedResult<com.opencode.teachingplatform.survey.dto.SurveyListItem> page =
                surveyService.adminList(ADMIN, ListQuery.of(1, 10, null, null), null);
        assertThat(page.items()).extracting("id").containsExactly(10L);
        verify(surveyRepository).findBySchoolIdAndStatusInOrderByIdDesc(
                1L, List.of(SurveyStatus.PUBLISHED, SurveyStatus.CLOSED));
        assertThat(surveyService.adminSummary(ADMIN, 10L).surveyId()).isEqualTo(10L);
        assertThatThrownBy(() -> surveyService.adminSummary(ADMIN, 12L))
                .isInstanceOf(BusinessException.class).extracting("code").isEqualTo(40400);

        List<String> components = Arrays.stream(SurveySummaryView.class.getRecordComponents())
                .map(component -> component.getName()).toList();
        assertThat(components).doesNotContain("responses", "answers", "export");
    }

    @Test
    void teacherListFiltersByStatus() {
        Survey draft = survey(10L, SurveyStatus.DRAFT);
        Survey published = survey(11L, SurveyStatus.PUBLISHED);
        Survey closed = survey(12L, SurveyStatus.CLOSED);
        when(surveyRepository.findBySchoolIdAndCreatedByOrderByIdDesc(1L, 1L))
                .thenReturn(List.of(draft, published, closed));

        PagedResult<com.opencode.teachingplatform.survey.dto.SurveyListItem> page =
                surveyService.teacherList(TEACHER, ListQuery.of(1, 10, null, null), null, "PUBLISHED");
        assertThat(page.items()).extracting("id").containsExactly(11L);
        assertThat(page.total()).isEqualTo(1);
    }

    @Test
    void teacherSummaryCountsByScope() {
        Survey draft = survey(10L, SurveyStatus.DRAFT);
        draft.setTitle("其他问卷");
        Survey published = survey(11L, SurveyStatus.PUBLISHED);
        published.setTitle("目标问卷A");
        Survey closed = survey(12L, SurveyStatus.CLOSED);
        closed.setTitle("目标问卷B");
        when(surveyRepository.findBySchoolIdAndCreatedByOrderByIdDesc(1L, 1L))
                .thenReturn(List.of(draft, published, closed));

        com.opencode.teachingplatform.survey.dto.SurveyTeacherSummary summary =
                surveyService.teacherSummary(TEACHER, "目标", null);
        assertThat(summary.total()).isEqualTo(3);
        assertThat(summary.filtered()).isEqualTo(2);
        assertThat(summary.inProgress()).isEqualTo(1);
        assertThat(summary.closed()).isEqualTo(1);
    }

    @Test
    void teacherSummaryRejectsInvalidStatus() {
        when(surveyRepository.findBySchoolIdAndCreatedByOrderByIdDesc(1L, 1L)).thenReturn(List.of());
        assertThatThrownBy(() -> surveyService.teacherSummary(TEACHER, null, "UNKNOWN"))
                .isInstanceOf(BusinessException.class).extracting("code").isEqualTo(40000);
    }

    @Test
    void duplicateSubmitReturns40000() {
        SurveyResponseService responseServiceUnderTest = new SurveyResponseService(
                surveyRepository, questionRepository, responseRepository, answerRepository,
                targetService, accessService, jsonSupport, sysUserRepository);
        Survey published = survey(10L, SurveyStatus.PUBLISHED);
        SurveyResponse existing = new SurveyResponse();
        ReflectionTestUtils.setField(existing, "id", 100L);
        existing.setSurveyId(10L);
        existing.setStudentUserId(2L);
        existing.setStudentNo("20260001");
        existing.setStatus(ResponseStatus.SUBMITTED);

        when(targetService.visibleSurveyIds(1L, 2L)).thenReturn(Set.of(10L));
        when(surveyRepository.findByIdAndSchoolId(10L, 1L)).thenReturn(Optional.of(published));
        when(responseRepository.findBySurveyIdAndStudentUserId(10L, 2L))
                .thenReturn(Optional.of(existing));
        when(questionRepository.findBySurveyIdOrderBySortOrderAscIdAsc(10L)).thenReturn(List.of());

        assertThatThrownBy(() -> responseServiceUnderTest.submit(STUDENT, 10L,
                new SubmitSurveyRequest(List.of(new AnswerInput(1L, List.of("A"), null)))))
                .isInstanceOf(BusinessException.class)
                .satisfies(exception -> {
                    BusinessException business = (BusinessException) exception;
                    assertThat(business.getCode()).isEqualTo(40000);
                    assertThat(business.getMessage()).isEqualTo("该问卷已提交");
                });

        SurveyDetailView detail = surveyService.studentDetail(STUDENT, 10L);
        assertThat(detail.submitted()).isTrue();
        assertThat(detail.studentNo()).isEqualTo("20260001");
    }

    @Test
    void detailMarksDeletedLibrarySource() {
        Survey survey = survey(10L, SurveyStatus.PUBLISHED);
        SurveySection section = new SurveySection();
        ReflectionTestUtils.setField(section, "id", 5L);
        section.setSurveyId(10L);
        section.setTitle("章节");
        section.setSortOrder(1);
        section.setRenderMode("LIST");
        SurveyQuestion question = new SurveyQuestion();
        ReflectionTestUtils.setField(question, "id", 50L);
        question.setSurveyId(10L);
        question.setSectionId(5L);
        question.setSourceQuestionId(7L);
        question.setType("SINGLE");
        question.setStem("题目");
        question.setSortOrder(1);
        question.setRequired(Boolean.TRUE);
        question.setScoringMode("NONE");

        when(accessService.requireTeacherOwner(TEACHER, 10L)).thenReturn(survey);
        when(sectionRepository.findBySurveyIdOrderBySortOrderAscIdAsc(10L)).thenReturn(List.of(section));
        when(questionRepository.findBySurveyIdOrderBySortOrderAscIdAsc(10L)).thenReturn(List.of(question));
        when(libraryRepository.findByIdInAndSchoolId(eq(Set.of(7L)), eq(1L))).thenReturn(List.of());

        SurveyDetailView detail = surveyService.detail(TEACHER, 10L);
        assertThat(detail.sections()).hasSize(1);
        assertThat(detail.sections().get(0).questions()).hasSize(1);
        assertThat(detail.sections().get(0).questions().get(0).sourceDeleted()).isTrue();
    }

    @Test
    void publishedSurveyRejectsDeleteAndExtendedEndAt() {
        Survey published = survey(10L, SurveyStatus.PUBLISHED);
        published.setStartAt(OffsetDateTime.parse("2026-01-01T00:00:00Z"));
        published.setEndAt(OffsetDateTime.parse("2026-12-31T00:00:00Z"));
        when(accessService.requireTeacherOwner(TEACHER, 10L)).thenReturn(published);

        assertThatThrownBy(() -> surveyService.delete(TEACHER, 10L))
                .isInstanceOf(BusinessException.class).extracting("code").isEqualTo(40000);

        UpdateSurveyRequest request = new UpdateSurveyRequest("标题", "", published.getStartAt(),
                published.getEndAt().plusDays(1), List.of(), List.of(new TargetInput("CLASS", 11L)), null, List.of());
        assertThatThrownBy(() -> surveyService.update(TEACHER, 10L, request))
                .isInstanceOf(BusinessException.class).extracting("code").isEqualTo(40000);

        UpdateSurveyRequest changedStart = new UpdateSurveyRequest("标题", "",
                published.getStartAt().plusDays(1), published.getEndAt(),
                List.of(), List.of(new TargetInput("CLASS", 11L)), null, List.of());
        assertThatThrownBy(() -> surveyService.update(TEACHER, 10L, changedStart))
                .isInstanceOf(BusinessException.class).extracting("code").isEqualTo(40000);

        UpdateSurveyRequest shortened = new UpdateSurveyRequest("标题", "",
                published.getStartAt(), published.getEndAt().minusDays(1),
                List.of(), List.of(new TargetInput("CLASS", 11L)), null, List.of());
        assertThat(surveyService.update(TEACHER, 10L, shortened).id()).isEqualTo(10L);
    }

    @Test
    void studentDetailReturnsOwnAnswersForReview() {
        Survey published = survey(10L, SurveyStatus.PUBLISHED);
        when(targetService.visibleSurveyIds(1L, 2L)).thenReturn(Set.of(10L));
        when(surveyRepository.findByIdAndSchoolId(10L, 1L)).thenReturn(Optional.of(published));
        SurveyResponse response = new SurveyResponse();
        ReflectionTestUtils.setField(response, "id", 77L);
        response.setStudentNo("20260001");
        when(responseRepository.findBySurveyIdAndStudentUserId(10L, 2L)).thenReturn(Optional.of(response));
        SurveyResponseAnswerView answer = new SurveyResponseAnswerView(125L, List.of("A"), null);
        when(responseService.loadByResponseId(77L)).thenReturn(List.of(answer));

        SurveyDetailView detail = surveyService.studentDetail(STUDENT, 10L);
        assertThat(detail.submitted()).isTrue();
        assertThat(detail.answers()).containsExactly(answer);
    }

    @Test
    void publishAndCopyValidateExistingTargets() {
        Survey draft = survey(10L, SurveyStatus.DRAFT);
        Survey copy = survey(11L, SurveyStatus.DRAFT);
        when(accessService.requireTeacherOwner(TEACHER, 10L)).thenReturn(draft);
        when(accessService.requireTeacherOwner(TEACHER, 11L)).thenReturn(copy);
        when(surveyRepository.save(any(Survey.class))).thenAnswer(invocation -> {
            Survey row = invocation.getArgument(0);
            if (row.getId() == null) {
                ReflectionTestUtils.setField(row, "id", 11L);
            }
            return row;
        });
        when(targetRepository.existsBySurveyId(10L)).thenReturn(true);
        when(questionRepository.countBySurveyId(10L)).thenReturn(1L);

        surveyService.publish(TEACHER, 10L);
        surveyService.copy(TEACHER, 10L);
        org.mockito.Mockito.verify(targetService, org.mockito.Mockito.times(2))
                .validateExistingTargets(TEACHER, 10L);
    }

    @Test
    void resultsUseSectionAwareDisplayOrder() {
        Survey published = survey(10L, SurveyStatus.PUBLISHED);
        when(accessService.requireTeacherOwner(TEACHER, 10L)).thenReturn(published);
        SurveyQuestion sectionBFirst = question(2L, "章节B第1题");
        SurveyQuestion sectionAFirst = question(1L, "章节A第1题");
        List<SurveyQuestion> displayOrder = List.of(sectionBFirst, sectionAFirst);
        when(questionRepository.findBySurveyIdInDisplayOrder(10L)).thenReturn(displayOrder);

        surveyService.results(TEACHER, 10L, "ALL", null);

        ArgumentCaptor<List<SurveyQuestion>> captor = ArgumentCaptor.forClass(List.class);
        org.mockito.Mockito.verify(statsService).buildResult(eq(published), captor.capture(), anyList(), eq(null));
        assertThat(captor.getValue()).containsExactlyElementsOf(displayOrder);
        org.mockito.Mockito.verify(questionRepository, org.mockito.Mockito.never())
                .findBySurveyIdOrderBySortOrderAscIdAsc(10L);
    }

    @Test
    void exportUsesSectionAwareDisplayOrder() {
        Survey published = survey(10L, SurveyStatus.PUBLISHED);
        when(accessService.requireTeacherOwner(TEACHER, 10L)).thenReturn(published);
        SurveyQuestion sectionBFirst = question(2L, "章节B第1题");
        SurveyQuestion sectionAFirst = question(1L, "章节A第1题");
        List<SurveyQuestion> displayOrder = List.of(sectionBFirst, sectionAFirst);
        when(questionRepository.findBySurveyIdInDisplayOrder(10L)).thenReturn(displayOrder);

        surveyService.export(TEACHER, 10L, "ALL");

        ArgumentCaptor<List<SurveyQuestion>> captor = ArgumentCaptor.forClass(List.class);
        org.mockito.Mockito.verify(statsService).exportCsv(eq(published), captor.capture(), anyList(), eq("ALL"));
        assertThat(captor.getValue()).containsExactlyElementsOf(displayOrder);
        org.mockito.Mockito.verify(questionRepository, org.mockito.Mockito.never())
                .findBySurveyIdOrderBySortOrderAscIdAsc(10L);
    }

    @Test
    void unconfiguredScopeReturns40000() {
        Survey survey = survey(10L, SurveyStatus.PUBLISHED);
        when(accessService.requireTeacherOwner(TEACHER, 10L)).thenReturn(survey);
        assertThatThrownBy(() -> surveyService.results(TEACHER, 10L, "VALID", null))
                .isInstanceOf(BusinessException.class)
                .extracting("code", "message")
                .containsExactly(40000, "请先在编辑器配置核查题");
        assertThatThrownBy(() -> surveyService.responsePage(TEACHER, 10L, "INVALID", ListQuery.of(1, 10, null, null)))
                .isInstanceOf(BusinessException.class)
                .extracting("code", "message")
                .containsExactly(40000, "请先在编辑器配置核查题");
    }

    @Test
    void resultsAndResponsePageRespectScope() {
        Survey survey = survey(10L, SurveyStatus.PUBLISHED);
        survey.setScreeningQuestionId(1L);
        survey.setScreeningValidOptionKeysJson("[\"C\"]");
        when(accessService.requireTeacherOwner(TEACHER, 10L)).thenReturn(survey);
        SurveyQuestion q = question(1L, "核查题");
        when(questionRepository.findBySurveyIdInDisplayOrder(10L)).thenReturn(List.of(q));
        SurveyStatsService.AnsweredResponse a1 =
                new SurveyStatsService.AnsweredResponse(new SurveyResponse(), List.of());
        SurveyStatsService.AnsweredResponse a2 =
                new SurveyStatsService.AnsweredResponse(new SurveyResponse(), List.of());
        List<SurveyStatsService.AnsweredResponse> all = List.of(a1, a2);
        when(responseService.loadAnswered(10L)).thenReturn(all);
        when(eligibilityEvaluator.isConfigured(survey)).thenReturn(true);
        when(eligibilityEvaluator.filter(eq(survey), anyList(), eq(all), eq("VALID"))).thenReturn(List.of(a1));
        when(eligibilityEvaluator.filter(eq(survey), anyList(), eq(all), eq("INVALID"))).thenReturn(List.of(a2));

        surveyService.results(TEACHER, 10L, "VALID", null);
        verify(statsService).buildResult(eq(survey), anyList(), eq(List.of(a1)), eq(null));
        surveyService.results(TEACHER, 10L, "INVALID", null);
        verify(statsService).buildResult(eq(survey), anyList(), eq(List.of(a2)), eq(null));

        PagedResult<SurveyResponseItem> validPage = surveyService.responsePage(
                TEACHER, 10L, "VALID", ListQuery.of(1, 10, null, null));
        assertThat(validPage.total()).isEqualTo(1);
        assertThat(validPage.items()).hasSize(1);
        PagedResult<SurveyResponseItem> invalidPage = surveyService.responsePage(
                TEACHER, 10L, "INVALID", ListQuery.of(1, 10, null, null));
        assertThat(invalidPage.total()).isEqualTo(1);
    }

    @Test
    void createAndUpdatePersistScreeningConfig() {
        SurveyQuestion question = question(100L, "核查题");
        question.setOptionsJson("[{\"key\":\"C\",\"label\":\"C\"},{\"key\":\"D\",\"label\":\"D\"}]");
        java.util.concurrent.atomic.AtomicReference<Survey> saved = new java.util.concurrent.atomic.AtomicReference<>();
        when(surveyRepository.save(any(Survey.class))).thenAnswer(invocation -> {
            Survey row = invocation.getArgument(0);
            if (row.getId() == null) {
                ReflectionTestUtils.setField(row, "id", 10L);
            }
            saved.set(row);
            return row;
        });
        when(accessService.requireTeacherOwner(TEACHER, 10L)).thenAnswer(invocation -> saved.get());
        when(questionRepository.findBySurveyIdInDisplayOrder(10L)).thenReturn(List.of(question));
        when(jsonSupport.options(question.getOptionsJson())).thenReturn(List.of(
                new SurveyQuestionOption("C", "C"), new SurveyQuestionOption("D", "D")));
        when(jsonSupport.write(List.of("C"))).thenReturn("[\"C\"]");
        when(jsonSupport.write(List.of("D"))).thenReturn("[\"D\"]");
        when(jsonSupport.optionKeys("[\"C\"]")).thenReturn(List.of("C"));
        when(jsonSupport.optionKeys("[\"D\"]")).thenReturn(List.of("D"));

        SurveyDetailView created = surveyService.create(TEACHER, new CreateSurveyRequest(
                "问卷", "", "BIND_LOGIN", null, null, List.of(),
                List.of(new TargetInput("CLASS", 11L)), 100L, List.of("C")));
        assertThat(created.screeningQuestionId()).isEqualTo(100L);
        assertThat(created.screeningValidOptionKeys()).containsExactly("C");

        SurveyDetailView updated = surveyService.update(TEACHER, 10L, new UpdateSurveyRequest(
                "问卷", "", null, null, List.of(),
                List.of(new TargetInput("CLASS", 11L)), 100L, List.of("D")));
        assertThat(updated.screeningQuestionId()).isEqualTo(100L);
        assertThat(updated.screeningValidOptionKeys()).containsExactly("D");
        assertThat(saved.get().getScreeningValidOptionKeysJson()).isEqualTo("[\"D\"]");
    }

    @Test
    void updateRemapsScreeningQuestionIdAfterDesignSave() {
        Survey survey = survey(10L, SurveyStatus.DRAFT);
        when(accessService.requireTeacherOwner(TEACHER, 10L)).thenReturn(survey);
        SurveyQuestion oldQuestion = question(100L, "核查题");
        oldQuestion.setOptionsJson("[]");
        SurveyQuestion rebuiltQuestion = question(200L, "核查题");
        rebuiltQuestion.setOptionsJson("[]");
        when(questionRepository.findBySurveyIdInDisplayOrder(10L))
                .thenReturn(List.of(oldQuestion))
                .thenReturn(List.of(rebuiltQuestion));
        when(jsonSupport.options(anyString())).thenReturn(List.of(new SurveyQuestionOption("A", "A")));
        when(jsonSupport.write(List.of("A"))).thenReturn("[\"A\"]");
        when(jsonSupport.optionKeys("[\"A\"]")).thenReturn(List.of("A"));

        SurveyDetailView updated = surveyService.update(TEACHER, 10L,
                requestWithConfig(100L, List.of("A")));

        assertThat(updated.screeningQuestionId()).isEqualTo(200L);
        assertThat(updated.screeningValidOptionKeys()).containsExactly("A");
    }

    @Test
    void screeningConfigRejectsNonSingleOrNonSubset() {
        Survey survey = survey(10L, SurveyStatus.DRAFT);
        when(accessService.requireTeacherOwner(TEACHER, 10L)).thenReturn(survey);
        SurveyQuestion single = question(100L, "核查题");
        single.setOptionsJson("[]");
        SurveyQuestion multi = question(100L, "核查题");
        multi.setType("MULTI");
        when(jsonSupport.options(anyString())).thenReturn(List.of(new SurveyQuestionOption("C", "C")));

        assertThatThrownBy(() -> surveyService.update(TEACHER, 10L, requestWithConfig(999L, List.of("C"))))
                .isInstanceOf(BusinessException.class)
                .extracting("message").isEqualTo("核查题不存在");
        when(questionRepository.findBySurveyIdInDisplayOrder(10L)).thenReturn(List.of(multi));
        assertThatThrownBy(() -> surveyService.update(TEACHER, 10L, requestWithConfig(100L, List.of("C"))))
                .isInstanceOf(BusinessException.class)
                .extracting("message").isEqualTo("核查题必须为单选题");
        when(questionRepository.findBySurveyIdInDisplayOrder(10L)).thenReturn(List.of(single));
        assertThatThrownBy(() -> surveyService.update(TEACHER, 10L, requestWithConfig(100L, List.of())))
                .isInstanceOf(BusinessException.class)
                .extracting("message").isEqualTo("有效选项不能为空");
        assertThatThrownBy(() -> surveyService.update(TEACHER, 10L, requestWithConfig(100L, List.of("X"))))
                .isInstanceOf(BusinessException.class)
                .extracting("message").isEqualTo("有效选项必须是核查题选项的子集");
    }

    @Test
    void updateScreeningConfigOnPublishedAndClosedKeepsQuestionIds() {
        for (SurveyStatus status : List.of(SurveyStatus.PUBLISHED, SurveyStatus.CLOSED)) {
            Survey survey = survey(10L, status);
            SurveyQuestion question = question(100L, "核查题");
            question.setOptionsJson("[{\"key\":\"C\",\"label\":\"C\"}]");
            when(accessService.requireTeacherOwner(TEACHER, 10L)).thenReturn(survey);
            when(questionRepository.findBySurveyIdInDisplayOrder(10L)).thenReturn(List.of(question));
            when(jsonSupport.options(anyString())).thenReturn(List.of(new SurveyQuestionOption("C", "C")));
            when(jsonSupport.write(List.of("C"))).thenReturn("[\"C\"]");
            when(jsonSupport.optionKeys("[\"C\"]")).thenReturn(List.of("C"));

            SurveyDetailView result = surveyService.updateScreeningConfig(
                    TEACHER, 10L, new ScreeningConfigRequest(100L, List.of("C")));

            assertThat(result.screeningQuestionId()).isEqualTo(100L);
            assertThat(result.screeningValidOptionKeys()).containsExactly("C");
            assertThat(survey.getScreeningQuestionId()).isEqualTo(100L);
            assertThat(survey.getScreeningValidOptionKeysJson()).isEqualTo("[\"C\"]");
            // 受限编辑不重建题目：findBySurveyId 只被 applyScreeningConfig 读取，无 deleteBySurveyId 调用。
            org.mockito.Mockito.verify(questionRepository, org.mockito.Mockito.never()).deleteBySurveyId(10L);
            assertThat(question.getId()).isEqualTo(100L);
            org.mockito.Mockito.clearInvocations(questionRepository);
        }
    }

    @Test
    void updateScreeningConfigRejectsInvalidAndClearsOnNull() {
        Survey survey = survey(10L, SurveyStatus.CLOSED);
        when(accessService.requireTeacherOwner(TEACHER, 10L)).thenReturn(survey);
        SurveyQuestion single = question(100L, "核查题");
        single.setOptionsJson("[]");
        SurveyQuestion multi = question(100L, "核查题");
        multi.setType("MULTI");
        when(jsonSupport.options(anyString())).thenReturn(List.of(new SurveyQuestionOption("C", "C")));
        when(questionRepository.findBySurveyIdInDisplayOrder(10L)).thenReturn(List.of(single));

        assertThatThrownBy(() -> surveyService.updateScreeningConfig(
                TEACHER, 10L, new ScreeningConfigRequest(999L, List.of("C"))))
                .isInstanceOf(BusinessException.class).extracting("message").isEqualTo("核查题不存在");
        when(questionRepository.findBySurveyIdInDisplayOrder(10L)).thenReturn(List.of(multi));
        assertThatThrownBy(() -> surveyService.updateScreeningConfig(
                TEACHER, 10L, new ScreeningConfigRequest(100L, List.of("C"))))
                .isInstanceOf(BusinessException.class).extracting("message").isEqualTo("核查题必须为单选题");
        when(questionRepository.findBySurveyIdInDisplayOrder(10L)).thenReturn(List.of(single));
        assertThatThrownBy(() -> surveyService.updateScreeningConfig(
                TEACHER, 10L, new ScreeningConfigRequest(100L, List.of())))
                .isInstanceOf(BusinessException.class).extracting("message").isEqualTo("有效选项不能为空");
        assertThatThrownBy(() -> surveyService.updateScreeningConfig(
                TEACHER, 10L, new ScreeningConfigRequest(100L, List.of("X"))))
                .isInstanceOf(BusinessException.class)
                .extracting("message").isEqualTo("有效选项必须是核查题选项的子集");

        SurveyDetailView cleared = surveyService.updateScreeningConfig(
                TEACHER, 10L, new ScreeningConfigRequest(null, null));
        assertThat(cleared.screeningQuestionId()).isNull();
        assertThat(survey.getScreeningQuestionId()).isNull();
        assertThat(survey.getScreeningValidOptionKeysJson()).isNull();
    }

    @Test
    void updateScreeningConfigForbiddenForNonOwner() {
        CurrentUser other = new CurrentUser(9L, "other", "他人", UserRole.TEACHER, 1L, "session");
        when(accessService.requireTeacherOwner(other, 10L))
                .thenThrow(new BusinessException(40300, "无权限访问该问卷"));

        assertThatThrownBy(() -> surveyService.updateScreeningConfig(
                other, 10L, new ScreeningConfigRequest(100L, List.of("C"))))
                .isInstanceOf(BusinessException.class).extracting("code").isEqualTo(40300);
        org.mockito.Mockito.verify(questionRepository, org.mockito.Mockito.never())
                .findBySurveyIdInDisplayOrder(10L);
    }

    @Test
    void copyRemapsScreeningQuestionIdToCopiedQuestion() {
        Survey source = survey(10L, SurveyStatus.DRAFT);
        source.setScreeningQuestionId(100L);
        source.setScreeningValidOptionKeysJson("[\"C\"]");
        when(accessService.requireTeacherOwner(TEACHER, 10L)).thenReturn(source);
        when(targetRepository.existsBySurveyId(10L)).thenReturn(true);
        when(questionRepository.countBySurveyId(10L)).thenReturn(1L);

        AtomicLong ids = new AtomicLong(200L);
        AtomicLong qIds = new AtomicLong(300L);
        java.util.concurrent.atomic.AtomicReference<Survey> savedCopy = new java.util.concurrent.atomic.AtomicReference<>();
        when(surveyRepository.save(any(Survey.class))).thenAnswer(invocation -> {
            Survey row = invocation.getArgument(0);
            if (row.getId() == null) {
                ReflectionTestUtils.setField(row, "id", ids.getAndIncrement());
            }
            if (row.getSourceSurveyId() != null) {
                savedCopy.set(row);
            }
            return row;
        });
        when(questionRepository.save(any(SurveyQuestion.class))).thenAnswer(invocation -> {
            SurveyQuestion row = invocation.getArgument(0);
            ReflectionTestUtils.setField(row, "id", qIds.getAndIncrement());
            return row;
        });
        SurveySection section = new SurveySection();
        ReflectionTestUtils.setField(section, "id", 5L);
        when(sectionRepository.findBySurveyIdOrderBySortOrderAscIdAsc(10L)).thenReturn(List.of(section));
        SurveyQuestion sourceQuestion = question(100L, "核查题");
        when(questionRepository.findBySectionIdOrderBySortOrderAscIdAsc(5L)).thenReturn(List.of(sourceQuestion));
        when(jsonSupport.optionKeys("[\"C\"]")).thenReturn(List.of("C"));
        when(accessService.requireTeacherOwner(TEACHER, 200L)).thenAnswer(invocation -> savedCopy.get());

        SurveyDetailView copy = surveyService.copy(TEACHER, 10L);
        assertThat(copy.screeningQuestionId()).isEqualTo(300L);
        assertThat(copy.screeningValidOptionKeys()).containsExactly("C");
    }

    private UpdateSurveyRequest requestWithConfig(Long questionId, List<String> validKeys) {
        return new UpdateSurveyRequest("问卷", "", null, null, List.of(),
                List.of(new TargetInput("CLASS", 11L)), questionId, validKeys);
    }

    private SurveyQuestion question(long id, String stem) {
        SurveyQuestion question = new SurveyQuestion();
        ReflectionTestUtils.setField(question, "id", id);
        question.setStem(stem);
        question.setType("SINGLE");
        question.setRequired(Boolean.FALSE);
        question.setScoringMode("NONE");
        return question;
    }

    private Survey survey(long id, SurveyStatus status) {
        Survey survey = new Survey();
        ReflectionTestUtils.setField(survey, "id", id);
        survey.setSchoolId(1L);
        survey.setCreatedBy(1L);
        survey.setTitle("问卷" + id);
        survey.setStatus(status);
        survey.setIdentityMode("BIND_LOGIN");
        survey.setIsTemplate(Boolean.FALSE);
        return survey;
    }
}
