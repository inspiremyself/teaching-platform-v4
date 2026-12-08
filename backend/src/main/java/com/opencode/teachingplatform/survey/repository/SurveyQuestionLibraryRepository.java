package com.opencode.teachingplatform.survey.repository;

import com.opencode.teachingplatform.survey.entity.SurveyQuestionLibrary;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface SurveyQuestionLibraryRepository extends JpaRepository<SurveyQuestionLibrary, Long> {

    List<SurveyQuestionLibrary> findBySchoolIdAndOwnerIdOrderByIdDesc(Long schoolId, Long ownerId);

    Optional<SurveyQuestionLibrary> findByIdAndSchoolId(Long id, Long schoolId);

    List<SurveyQuestionLibrary> findByIdInAndSchoolId(Collection<Long> ids, Long schoolId);
}
