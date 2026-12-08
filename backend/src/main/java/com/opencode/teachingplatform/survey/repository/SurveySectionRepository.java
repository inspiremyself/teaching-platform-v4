package com.opencode.teachingplatform.survey.repository;

import com.opencode.teachingplatform.survey.entity.SurveySection;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SurveySectionRepository extends JpaRepository<SurveySection, Long> {

    List<SurveySection> findBySurveyIdOrderBySortOrderAscIdAsc(Long surveyId);

    List<SurveySection> findBySurveyId(Long surveyId);

    void deleteBySurveyId(Long surveyId);

    boolean existsBySurveyId(Long surveyId);
}
