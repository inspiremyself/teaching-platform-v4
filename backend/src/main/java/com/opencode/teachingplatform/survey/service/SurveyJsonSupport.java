package com.opencode.teachingplatform.survey.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.opencode.teachingplatform.survey.dto.SurveyDimension;
import com.opencode.teachingplatform.survey.dto.SurveyQuestionOption;
import com.opencode.teachingplatform.survey.dto.ValidationRuleView;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.OptionInput;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.ValidationRuleInput;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** 问卷配置 JSON 的读写收口：坏数据按空配置处理，不影响其余问卷。 */
@Component
public class SurveyJsonSupport {

    private final ObjectMapper objectMapper;

    public SurveyJsonSupport(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public String write(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("问卷配置序列化失败", exception);
        }
    }

    private <T> T read(String json, TypeReference<T> type, T fallback) {
        if (json == null || json.isBlank()) {
            return fallback;
        }
        try {
            return objectMapper.readValue(json, type);
        } catch (JsonProcessingException exception) {
            return fallback;
        }
    }

    public List<SurveyDimension> dimensions(String json) {
        List<SurveyDimension> parsed = read(json, new TypeReference<List<SurveyDimension>>() {}, List.of());
        return parsed == null ? List.of() : parsed;
    }

    public List<ValidationRuleView> ruleViews(String json) {
        List<ValidationRuleView> parsed = read(json, new TypeReference<List<ValidationRuleView>>() {}, List.of());
        return parsed == null ? List.of() : parsed;
    }

    public List<ValidationRuleInput> rules(String json) {
        List<ValidationRuleInput> parsed = read(json, new TypeReference<List<ValidationRuleInput>>() {}, List.of());
        return parsed == null ? List.of() : parsed;
    }

    public List<SurveyQuestionOption> options(String json) {
        List<SurveyQuestionOption> parsed = read(json, new TypeReference<List<SurveyQuestionOption>>() {}, List.of());
        return parsed == null ? List.of() : parsed;
    }

    public Map<String, Integer> optionScores(String json) {
        Map<String, Integer> parsed = read(json,
                new TypeReference<Map<String, Integer>>() {}, new LinkedHashMap<>());
        return parsed == null ? new LinkedHashMap<>() : parsed;
    }

    public List<String> optionKeys(String json) {
        List<String> parsed = read(json, new TypeReference<List<String>>() {}, List.of());
        return parsed == null ? List.of() : parsed;
    }

    /** 选项 key → label 的稳定映射，供统计与只读视图复用。 */
    public Map<String, String> optionLabels(List<SurveyQuestionOption> options) {
        Map<String, String> labels = new LinkedHashMap<>();
        if (options == null) {
            return labels;
        }
        for (SurveyQuestionOption option : options) {
            if (option != null && option.key() != null && !option.key().isBlank()) {
                labels.put(option.key(), option.label() == null ? option.key() : option.label());
            }
        }
        return labels;
    }

    public String serializeOptions(List<OptionInput> options) {
        List<SurveyQuestionOption> values = new ArrayList<>();
        if (options != null) {
            for (OptionInput option : options) {
                if (option != null) {
                    values.add(new SurveyQuestionOption(option.key(), option.label()));
                }
            }
        }
        return write(values);
    }
}
