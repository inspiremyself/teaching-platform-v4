package com.opencode.teachingplatform.survey.repository;

import com.opencode.teachingplatform.survey.entity.SurveyTarget;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface SurveyTargetRepository extends JpaRepository<SurveyTarget, Long> {

    List<SurveyTarget> findBySurveyId(Long surveyId);

    List<SurveyTarget> findBySchoolIdAndTargetTypeAndTargetIdIn(
            Long schoolId, String targetType, Collection<Long> targetIds);

    List<SurveyTarget> findBySchoolIdAndTargetTypeAndTargetId(Long schoolId, String targetType, Long targetId);

    void deleteBySurveyId(Long surveyId);

    boolean existsBySurveyId(Long surveyId);
}
