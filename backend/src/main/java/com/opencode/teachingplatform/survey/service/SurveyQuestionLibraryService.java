package com.opencode.teachingplatform.survey.service;

import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.common.api.ListQuery;
import com.opencode.teachingplatform.common.api.PagedResult;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.survey.dto.LibraryQuestionItem;
import com.opencode.teachingplatform.survey.dto.SurveyQuestionOption;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.CreateLibraryQuestionRequest;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.OptionInput;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.QuestionInput;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.UpdateLibraryQuestionRequest;
import com.opencode.teachingplatform.survey.entity.SurveyQuestionLibrary;
import com.opencode.teachingplatform.survey.enums.SurveyTypeCodes;
import com.opencode.teachingplatform.survey.repository.SurveyQuestionLibraryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * 题目库维护与快照。
 *
 * <p>选入问卷时只复制 7 个配置字段并写 source_question_id；运行期问卷题与统计不读库题，
 * 因此库题编辑/删除不会影响任何已有问卷与历史答卷。</p>
 */
@Service
public class SurveyQuestionLibraryService {

    private final SurveyQuestionLibraryRepository repository;
    private final SurveyAccessService accessService;
    private final SurveyJsonSupport jsonSupport;

    public SurveyQuestionLibraryService(SurveyQuestionLibraryRepository repository,
                                        SurveyAccessService accessService,
                                        SurveyJsonSupport jsonSupport) {
        this.repository = repository;
        this.accessService = accessService;
        this.jsonSupport = jsonSupport;
    }

    public PagedResult<LibraryQuestionItem> list(CurrentUser currentUser, ListQuery query,
                                                 String keyword, String type) {
        accessService.requireTeacher(currentUser);
        String normalizedKeyword = keyword == null ? "" : keyword.trim().toLowerCase(Locale.ROOT);
        List<LibraryQuestionItem> result = new ArrayList<>();
        for (SurveyQuestionLibrary question : repository.findBySchoolIdAndOwnerIdOrderByIdDesc(
                currentUser.schoolId(), currentUser.id())) {
            if (type != null && !type.isBlank() && !type.equals(question.getType())) {
                continue;
            }
            boolean stemMatches = question.getStem() != null
                    && question.getStem().toLowerCase(Locale.ROOT).contains(normalizedKeyword);
            boolean typeMatches = question.getType() != null
                    && question.getType().toLowerCase(Locale.ROOT).contains(normalizedKeyword);
            if (!normalizedKeyword.isEmpty() && !stemMatches && !typeMatches) {
                continue;
            }
            result.add(toItem(question));
        }
        int from = Math.min((query.page() - 1) * query.pageSize(), result.size());
        int to = Math.min(from + query.pageSize(), result.size());
        return new PagedResult<>(result.subList(from, to), query.page(), query.pageSize(), result.size());
    }

    @Transactional
    public LibraryQuestionItem create(CurrentUser currentUser, CreateLibraryQuestionRequest request) {
        accessService.requireTeacher(currentUser);
        validateConfig(request.type(), request.options(), request.maxSelect(),
                request.exclusiveOptionKey(), request.scoringMode());
        SurveyQuestionLibrary question = new SurveyQuestionLibrary();
        applyConfig(question, request.type(), request.stem(), request.options(), request.maxSelect(),
                request.exclusiveOptionKey(), request.scoringMode(), request.optionScores(),
                request.dimensionHint());
        question.setSchoolId(currentUser.schoolId());
        question.setOwnerScope(SurveyTypeCodes.TEACHER);
        question.setOwnerId(currentUser.id());
        question.setCreatedBy(currentUser.id());
        return toItem(repository.save(question));
    }

    @Transactional
    public LibraryQuestionItem update(CurrentUser currentUser, Long id, UpdateLibraryQuestionRequest request) {
        SurveyQuestionLibrary question = accessService.requireLibraryOwner(currentUser, id);
        validateConfig(request.type(), request.options(), request.maxSelect(),
                request.exclusiveOptionKey(), request.scoringMode());
        applyConfig(question, request.type(), request.stem(), request.options(), request.maxSelect(),
                request.exclusiveOptionKey(), request.scoringMode(), request.optionScores(),
                request.dimensionHint());
        return toItem(repository.save(question));
    }

