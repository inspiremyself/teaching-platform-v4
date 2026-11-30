package com.opencode.teachingplatform.question.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.opencode.teachingplatform.assessment.service.QuestionContentSupport;
import com.opencode.teachingplatform.assessment.service.QuestionContentValidator;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.common.api.ListQuery;
import com.opencode.teachingplatform.common.api.PagedResult;
import com.opencode.teachingplatform.common.infra.audit.AuditAction;
import com.opencode.teachingplatform.common.infra.audit.AuditLogService;
import com.opencode.teachingplatform.common.infra.audit.AuditResourceType;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.common.util.ListQuerySupport;
import com.opencode.teachingplatform.common.util.ListSortRegistry;
import com.opencode.teachingplatform.question.dto.QuestionRequests.SaveQuestionRequest;
import com.opencode.teachingplatform.question.entity.QuestionBank;
import com.opencode.teachingplatform.question.repository.QuestionBankRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

@Service
public class QuestionService {

    /** 手工创建题目的来源标记，复制链路会写入 HOMEWORK_INLINE / LAB_STEP。 */
    private static final String SOURCE_TYPE_MANUAL = "MANUAL";
    private static final String SOURCE_TYPE_UNKNOWN = "UNKNOWN";
    private static final Set<String> OBJECTIVE_TYPES = Set.of("SINGLE", "MULTI", "JUDGE");
    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();
    private static final ListSortRegistry.SortSpec<Map<String, Object>> LIST_SORT_SPEC = ListSortRegistry.spec(
            "code",
            "asc",
            Map.of(
                    "code", Comparator.comparing(
                            view -> nullableTextOf(view, "code"), Comparator.nullsLast(String::compareTo)),
                    "title", Comparator.comparing(
                            view -> nullableTextOf(view, "title", "stem"), Comparator.nullsLast(String::compareTo)),
                    "difficulty", Comparator.comparing(
                            view -> nullableTextOf(view, "difficulty"), Comparator.nullsLast(String::compareTo))
            ));

    private final QuestionBankRepository questionBankRepository;
    private final AuditLogService auditLogService;
    private final QuestionContentValidator questionContentValidator;
    private final QuestionBankViewMapper questionBankViewMapper;

    public QuestionService(QuestionBankRepository questionBankRepository,
                           AuditLogService auditLogService,
                           QuestionContentValidator questionContentValidator,
                           QuestionBankViewMapper questionBankViewMapper) {
        this.questionBankRepository = questionBankRepository;
        this.auditLogService = auditLogService;
        this.questionContentValidator = questionContentValidator;
        this.questionBankViewMapper = questionBankViewMapper;
    }

    @Transactional(readOnly = true)
    public PagedResult<Map<String, Object>> list(CurrentUser currentUser, ListQuery query,
                                                  String keyword, String type, String difficulty,
                                                  String source, String quickView) {
        List<Map<String, Object>> views = questionBankRepository
                .findBySchoolIdAndCreatedByOrderByIdDesc(currentUser.schoolId(), currentUser.id()).stream()
                .map(questionBankViewMapper::toView)
                .toList();
        return ListQuerySupport.apply(query, views, LIST_SORT_SPEC,
                view -> matchesFilters(view, keyword, type, difficulty, source, quickView));
    }

    private boolean matchesFilters(Map<String, Object> view, String keyword, String type,
                                   String difficulty, String source, String quickView) {
        if (!isBlank(type) && !type.equals(textOf(view, "type"))) {
            return false;
        }
        if (!isBlank(difficulty) && !difficulty.equals(textOf(view, "difficulty"))) {
            return false;
        }
        if (!isBlank(source) && !matchesSource(view, source)) {
            return false;
        }
        if (!matchesQuickView(view, quickView)) {
            return false;
        }
        if (isBlank(keyword)) {
            return true;
        }
        return ListQuerySupport.matches(textOf(view, "code"), keyword)
                || ListQuerySupport.matches(textOf(view, "title", "stem"), keyword)
                || ListQuerySupport.matches(textOf(view, "analysisText"), keyword);
    }

