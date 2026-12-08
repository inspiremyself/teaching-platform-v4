package com.opencode.teachingplatform.survey.repository;

import com.opencode.teachingplatform.survey.entity.Survey;
import com.opencode.teachingplatform.survey.enums.SurveyStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface SurveyRepository extends JpaRepository<Survey, Long> {

    Optional<Survey> findByIdAndSchoolId(Long id, Long schoolId);

    List<Survey> findBySchoolIdAndCreatedByOrderByIdDesc(Long schoolId, Long createdBy);

    List<Survey> findBySchoolIdAndStatusInOrderByIdDesc(Long schoolId, Collection<SurveyStatus> statuses);

    List<Survey> findByIdIn(Collection<Long> ids);
}
