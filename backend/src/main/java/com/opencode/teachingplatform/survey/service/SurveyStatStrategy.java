package com.opencode.teachingplatform.survey.service;

import com.opencode.teachingplatform.survey.dto.CrossTabCell;
import com.opencode.teachingplatform.survey.dto.DimensionStat;
import com.opencode.teachingplatform.survey.dto.QuestionStat;
import com.opencode.teachingplatform.survey.dto.SurveyDimension;
import com.opencode.teachingplatform.survey.dto.TextAnswerView;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;

import java.util.List;

/** 统计扩展点：按 question.type 精确分发，新增题型只加实现与 type 常量。 */
public interface SurveyStatStrategy {

    String questionType();

    List<QuestionStat> compute(List<SurveyQuestion> questions,
                               List<SurveyStatsService.AnsweredResponse> responses);

    default List<DimensionStat> dimensionStats(List<SurveyDimension> dimensions,
                                              List<SurveyQuestion> questions,
                                              List<SurveyStatsService.AnsweredResponse> responses) {
        return List.of();
    }

    default List<CrossTabCell> crossTabs(List<SurveyQuestion> questions,
                                        List<SurveyStatsService.AnsweredResponse> responses,
                                        Long groupQuestionId) {
        return List.of();
    }

    default List<TextAnswerView> textAnswers(List<SurveyQuestion> questions,
                                             List<SurveyStatsService.AnsweredResponse> responses) {
        return List.of();
    }
}