    private boolean matchesSource(Map<String, Object> view, String source) {
        String actual = textOf(view, "sourceType");
        if (SOURCE_TYPE_UNKNOWN.equalsIgnoreCase(source)) {
            return actual.isBlank();
        }
        return source.equals(actual);
    }

    private boolean matchesQuickView(Map<String, Object> view, String quickView) {
        if (isBlank(quickView) || "ALL".equalsIgnoreCase(quickView)) {
            return true;
        }
        return switch (quickView.toUpperCase(Locale.ROOT)) {
            case "INCOMPLETE" -> isIncomplete(view);
            case "HARD" -> "HARD".equals(textOf(view, "difficulty"));
            case "OBJECTIVE" -> OBJECTIVE_TYPES.contains(textOf(view, "type"));
            default -> false;
        };
    }

    /** 与前端 getHealthStatus 同口径：解析文本或答案结构缺失即为 progress < 100。 */
    private boolean isIncomplete(Map<String, Object> view) {
        Object progress = view.get("progress");
        if (progress instanceof Number number) {
            return number.doubleValue() < 100;
        }
        if (progress instanceof String raw && !raw.isBlank()) {
            try {
                return Double.parseDouble(raw) < 100;
            } catch (NumberFormatException ignored) {
                // 脏数据回退到按题目字段计算
            }
        }
        return !hasCompleteStructure(view);
    }

    private boolean hasCompleteStructure(Map<String, Object> view) {
        if (textOf(view, "analysisText").isBlank()) {
            return false;
        }
        String type = textOf(view, "type");
        if (OBJECTIVE_TYPES.contains(type)
                && QuestionContentSupport.normalizeOptions(textOf(view, "optionsJson")).isEmpty()) {
            return false;
        }
        List<Object> answers = parseArray(textOf(view, "answerJson"));
        if ("FILL".equals(type)) {
            if (answers.isEmpty()) {
                return false;
            }
            for (Object blank : answers) {
                if (!(blank instanceof Map<?, ?> blankMap)) {
                    return false;
                }
                Object values = blankMap.get("answers");
                List<Object> blankAnswers = values instanceof List<?> list ? new ArrayList<>(list) : List.of();
                if (blankAnswers.stream().noneMatch(answer -> !textValue(answer).isBlank())) {
                    return false;
                }
            }
        }
        if ("SHORT".equals(type) && answers.stream().noneMatch(answer -> !textValue(answer).isBlank())) {
            return false;
        }
        return true;
    }

