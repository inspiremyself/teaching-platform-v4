package com.opencode.teachingplatform.survey.entity;

import com.opencode.teachingplatform.common.model.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "survey_question_library")
public class SurveyQuestionLibrary extends BaseEntity {

    @Column(name = "school_id", nullable = false)
    private Long schoolId;

    @Column(name = "owner_scope", nullable = false, length = 16)
    private String ownerScope;

    @Column(name = "owner_id", nullable = false)
    private Long ownerId;

    @Column(name = "type", nullable = false, length = 16)
    private String type;

    @Column(name = "stem", nullable = false, columnDefinition = "TEXT")
    private String stem;

    @Column(name = "options_json", columnDefinition = "TEXT")
    private String optionsJson;

    @Column(name = "max_select")
    private Integer maxSelect;

    @Column(name = "exclusive_option_key", length = 32)
    private String exclusiveOptionKey;

    @Column(name = "scoring_mode", nullable = false, length = 16)
    private String scoringMode;

    @Column(name = "option_scores_json", columnDefinition = "TEXT")
    private String optionScoresJson;

    @Column(name = "dimension_hint", length = 32)
    private String dimensionHint;

    @Column(name = "created_by", nullable = false)
    private Long createdBy;

    public Long getSchoolId() { return schoolId; }
    public void setSchoolId(Long schoolId) { this.schoolId = schoolId; }
    public String getOwnerScope() { return ownerScope; }
    public void setOwnerScope(String ownerScope) { this.ownerScope = ownerScope; }
    public Long getOwnerId() { return ownerId; }
    public void setOwnerId(Long ownerId) { this.ownerId = ownerId; }
    public String getType() { return type; }
    public void setType(String type) { this.type = type; }
    public String getStem() { return stem; }
    public void setStem(String stem) { this.stem = stem; }
    public String getOptionsJson() { return optionsJson; }
    public void setOptionsJson(String optionsJson) { this.optionsJson = optionsJson; }
    public Integer getMaxSelect() { return maxSelect; }
    public void setMaxSelect(Integer maxSelect) { this.maxSelect = maxSelect; }
    public String getExclusiveOptionKey() { return exclusiveOptionKey; }
    public void setExclusiveOptionKey(String exclusiveOptionKey) { this.exclusiveOptionKey = exclusiveOptionKey; }
    public String getScoringMode() { return scoringMode; }
    public void setScoringMode(String scoringMode) { this.scoringMode = scoringMode; }
    public String getOptionScoresJson() { return optionScoresJson; }
    public void setOptionScoresJson(String optionScoresJson) { this.optionScoresJson = optionScoresJson; }
    public String getDimensionHint() { return dimensionHint; }
    public void setDimensionHint(String dimensionHint) { this.dimensionHint = dimensionHint; }
    public Long getCreatedBy() { return createdBy; }
    public void setCreatedBy(Long createdBy) { this.createdBy = createdBy; }
}
