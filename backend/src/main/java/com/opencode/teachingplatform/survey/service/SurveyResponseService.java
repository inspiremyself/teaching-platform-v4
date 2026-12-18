package com.opencode.teachingplatform.survey.service;

import com.opencode.teachingplatform.auth.entity.SysUser;
import com.opencode.teachingplatform.auth.repository.SysUserRepository;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.survey.dto.SurveyQuestionOption;
import com.opencode.teachingplatform.survey.dto.SurveyResponseAnswerView;
import com.opencode.teachingplatform.survey.dto.SurveyResponseItem;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.AnswerInput;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.SubmitSurveyRequest;
import com.opencode.teachingplatform.survey.entity.Survey;
import com.opencode.teachingplatform.survey.entity.SurveyAnswer;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import com.opencode.teachingplatform.survey.entity.SurveyResponse;
import com.opencode.teachingplatform.survey.enums.ResponseStatus;
import com.opencode.teachingplatform.survey.enums.SurveyStatus;
import com.opencode.teachingplatform.survey.enums.SurveyTypeCodes;
import com.opencode.teachingplatform.survey.repository.SurveyAnswerRepository;
import com.opencode.teachingplatform.survey.repository.SurveyQuestionRepository;
import com.opencode.teachingplatform.survey.repository.SurveyRepository;
import com.opencode.teachingplatform.survey.repository.SurveyResponseRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** 一次提交落答卷与答案；必答、多选上限与排他项前置校验。 */
@Service
public class SurveyResponseService {

    private final SurveyRepository surveyRepository;
    private final SurveyQuestionRepository questionRepository;
    private final SurveyResponseRepository responseRepository;
    private final SurveyAnswerRepository answerRepository;
    private final SurveyTargetService targetService;
    private final SurveyAccessService accessService;
    private final SurveyJsonSupport jsonSupport;
    private final SysUserRepository sysUserRepository;

    public SurveyResponseService(SurveyRepository surveyRepository,
                                 SurveyQuestionRepository questionRepository,
                                 SurveyResponseRepository responseRepository,
                                 SurveyAnswerRepository answerRepository,
                                 SurveyTargetService targetService,
                                 SurveyAccessService accessService,
                                 SurveyJsonSupport jsonSupport,
                                 SysUserRepository sysUserRepository) {
        this.surveyRepository = surveyRepository;
        this.questionRepository = questionRepository;
        this.responseRepository = responseRepository;
        this.answerRepository = answerRepository;
        this.targetService = targetService;
        this.accessService = accessService;
        this.jsonSupport = jsonSupport;
        this.sysUserRepository = sysUserRepository;
    }

    /** 按 studentUserId 一次批量解析显示名；缺用户时留空由 responseItems 回落到学号。 */
    private Map<Long, String> mapStudentNames(List<SurveyResponse> responses) {
        List<Long> userIds = responses.stream()
                .map(SurveyResponse::getStudentUserId)
                .filter(id -> id != null)
                .distinct()
                .toList();
        if (userIds.isEmpty()) {
            return Map.of();
        }
        Map<Long, String> names = new HashMap<>();
        for (SysUser user : sysUserRepository.findAllById(userIds)) {
            String name = user.getDisplayName() != null && !user.getDisplayName().isBlank()
                    ? user.getDisplayName() : user.getUsername();
            if (name != null && !name.isBlank()) {
                names.put(user.getId(), name);
            }
        }
        return names;
    }

    @Transactional
    public SurveyResponseItem submit(CurrentUser currentUser, Long surveyId, SubmitSurveyRequest request) {
        if (currentUser.role() == null || !"STUDENT".equals(currentUser.role().name())) {
            throw new BusinessException(40300, "无权限提交问卷");
        }
        if (!targetService.visibleSurveyIds(currentUser.schoolId(), currentUser.id()).contains(surveyId)) {
            throw new BusinessException(40300, "无权访问该问卷");
        }
        Survey survey = surveyRepository.findByIdAndSchoolId(surveyId, currentUser.schoolId())
                .orElseThrow(() -> new BusinessException(40300, "无权访问该问卷"));
        if (survey.getStatus() != SurveyStatus.PUBLISHED) {
            throw new BusinessException(40000, "问卷未发布或已结束");
        }
        OffsetDateTime now = OffsetDateTime.now();
        if (survey.getStartAt() != null && now.isBefore(survey.getStartAt())
                || survey.getEndAt() != null && now.isAfter(survey.getEndAt())) {
            throw new BusinessException(40000, "当前不在问卷有效期内");
        }
        if (currentUser.id() == null) {
            throw new BusinessException(40000, "无法绑定当前登录学号");
        }
        if (responseRepository.findBySurveyIdAndStudentUserId(surveyId, currentUser.id()).isPresent()) {
            throw new BusinessException(40000, "该问卷已提交");
        }
        List<SurveyQuestion> questions = questionRepository.findBySurveyIdOrderBySortOrderAscIdAsc(surveyId);
        Map<Long, AnswerInput> submitted = indexAnswers(request == null ? null : request.answers());
        validateAnswers(questions, submitted);

        SurveyResponse response = new SurveyResponse();
        response.setSurveyId(surveyId);
        response.setStudentUserId(currentUser.id());
        response.setStudentNo(currentUser.username());
        response.setStatus(ResponseStatus.SUBMITTED);
        response.setSubmittedAt(now);
        SurveyResponse saved;
        try {
            saved = responseRepository.save(response);
            for (SurveyQuestion question : questions) {
                AnswerInput answer = submitted.get(question.getId());
                if (answer == null) {
                    continue;
                }
                SurveyAnswer row = new SurveyAnswer();
                row.setResponseId(saved == null ? null : saved.getId());
                row.setQuestionId(question.getId());
                row.setOptionKeysJson(jsonSupport.write(normalizeKeys(answer.optionKeys())));
                row.setTextValue(answer.textValue());
                answerRepository.save(row);
            }
            List<SurveyAnswer> persisted = answerRepository.findByResponseId(saved.getId());
            return SurveyStatsService.responseItems(
                    List.of(new SurveyStatsService.AnsweredResponse(saved, persisted)),
                    mapStudentNames(List.of(saved))).getFirst();
        } catch (DataIntegrityViolationException exception) {
            throw new BusinessException(40000, "该问卷已提交");
        }
    }

