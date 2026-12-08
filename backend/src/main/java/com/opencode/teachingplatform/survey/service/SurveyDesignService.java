package com.opencode.teachingplatform.survey.service;

import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.DimensionInput;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.OptionInput;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.QuestionInput;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.SectionInput;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.UpdateSurveyRequest;
import com.opencode.teachingplatform.survey.entity.Survey;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import com.opencode.teachingplatform.survey.entity.SurveySection;
import com.opencode.teachingplatform.survey.enums.SurveyTypeCodes;
import com.opencode.teachingplatform.survey.repository.SurveyQuestionRepository;
import com.opencode.teachingplatform.survey.repository.SurveySectionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * 问卷设计原子写入：全量校验通过后才在同一事务内整组替换主表配置、章节、题目与目标。
 *
 * <p>一旦有答卷，设计与目标均只读；题库来源题在写入前复制为独立快照。</p>
 */
@Service
public class SurveyDesignService {

    private final SurveySectionRepository sectionRepository;
    private final SurveyQuestionRepository questionRepository;
    private final SurveyAccessService accessService;
    private final SurveyTargetService targetService;
    private final SurveyQuestionLibraryService libraryService;
    private final SurveyJsonSupport jsonSupport;

    public SurveyDesignService(SurveySectionRepository sectionRepository,
                               SurveyQuestionRepository questionRepository,
                               SurveyAccessService accessService,
                               SurveyTargetService targetService,
                               SurveyQuestionLibraryService libraryService,
                               SurveyJsonSupport jsonSupport) {
        this.sectionRepository = sectionRepository;
        this.questionRepository = questionRepository;
        this.accessService = accessService;
        this.targetService = targetService;
        this.libraryService = libraryService;
        this.jsonSupport = jsonSupport;
    }

    @Transactional
    public void saveDesign(CurrentUser currentUser, Long surveyId, UpdateSurveyRequest request) {
        Survey survey = accessService.requireTeacherOwner(currentUser, surveyId);
        targetService.assertTargetsEditable(surveyId);

        Set<String> dimensionCodes = validateDimensions(request.dimensions());
        validateRules(request.rules());
        List<ValidatedSection> validatedSections = validateSections(
                currentUser, survey, request.sections(), dimensionCodes);
        // 目标必须在任何删除动作之前完成全量校验。
        targetService.parseAndValidate(currentUser, request.targets());

        survey.setTitle(request.title());
        survey.setDescription(request.description());
        survey.setStartAt(request.startAt());
        survey.setEndAt(request.endAt());
        survey.setDimensionsJson(jsonSupport.write(request.dimensions()));
        survey.setValidationRulesJson(jsonSupport.write(request.rules()));

        questionRepository.deleteBySurveyId(surveyId);
        sectionRepository.deleteBySurveyId(surveyId);
        targetService.replaceTargets(currentUser, surveyId, request.targets());

        for (ValidatedSection validated : validatedSections) {
            SurveySection section = new SurveySection();
            section.setSurveyId(surveyId);
            section.setTitle(validated.title());
            section.setDescription(validated.description());
            section.setSortOrder(validated.sortOrder());
            section.setRenderMode(validated.renderMode());
            SurveySection savedSection = sectionRepository.save(section);
            Long sectionId = savedSection == null ? null : savedSection.getId();
            for (int questionIndex = 0; questionIndex < validated.questions().size(); questionIndex++) {
                SurveyQuestion row = buildQuestion(validated.questions().get(questionIndex), surveyId,
                        sectionId, validated.renderMode(), questionIndex + 1);
                questionRepository.save(row);
            }
        }
    }

    /** D26：供删题、改目标等入口复用，有答卷时统一返回 40000。 */
    public void assertDesignEditable(Long surveyId) {
        targetService.assertTargetsEditable(surveyId);
    }

    private Set<String> validateDimensions(List<DimensionInput> dimensions) {
        Set<String> codes = new HashSet<>();
        if (dimensions == null) {
            return codes;
        }
        for (DimensionInput dimension : dimensions) {
            if (dimension == null || dimension.code() == null || dimension.code().isBlank()) {
                throw new BusinessException(40000, "维度代码不能为空");
            }
            if (!codes.add(dimension.code())) {
                throw new BusinessException(40000, "维度代码不能重复");
            }
        }
        return codes;
    }

    private void validateRules(List<com.opencode.teachingplatform.survey.dto.SurveyRequests.ValidationRuleInput> rules) {
        if (rules == null) {
            return;
        }
        for (com.opencode.teachingplatform.survey.dto.SurveyRequests.ValidationRuleInput rule : rules) {
            if (rule == null) {
                continue;
            }
            String type = SurveyTypeCodes.requireKnown(rule.ruleType(), "规则类型");
            if (!SurveyTypeCodes.REQUIRED_OPTION.equals(type)
                    && !SurveyTypeCodes.STRAIGHT_LINE.equals(type)
                    && !SurveyTypeCodes.CONSISTENCY.equals(type)) {
                throw new BusinessException(40000, "规则类型取值不支持：" + type);
            }
            if (rule.consecutiveCount() != null && rule.consecutiveCount() < 2) {
                throw new BusinessException(40000, "连续题数必须至少为 2");
            }
        }
    }