    @Transactional
    public void delete(CurrentUser currentUser, Long id) {
        SurveyQuestionLibrary question = accessService.requireLibraryOwner(currentUser, id);
        // 不检查引用：问卷题已是独立快照，删库题不影响历史数据。
        repository.delete(question);
    }

    /** 复制题库配置为一份待写入的问卷题值，sourceQuestionId 指向库题。 */
    public QuestionInput snapshot(Long libraryQuestionId, Long schoolId, Long ownerId) {
        SurveyQuestionLibrary question = repository.findByIdAndSchoolId(libraryQuestionId, schoolId)
                .orElseThrow(() -> new BusinessException(40400, "题目库题目不存在"));
        if (!java.util.Objects.equals(question.getOwnerId(), ownerId)) {
            throw new BusinessException(40300, "无权限访问该题目库题目");
        }
        List<OptionInput> options = new ArrayList<>();
        for (SurveyQuestionOption option : jsonSupport.options(question.getOptionsJson())) {
            options.add(new OptionInput(option.key(), option.label()));
        }
        Map<String, Integer> scores = jsonSupport.optionScores(question.getOptionScoresJson());
        return new QuestionInput(
                question.getId(),
                question.getType(),
                question.getStem(),
                options,
                question.getMaxSelect(),
                question.getExclusiveOptionKey(),
                Boolean.TRUE,
                question.getScoringMode(),
                scores,
                question.getDimensionHint());
    }

    private void applyConfig(SurveyQuestionLibrary question, String type, String stem,
                             List<OptionInput> options, Integer maxSelect, String exclusiveOptionKey,
                             String scoringMode, Map<String, Integer> optionScores, String dimensionHint) {
        question.setType(type);
        question.setStem(stem);
        question.setOptionsJson(jsonSupport.serializeOptions(options));
        question.setMaxSelect(maxSelect);
        question.setExclusiveOptionKey(exclusiveOptionKey);
        question.setScoringMode(scoringMode);
        question.setOptionScoresJson(optionScores == null ? null : jsonSupport.write(optionScores));
        question.setDimensionHint(dimensionHint);
    }

    private void validateConfig(String type, List<OptionInput> options, Integer maxSelect,
                                String exclusiveOptionKey, String scoringMode) {
        String normalizedType = SurveyTypeCodes.requireKnown(type, "题型");
        if (!SurveyTypeCodes.SINGLE.equals(normalizedType)
                && !SurveyTypeCodes.MULTI.equals(normalizedType)
                && !SurveyTypeCodes.TEXT.equals(normalizedType)) {
            throw new BusinessException(40000, "题型取值不支持：" + normalizedType);
        }
        String normalizedScoring = SurveyTypeCodes.requireKnown(scoringMode, "计分方式");
        if (!SurveyTypeCodes.NONE.equals(normalizedScoring)
                && !SurveyTypeCodes.LIKERT.equals(normalizedScoring)
                && !SurveyTypeCodes.CUSTOM.equals(normalizedScoring)) {
            throw new BusinessException(40000, "计分方式取值不支持：" + normalizedScoring);
        }
        if (options == null || options.isEmpty()) {
            return;
        }
        Set<String> keys = new HashSet<>();
        for (OptionInput option : options) {
            if (option == null || option.key() == null || option.key().isBlank()) {
                throw new BusinessException(40000, "选项 key 不能为空");
            }
            if (!keys.add(option.key())) {
                throw new BusinessException(40000, "选项 key 不能重复");
            }
        }
        if (SurveyTypeCodes.MULTI.equals(normalizedType)) {
            if (maxSelect == null || maxSelect < 1 || maxSelect > keys.size()) {
                throw new BusinessException(40000, "多选上限必须在 1 到选项数之间");
            }
            if (exclusiveOptionKey != null && !exclusiveOptionKey.isBlank()
                    && !keys.contains(exclusiveOptionKey)) {
                throw new BusinessException(40000, "排他选项必须是已有选项");
            }
        }
    }

    private LibraryQuestionItem toItem(SurveyQuestionLibrary question) {
        return new LibraryQuestionItem(
                question.getId(),
                question.getType(),
                question.getStem(),
                jsonSupport.options(question.getOptionsJson()),
                question.getMaxSelect(),
                question.getExclusiveOptionKey(),
                question.getScoringMode(),
                jsonSupport.optionScores(question.getOptionScoresJson()),
                question.getDimensionHint());
    }
}
