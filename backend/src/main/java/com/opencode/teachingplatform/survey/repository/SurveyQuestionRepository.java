package com.opencode.teachingplatform.survey.repository;

import com.opencode.teachingplatform.survey.entity.SurveyQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface SurveyQuestionRepository extends JpaRepository<SurveyQuestion, Long> {

    List<SurveyQuestion> findBySurveyIdOrderBySortOrderAscIdAsc(Long surveyId);

    /** 展示序：章节 sort_order → 题目 sort_order → id，与问卷查看/编辑的章节分组顺序一致。 */
    @Query("select q from SurveyQuestion q, SurveySection s "
            + "where q.surveyId = :surveyId and q.sectionId = s.id "
            + "order by s.sortOrder asc, q.sortOrder asc, q.id asc")
    List<SurveyQuestion> findBySurveyIdInDisplayOrder(@Param("surveyId") Long surveyId);

    List<SurveyQuestion> findBySurveyId(Long surveyId);

    List<SurveyQuestion> findBySectionIdOrderBySortOrderAscIdAsc(Long sectionId);

    Optional<SurveyQuestion> findByIdAndSurveyId(Long id, Long surveyId);

    void deleteBySurveyId(Long surveyId);

    void deleteBySectionIdIn(Collection<Long> sectionIds);

    boolean existsBySurveyId(Long surveyId);

    long countBySurveyId(Long surveyId);
}