    private List<ValidatedSection> validateSections(CurrentUser currentUser, Survey survey,
                                                    List<SectionInput> sections, Set<String> dimensionCodes) {
        List<ValidatedSection> result = new ArrayList<>();
        if (sections == null || sections.isEmpty()) {
            return result;
        }
        for (int sectionIndex = 0; sectionIndex < sections.size(); sectionIndex++) {
            SectionInput section = sections.get(sectionIndex);
            if (section == null) {
                throw new BusinessException(40000, "章节不能为空");
            }
            String renderMode = SurveyTypeCodes.requireKnown(section.renderMode(), "章节渲染模式");
            if (!SurveyTypeCodes.LIST.equals(renderMode) && !SurveyTypeCodes.MATRIX.equals(renderMode)) {
                throw new BusinessException(40000, "章节渲染模式取值不支持：" + renderMode);
            }
            List<QuestionInput> questions = new ArrayList<>();
            List<QuestionInput> inputs = section.questions() == null ? List.of() : section.questions();
            for (QuestionInput input : inputs) {
                if (input == null) {
                    throw new BusinessException(40000, "题目不能为空");
                }
                QuestionInput resolved = resolveQuestion(currentUser, survey, input);
                validateQuestion(resolved, dimensionCodes);
                questions.add(new QuestionInput(
                        resolved.sourceQuestionId(), resolved.type(), resolved.stem(), resolved.options(),
                        resolved.maxSelect(), resolved.exclusiveOptionKey(),
                        SurveyTypeCodes.MATRIX.equals(renderMode) ? Boolean.TRUE : resolved.required(),
                        resolved.scoringMode(), resolved.optionScores(), resolved.dimensionCode()));
            }
            result.add(new ValidatedSection(section.title(), section.description(),
                    sectionIndex + 1, renderMode, questions));
        }
        return result;
    }

    private QuestionInput resolveQuestion(CurrentUser currentUser, Survey survey, QuestionInput input) {
        if (input.sourceQuestionId() == null) {
            return input;
        }
        QuestionInput snapshot = libraryService.snapshot(
                input.sourceQuestionId(), survey.getSchoolId(), currentUser.id());
        String dimensionCode = input.dimensionCode() == null
                ? snapshot.dimensionCode() : input.dimensionCode();
        Boolean required = input.required() == null ? snapshot.required() : input.required();
        return new QuestionInput(
                snapshot.sourceQuestionId(), snapshot.type(), snapshot.stem(), snapshot.options(),
                snapshot.maxSelect(), snapshot.exclusiveOptionKey(), required, snapshot.scoringMode(),
                snapshot.optionScores(), dimensionCode);
    }

    private void validateQuestion(QuestionInput input, Set<String> dimensionCodes) {
        String type = SurveyTypeCodes.requireKnown(input.type(), "题型");
        if (!SurveyTypeCodes.SINGLE.equals(type)
                && !SurveyTypeCodes.MULTI.equals(type)
                && !SurveyTypeCodes.TEXT.equals(type)) {
            throw new BusinessException(40000, "题型取值不支持：" + type);
        }
        String scoringMode = SurveyTypeCodes.requireKnown(input.scoringMode(), "计分方式");
        if (!SurveyTypeCodes.NONE.equals(scoringMode)
                && !SurveyTypeCodes.LIKERT.equals(scoringMode)
                && !SurveyTypeCodes.CUSTOM.equals(scoringMode)) {
            throw new BusinessException(40000, "计分方式取值不支持：" + scoringMode);
        }
        if (input.dimensionCode() != null && !input.dimensionCode().isBlank()
                && !dimensionCodes.contains(input.dimensionCode())) {
            throw new BusinessException(40000, "题目维度代码不在问卷维度集合中");
        }
        Set<String> optionKeys = new HashSet<>();
        List<OptionInput> options = input.options() == null ? List.of() : input.options();
        for (OptionInput option : options) {
            if (option == null || option.key() == null || option.key().isBlank()) {
                throw new BusinessException(40000, "选项 key 不能为空");
            }
            if (!optionKeys.add(option.key())) {
                throw new BusinessException(40000, "选项 key 不能重复");
            }
        }
        if (SurveyTypeCodes.MULTI.equals(type)) {
            if (input.maxSelect() == null || input.maxSelect() < 1 || input.maxSelect() > optionKeys.size()) {
                throw new BusinessException(40000, "多选上限必须在 1 到选项数之间");
            }
            if (input.exclusiveOptionKey() != null && !input.exclusiveOptionKey().isBlank()
                    && !optionKeys.contains(input.exclusiveOptionKey())) {
                throw new BusinessException(40000, "排他选项必须是已有选项");
            }
        }
    }

    private SurveyQuestion buildQuestion(QuestionInput input, Long surveyId, Long sectionId,
                                         String renderMode, int sortOrder) {
        SurveyQuestion question = new SurveyQuestion();
        question.setSurveyId(surveyId);
        question.setSectionId(sectionId);
        question.setSourceQuestionId(input.sourceQuestionId());
        question.setType(input.type());
        question.setStem(input.stem());
        question.setSortOrder(sortOrder);
        question.setOptionsJson(jsonSupport.serializeOptions(input.options()));
        question.setMaxSelect(input.maxSelect());
        question.setExclusiveOptionKey(input.exclusiveOptionKey());
        question.setRequired(SurveyTypeCodes.MATRIX.equals(renderMode) || Boolean.TRUE.equals(input.required()));
        question.setScoringMode(input.scoringMode());
        question.setOptionScoresJson(input.optionScores() == null
                ? null : jsonSupport.write(input.optionScores()));
        question.setDimensionCode(input.dimensionCode());
        return question;
    }

    private record ValidatedSection(String title, String description, int sortOrder,
                                    String renderMode, List<QuestionInput> questions) {
    }
}
