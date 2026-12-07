package com.opencode.teachingplatform.exam.integrity.repository;

import com.opencode.teachingplatform.exam.integrity.entity.ExamIntegrityEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface ExamIntegrityEventRepository extends JpaRepository<ExamIntegrityEvent, Long> {

    List<ExamIntegrityEvent> findByExamIdOrderByIdAsc(Long examId);

    List<ExamIntegrityEvent> findByExamIdAndStudentIdOrderByIdAsc(Long examId, Long studentId);

    List<ExamIntegrityEvent> findBySubmissionIdOrderByIdAsc(Long submissionId);

    List<ExamIntegrityEvent> findTop500BySubmissionIdOrderByIdAsc(Long submissionId);

    long countBySubmissionId(Long submissionId);

    List<ExamIntegrityEvent> findBySubmissionIdAndEventTypeInOrderByOccurredAtAscIdAsc(
            Long submissionId, Collection<String> eventTypes);

    List<ExamIntegrityEvent> findByEventUuidIn(Collection<String> eventUuids);
}