    /** 教师答卷明细：先校验所有权，再按答卷逐条取答案。 */
    public List<SurveyResponseItem> listResponses(CurrentUser currentUser, Long surveyId) {
        accessService.requireTeacherOwner(currentUser, surveyId);
        List<SurveyStatsService.AnsweredResponse> answered = loadAnswered(surveyId);
        return SurveyStatsService.responseItems(
                answered,
                mapStudentNames(answered.stream().map(SurveyStatsService.AnsweredResponse::response).toList()));
    }

    /** 学生回看本人答卷：只装载指定答卷的逐题答案。 */
    public List<SurveyResponseAnswerView> loadByResponseId(Long responseId) {
        List<SurveyResponseAnswerView> result = new ArrayList<>();
        for (SurveyAnswer answer : answerRepository.findByResponseId(responseId)) {
            result.add(new SurveyResponseAnswerView(
                    answer.getQuestionId(),
                    jsonSupport.optionKeys(answer.getOptionKeysJson()),
                    answer.getTextValue()));
        }
        return result;
    }

    /** 统计与导出共用的答卷装载入口。 */
    public List<SurveyStatsService.AnsweredResponse> loadAnswered(Long surveyId) {
        List<SurveyStatsService.AnsweredResponse> result = new ArrayList<>();
        for (SurveyResponse response : responseRepository.findBySurveyId(surveyId)) {
            result.add(new SurveyStatsService.AnsweredResponse(
                    response, answerRepository.findByResponseId(response.getId())));
        }
        return result;
    }

    private Map<Long, AnswerInput> indexAnswers(List<AnswerInput> answers) {
        Map<Long, AnswerInput> indexed = new LinkedHashMap<>();
        if (answers == null) {
            return indexed;
        }
        for (AnswerInput answer : answers) {
            if (answer == null || answer.questionId() == null) {
                throw new BusinessException(40000, "答案题目 ID 不能为空");
            }
            if (indexed.putIfAbsent(answer.questionId(), answer) != null) {
                throw new BusinessException(40000, "同一题目不能重复作答");
            }
        }
        return indexed;
    }

    private void validateAnswers(List<SurveyQuestion> questions, Map<Long, AnswerInput> submitted) {
        if (questions == null || questions.isEmpty()) {
            throw new BusinessException(40000, "问卷没有可作答的题目");
        }
        Map<Long, SurveyQuestion> byId = new HashMap<>();
        for (SurveyQuestion question : questions) {
            byId.put(question.getId(), question);
        }
        for (Long questionId : submitted.keySet()) {
            if (!byId.containsKey(questionId)) {
                throw new BusinessException(40000, "答案引用的题目不属于该问卷");
            }
        }
        for (SurveyQuestion question : questions) {
            AnswerInput answer = submitted.get(question.getId());
            List<String> keys = answer == null ? List.of() : normalizeKeys(answer.optionKeys());
            String text = answer == null ? null : answer.textValue();
            boolean hasAnswer = !keys.isEmpty() || (text != null && !text.isBlank());
            if (Boolean.TRUE.equals(question.getRequired()) && !hasAnswer) {
                throw new BusinessException(40000, "存在未作答的必答题");
            }
            Set<String> allowedKeys = new HashSet<>();
            for (SurveyQuestionOption option : jsonSupport.options(question.getOptionsJson())) {
                allowedKeys.add(option.key());
            }
            if (!allowedKeys.isEmpty() && !allowedKeys.containsAll(keys)) {
                throw new BusinessException(40000, "答案选项不属于该题目");
            }
            String type = SurveyTypeCodes.requireKnown(question.getType(), "题型");
            if (SurveyTypeCodes.SINGLE.equals(type) && keys.size() > 1) {
                throw new BusinessException(40000, "单选题只能选择一个选项");
            }
            if (SurveyTypeCodes.MULTI.equals(type)) {
                Integer maxSelect = question.getMaxSelect();
                if (maxSelect != null && keys.size() > maxSelect) {
                    throw new BusinessException(40000, "多选题超过可选上限");
                }
                if (question.getExclusiveOptionKey() != null
                        && keys.contains(question.getExclusiveOptionKey()) && keys.size() > 1) {
                    throw new BusinessException(40000, "排他选项不能与其他选项同时选择");
                }
            }
        }
    }

    private List<String> normalizeKeys(List<String> keys) {
        return keys == null ? List.of() : keys.stream().filter(key -> key != null && !key.isBlank()).toList();
    }
}
