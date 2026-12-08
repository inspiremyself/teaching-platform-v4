package com.opencode.teachingplatform.survey.entity;

import com.opencode.teachingplatform.common.model.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "survey_answer")
public class SurveyAnswer extends BaseEntity {

    @Column(name = "response_id", nullable = false)
    private Long responseId;

    @Column(name = "question_id", nullable = false)
    private Long questionId;

    @Column(name = "option_keys_json", columnDefinition = "TEXT")
    private String optionKeysJson;

    @Column(name = "text_value", columnDefinition = "TEXT")
    private String textValue;

    public Long getResponseId() { return responseId; }
    public void setResponseId(Long responseId) { this.responseId = responseId; }
    public Long getQuestionId() { return questionId; }
    public void setQuestionId(Long questionId) { this.questionId = questionId; }
    public String getOptionKeysJson() { return optionKeysJson; }
    public void setOptionKeysJson(String optionKeysJson) { this.optionKeysJson = optionKeysJson; }
    public String getTextValue() { return textValue; }
    public void setTextValue(String textValue) { this.textValue = textValue; }
}
