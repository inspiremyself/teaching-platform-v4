package com.opencode.teachingplatform.survey.service;

import com.opencode.teachingplatform.survey.dto.QuestionStat;
import com.opencode.teachingplatform.survey.dto.TextAnswerView;
import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import com.opencode.teachingplatform.survey.enums.SurveyTypeCodes;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** 文本题统计：原话列表与作答数，不做分词或情感分析。 */
@Component
public class TextStatStrategy implements SurveyStatStrategy {

    @Override
    public String questionType() {
        return SurveyTypeCodes.TEXT;
    }

    @Override
    public List<QuestionStat> compute(List<SurveyQuestion> questions,
                                      List<SurveyStatsService.AnsweredResponse> responses) {
        List<QuestionStat> result = new ArrayList<>();
        for (SurveyQuestion question : questions) {
            if (!SurveyTypeCodes.TEXT.equals(question.getType())) {
                continue;
            }
            int totalAnswers = 0;
            for (SurveyStatsService.AnsweredResponse answered : responses) {
                String text = SurveyStatsService.textValues(answered).get(question.getId());
                if (text != null && !text.isBlank()) {
                    totalAnswers++;
                }
            }
            result.add(new QuestionStat(question.getId(), question.getStem(), question.getType(),
                    List.of(), new LinkedHashMap<>(), new LinkedHashMap<>(), totalAnswers));
        }
        return result;
    }

    @Override
    public List<TextAnswerView> textAnswers(List<SurveyQuestion> questions,
                                            List<SurveyStatsService.AnsweredResponse> responses) {
        List<TextAnswerView> result = new ArrayList<>();
        for (SurveyQuestion question : questions) {
            if (!SurveyTypeCodes.TEXT.equals(question.getType())) {
                continue;
            }
            for (SurveyStatsService.AnsweredResponse answered : responses) {
                String text = SurveyStatsService.textValues(answered).get(question.getId());
                if (text == null || text.isBlank()) {
                    continue;
                }
                result.add(new TextAnswerView(question.getId(), question.getStem(),
                        answered.response().getStudentNo(), text));
            }
        }
        return result;
    }
}
