package com.opencode.teachingplatform.survey.entity;

import com.opencode.teachingplatform.common.model.BaseEntity;
import com.opencode.teachingplatform.survey.enums.SurveyStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import java.time.OffsetDateTime;

@Entity
@Table(name = "survey")
public class Survey extends BaseEntity {

    @Column(name = "school_id", nullable = false)
    private Long schoolId;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 16)
    private SurveyStatus status;

    @Column(name = "identity_mode", nullable = false, length = 16)
    private String identityMode;

    @Column(name = "start_at")
    private OffsetDateTime startAt;

    @Column(name = "end_at")
    private OffsetDateTime endAt;

    @Column(name = "is_template", nullable = false)
    private Boolean isTemplate;

    @Column(name = "source_survey_id")
    private Long sourceSurveyId;

    @Column(name = "created_by", nullable = false)
    private Long createdBy;

    /** 质量核查题 ID；为 null 表示未配置，判定按"未配置"处理。 */
    @Column(name = "screening_question_id")
    private Long screeningQuestionId;

    /** 核查题命中即有效的选项 key 列表（JSON 数组）；坏数据按空列表处理。 */
    @Column(name = "screening_valid_option_keys_json", columnDefinition = "TEXT")
    private String screeningValidOptionKeysJson;

    public Long getSchoolId() { return schoolId; }
    public void setSchoolId(Long schoolId) { this.schoolId = schoolId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public SurveyStatus getStatus() { return status; }
    public void setStatus(SurveyStatus status) { this.status = status; }
    public String getIdentityMode() { return identityMode; }
    public void setIdentityMode(String identityMode) { this.identityMode = identityMode; }
    public OffsetDateTime getStartAt() { return startAt; }
    public void setStartAt(OffsetDateTime startAt) { this.startAt = startAt; }
    public OffsetDateTime getEndAt() { return endAt; }
    public void setEndAt(OffsetDateTime endAt) { this.endAt = endAt; }
    public Boolean getIsTemplate() { return isTemplate; }
    public void setIsTemplate(Boolean isTemplate) { this.isTemplate = isTemplate; }
    public Long getSourceSurveyId() { return sourceSurveyId; }
    public void setSourceSurveyId(Long sourceSurveyId) { this.sourceSurveyId = sourceSurveyId; }
    public Long getCreatedBy() { return createdBy; }
    public void setCreatedBy(Long createdBy) { this.createdBy = createdBy; }
    public Long getScreeningQuestionId() { return screeningQuestionId; }
    public void setScreeningQuestionId(Long screeningQuestionId) { this.screeningQuestionId = screeningQuestionId; }
    public String getScreeningValidOptionKeysJson() { return screeningValidOptionKeysJson; }
    public void setScreeningValidOptionKeysJson(String screeningValidOptionKeysJson) { this.screeningValidOptionKeysJson = screeningValidOptionKeysJson; }
}
