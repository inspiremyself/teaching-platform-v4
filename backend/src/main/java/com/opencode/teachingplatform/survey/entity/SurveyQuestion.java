package com.opencode.teachingplatform.survey.entity;

import com.opencode.teachingplatform.common.model.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "survey_question")
public class SurveyQuestion extends BaseEntity {

    @Column(name = "survey_id", nullable = false)
    private Long surveyId;

    @Column(name = "section_id", nullable = false)
    private Long sectionId;

    @Column(name = "source_question_id")
    private Long sourceQuestionId;

    @Column(name = "type", nullable = false, length = 16)
    private String type;

    @Column(name = "stem", nullable = false, columnDefinition = "TEXT")
    private String stem;

    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder;

    @Column(name = "options_json", columnDefinition = "TEXT")
    private String optionsJson;

    @Column(name = "max_select")
    private Integer maxSelect;

    @Column(name = "exclusive_option_key", length = 32)
    private String exclusiveOptionKey;

    @Column(name = "required", nullable = false)
    private Boolean required;

    @Column(name = "scoring_mode", nullable = false, length = 16)
    private String scoringMode;

    @Column(name = "option_scores_json", columnDefinition = "TEXT")
    private String optionScoresJson;

    @Column(name = "dimension_code", length = 32)
    private String dimensionCode;

    public Long getSurveyId() { return surveyId; }
    public void setSurveyId(Long surveyId) { this.surveyId = surveyId; }
    public Long getSectionId() { return sectionId; }
    public void setSectionId(Long sectionId) { this.sectionId = sectionId; }
    public Long getSourceQuestionId() { return sourceQuestionId; }
    public void setSourceQuestionId(Long sourceQuestionId) { this.sourceQuestionId = sourceQuestionId; }
    public String getType() { return type; }
    public void setType(String type) { this.type = type; }
    public String getStem() { return stem; }
    public void setStem(String stem) { this.stem = stem; }
    public Integer getSortOrder() { return sortOrder; }
    public void setSortOrder(Integer sortOrder) { this.sortOrder = sortOrder; }
    public String getOptionsJson() { return optionsJson; }
    public void setOptionsJson(String optionsJson) { this.optionsJson = optionsJson; }
    public Integer getMaxSelect() { return maxSelect; }
    public void setMaxSelect(Integer maxSelect) { this.maxSelect = maxSelect; }
    public String getExclusiveOptionKey() { return exclusiveOptionKey; }
    public void setExclusiveOptionKey(String exclusiveOptionKey) { this.exclusiveOptionKey = exclusiveOptionKey; }
    public Boolean getRequired() { return required; }
    public void setRequired(Boolean required) { this.required = required; }
    public String getScoringMode() { return scoringMode; }
    public void setScoringMode(String scoringMode) { this.scoringMode = scoringMode; }
    public String getOptionScoresJson() { return optionScoresJson; }
    public void setOptionScoresJson(String optionScoresJson) { this.optionScoresJson = optionScoresJson; }
    public String getDimensionCode() { return dimensionCode; }
    public void setDimensionCode(String dimensionCode) { this.dimensionCode = dimensionCode; }
}
