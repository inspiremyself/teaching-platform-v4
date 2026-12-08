package com.opencode.teachingplatform.survey.repository;

import com.opencode.teachingplatform.survey.entity.SurveyAnswer;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SurveyAnswerRepository extends JpaRepository<SurveyAnswer, Long> {

    List<SurveyAnswer> findByResponseId(Long responseId);

    Optional<SurveyAnswer> findByResponseIdAndQuestionId(Long responseId, Long questionId);

    void deleteByResponseId(Long responseId);
}