    private List<Object> parseArray(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            Object parsed = OBJECT_MAPPER.readValue(json, new TypeReference<Object>() { });
            return parsed instanceof List<?> list ? new ArrayList<>(list) : List.of();
        } catch (Exception ex) {
            return List.of();
        }
    }

    private static String textOf(Map<String, Object> view, String... keys) {
        String value = nullableTextOf(view, keys);
        return value == null ? "" : value;
    }

    private static String nullableTextOf(Map<String, Object> view, String... keys) {
        for (String key : keys) {
            Object value = view.get(key);
            if (value != null) {
                return String.valueOf(value);
            }
        }
        return null;
    }

    private static String textValue(Object value) {
        return value == null ? "" : String.valueOf(value).trim();
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    @Transactional
    public Map<String, Object> create(CurrentUser currentUser, SaveQuestionRequest request) {
        String normalized = normalizeCode(request.code());
        QuestionCodeRules.validateUserSubmitted(normalized, false);
        if (questionBankRepository.existsBySchoolIdAndCreatedByAndCode(
                currentUser.schoolId(), currentUser.id(), normalized)) {
            throw new BusinessException(40900, "编码已在你的题库中存在");
        }
        QuestionBank question = new QuestionBank();
        apply(question, request);
        applySubjectId(question, request);
        question.setCreatedBy(currentUser.id());
        if (currentUser.schoolId() == null) {
            throw new BusinessException(40000, "账号未绑定学校，无法创建教学数据");
        }
        question.setSchoolId(currentUser.schoolId());
        // 手工新增固定为 MANUAL，且不携带评分参数与来源键
        question.setSourceType(SOURCE_TYPE_MANUAL);
        question.setSourceRef(null);
        question.setScoringConfigJson(null);
        try {
            QuestionBank saved = questionBankRepository.save(question);
            auditLogService.log(currentUser, AuditAction.QUESTION_CREATE, AuditResourceType.QUESTION, saved.getId(), Map.of("code", saved.getCode()));
            return questionBankViewMapper.toView(saved);
        } catch (DataIntegrityViolationException ex) {
            throw translateIntegrityViolation(ex);
        }
    }

    @Transactional
    public Map<String, Object> update(CurrentUser currentUser, Long id, SaveQuestionRequest request) {
        QuestionBank question = questionBankRepository.findByIdAndSchoolId(id, currentUser.schoolId())
                .orElseThrow(() -> new BusinessException(40400, "题库题目不存在"));
        if (!Objects.equals(question.getCreatedBy(), currentUser.id())) {
            throw new BusinessException(40300, "无权限访问该题目");
        }
        String rawTrimmed = request.code() == null ? null : request.code().trim();
        boolean unchanged = Objects.equals(rawTrimmed, question.getCode());
        String normalized = normalizeCode(request.code());
        QuestionCodeRules.validateUserSubmitted(normalized, unchanged);
        if (questionBankRepository.existsBySchoolIdAndCreatedByAndCodeAndIdNot(
                currentUser.schoolId(), currentUser.id(), normalized, id)) {
            throw new BusinessException(40900, "编码已在你的题库中存在");
        }
        // 更新只改题面内容：来源字段与 scoring_config_json 由复制链路写入，编辑不得覆盖
        apply(question, request);
        applySubjectId(question, request);
        try {
            QuestionBank saved = questionBankRepository.save(question);
            auditLogService.log(currentUser, AuditAction.QUESTION_UPDATE, AuditResourceType.QUESTION, saved.getId(), Map.of("code", saved.getCode()));
            return questionBankViewMapper.toView(saved);
        } catch (DataIntegrityViolationException ex) {
            throw translateIntegrityViolation(ex);
        }
    }

    @Transactional
    public void delete(CurrentUser currentUser, Long id) {
        QuestionBank question = questionBankRepository.findByIdAndSchoolId(id, currentUser.schoolId())
                .orElseThrow(() -> new BusinessException(40400, "题库题目不存在"));
        if (!Objects.equals(question.getCreatedBy(), currentUser.id())) {
            throw new BusinessException(40300, "无权限访问该题目");
        }
        auditLogService.log(currentUser, AuditAction.QUESTION_DELETE, AuditResourceType.QUESTION, question.getId(), Map.of("code", question.getCode()));
        questionBankRepository.delete(question);
    }

    private void apply(QuestionBank question, SaveQuestionRequest request) {
        questionContentValidator.validate(
                request.type(),
                request.stem(),
                request.optionsJson(),
                request.answerJson(),
                null
        );
        question.setCode(normalizeCode(request.code()));
        question.setType(request.type().trim());
        question.setStem(request.stem().trim());
        question.setDifficulty(request.difficulty().trim());
        question.setOptionsJson(normalizeNullable(request.optionsJson()));
        question.setAnswerJson(request.answerJson().trim());
        question.setAnalysisText(request.analysisText() == null ? "" : request.analysisText().trim());
    }

    /** 学科归属只在显式传入时写入：编辑历史题目省略 subjectId 表示保持原值。 */
    private void applySubjectId(QuestionBank question, SaveQuestionRequest request) {
        if (request.subjectId() != null) {
            question.setSubjectId(request.subjectId());
        }
    }

    private String normalizeCode(String code) {
        return code == null ? null : code.trim().toUpperCase(Locale.ROOT);
    }

    private String normalizeNullable(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private RuntimeException translateIntegrityViolation(DataIntegrityViolationException ex) {
        String message = ex.getMostSpecificCause() == null ? ex.getMessage() : ex.getMostSpecificCause().getMessage();
        if (message != null && message.contains("question_bank") && message.contains("code")) {
            return new BusinessException(40900, "编码已在你的题库中存在");
        }
        return ex;
    }
}
