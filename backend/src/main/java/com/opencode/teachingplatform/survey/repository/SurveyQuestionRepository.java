package com.opencode.teachingplatform.survey.repository;

import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface SurveyQuestionRepository extends JpaRepository<SurveyQuestion, Long> {

    List<SurveyQuestion> findBySurveyIdOrderBySortOrderAscIdAsc(Long surveyId);

    List<SurveyQuestion> findBySurveyId(Long surveyId);

    List<SurveyQuestion> findBySectionIdOrderBySortOrderAscIdAsc(Long sectionId);

    Optional<SurveyQuestion> findByIdAndSurveyId(Long id, Long surveyId);

    void deleteBySurveyId(Long surveyId);

    void deleteBySectionIdIn(Collection<Long> sectionIds);

    boolean existsBySurveyId(Long surveyId);

    long countBySurveyId(Long surveyId);
}
