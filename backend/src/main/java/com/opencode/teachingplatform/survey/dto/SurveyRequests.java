package com.opencode.teachingplatform.survey.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

/** 问卷域请求体聚合容器：所有入参只在这里定义，Controller 不做业务判断。 */
public final class SurveyRequests {

    private SurveyRequests() {
    }

    public record CreateSurveyRequest(
            @NotBlank(message = "问卷标题不能为空") String title,
            String description,
            String identityMode,
            OffsetDateTime startAt,
            OffsetDateTime endAt,
            @Valid List<DimensionInput> dimensions,
            @Valid List<ValidationRuleInput> rules,
            @Valid List<SectionInput> sections,
            @Valid List<TargetInput> targets
    ) {
    }

    public record UpdateSurveyRequest(
            @NotBlank(message = "问卷标题不能为空") String title,
            String description,
            OffsetDateTime startAt,
            OffsetDateTime endAt,
            @Valid List<DimensionInput> dimensions,
            @Valid List<ValidationRuleInput> rules,
            @Valid List<SectionInput> sections,
            @Valid List<TargetInput> targets
    ) {
    }

    public record SectionInput(
            @NotBlank(message = "章节标题不能为空") String title,
            String description,
            String renderMode,
            @Valid List<QuestionInput> questions
    ) {
    }

    public record QuestionInput(
            Long sourceQuestionId,
            String type,
            @NotBlank(message = "题干不能为空") String stem,
            @Valid List<OptionInput> options,
            Integer maxSelect,
            String exclusiveOptionKey,
            Boolean required,
            String scoringMode,
            Map<String, Integer> optionScores,
            String dimensionCode
    ) {
    }

    public record OptionInput(
            @NotBlank(message = "选项 key 不能为空") String key,
            String label
    ) {
    }

    public record TargetInput(
            String targetType,
            @NotNull(message = "目标 ID 不能为空") Long targetId
    ) {
    }

    public record DimensionInput(
            @NotBlank(message = "维度代码不能为空") String code,
            String name
    ) {
    }

    public record ValidationRuleInput(
            String ruleType,
            Long questionId,
            String optionKey,
            Integer consecutiveCount,
            Long compareQuestionId,
            String compareOptionKey
    ) {
    }

    public record SubmitSurveyRequest(
            @Valid List<AnswerInput> answers
    ) {
    }

    public record AnswerInput(
            @NotNull(message = "题目 ID 不能为空") Long questionId,
            List<String> optionKeys,
            String textValue
    ) {
    }

    /** 题目库的 8 个可配置字段；题库不含 required 与 dimensionCode，由问卷章节决定。 */
    public record CreateLibraryQuestionRequest(
            String type,
            @NotBlank(message = "题干不能为空") String stem,
            @Valid List<OptionInput> options,
            Integer maxSelect,
            String exclusiveOptionKey,
            String scoringMode,
            Map<String, Integer> optionScores,
            String dimensionHint
    ) {
    }

    /** 编辑题库复用同一组配置字段，不接受 school_id / owner_id 等归属字段。 */
    public record UpdateLibraryQuestionRequest(
            String type,
            @NotBlank(message = "题干不能为空") String stem,
            @Valid List<OptionInput> options,
            Integer maxSelect,
            String exclusiveOptionKey,
            String scoringMode,
            Map<String, Integer> optionScores,
            String dimensionHint
    ) {
    }
}
