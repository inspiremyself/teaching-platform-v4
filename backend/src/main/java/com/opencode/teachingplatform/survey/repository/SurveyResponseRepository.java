package com.opencode.teachingplatform.survey.repository;

import com.opencode.teachingplatform.survey.entity.SurveyResponse;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SurveyResponseRepository extends JpaRepository<SurveyResponse, Long> {

    boolean existsBySurveyId(Long surveyId);

    long countBySurveyId(Long surveyId);

    Optional<SurveyResponse> findBySurveyIdAndStudentUserId(Long surveyId, Long studentUserId);

    List<SurveyResponse> findBySurveyId(Long surveyId);

    List<SurveyResponse> findBySurveyIdAndValid(Long surveyId, Boolean valid);

    List<SurveyResponse> findByStudentUserId(Long studentUserId);
}
