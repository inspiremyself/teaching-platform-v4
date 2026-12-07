package com.opencode.teachingplatform.exam.integrity.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.exam.entity.Exam;
import com.opencode.teachingplatform.exam.entity.ExamSubmission;
import com.opencode.teachingplatform.exam.integrity.entity.ExamIntegrityEvent;
import com.opencode.teachingplatform.exam.integrity.enums.ExamIntegrityEventType;
import com.opencode.teachingplatform.exam.integrity.repository.ExamIntegrityEventRepository;
import com.opencode.teachingplatform.exam.repository.ExamRepository;
import com.opencode.teachingplatform.exam.repository.ExamSubmissionRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 教师端考试完整性查询。
 *
 * <p>不建独立指标表：班级规模下一次查出事件后按学生分组即可，避免事件写入链路再维护一份聚合状态。</p>
 */
@Service
public class ExamIntegrityQueryService {

    private final ExamIntegrityEventRepository eventRepository;
    private final ExamSubmissionRepository submissionRepository;
    private final ExamRepository examRepository;
    private final ObjectMapper objectMapper;

    public ExamIntegrityQueryService(ExamIntegrityEventRepository eventRepository,
                                     ExamSubmissionRepository submissionRepository,
                                     ExamRepository examRepository,
                                     ObjectProvider<ObjectMapper> objectMapperProvider) {
        this.eventRepository = eventRepository;
        this.submissionRepository = submissionRepository;
        this.examRepository = examRepository;
        this.objectMapper = objectMapperProvider.getIfAvailable(ObjectMapper::new);
    }

    /** 按学生聚合整场考试事件，供结果列表一次查询后按 studentId 取用。 */
    @Transactional(readOnly = true)
    public Map<Long, Map<String, Object>> summariesByExam(Long examId) {
        List<ExamIntegrityEvent> events = eventRepository.findByExamIdOrderByIdAsc(examId);
        Map<Long, List<ExamIntegrityEvent>> grouped = new LinkedHashMap<>();
        for (ExamIntegrityEvent event : events) {
            grouped.computeIfAbsent(event.getStudentId(), ignored -> new ArrayList<>()).add(event);
        }
        Map<Long, Map<String, Object>> result = new LinkedHashMap<>();
        grouped.forEach((studentId, studentEvents) -> result.put(studentId, buildSummary(studentEvents)));
        return result;
    }

    /**
     * 教师查看单个提交的违规时间线。
     *
     * <p>权限判断留在服务层：教师必须是考试创建人且与考试同校，Controller 只转发。</p>
     */
    @Transactional(readOnly = true)
    public Map<String, Object> getTeacherTimeline(CurrentUser currentUser, Long submissionId) {
        if (currentUser.role() != UserRole.TEACHER) {
            throw new BusinessException(40300, "无教师权限");
        }
        ExamSubmission submission = submissionRepository.findById(submissionId)
                .orElseThrow(() -> new BusinessException(40400, "提交记录不存在"));
        Exam exam = examRepository.findByIdAndSchoolId(submission.getExamId(), currentUser.schoolId())
                .orElseThrow(() -> new BusinessException(40400, "考试不存在"));
        if (!exam.getCreatedBy().equals(currentUser.id())) {
            throw new BusinessException(40300, "无权限查看该考试");
        }

        List<ExamIntegrityEvent> summaryEvents = eventRepository
                .findByExamIdAndStudentIdOrderByIdAsc(exam.getId(), submission.getStudentId());
        List<ExamIntegrityEvent> timelineEvents = eventRepository
                .findTop500BySubmissionIdOrderByIdAsc(submission.getId());

        List<Map<String, Object>> eventViews = new ArrayList<>();
        for (ExamIntegrityEvent event : timelineEvents) {
            Map<String, Object> view = new LinkedHashMap<>();
            view.put("eventType", event.getEventType());
            view.put("occurredAt", event.getOccurredAt());
            view.put("receivedAt", event.getReceivedAt());
            view.put("clientIp", event.getClientIp());
            view.put("userAgent", event.getUserAgent());
            view.put("payload", readPayload(event.getPayloadJson()));
            eventViews.add(view);
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("summary", buildSummary(summaryEvents));
        result.put("events", eventViews);
        result.put("timelineTotal", eventRepository.countBySubmissionId(submission.getId()));
        return result;
    }

    private Map<String, Object> buildSummary(List<ExamIntegrityEvent> events) {
        long leaveCount = 0L;
        long blurCount = 0L;
        long copyBlockedCount = 0L;
        long pasteBlockedCount = 0L;
        long fullscreenExitCount = 0L;
        long sessionChangeCount = 0L;
        boolean autoSubmitted = false;
        OffsetDateTime autoSubmittedAt = null;
        OffsetDateTime lastIntegrityAt = null;
        for (ExamIntegrityEvent event : events) {
            String type = event.getEventType();
            if (ExamIntegrityEventType.VISIBILITY_HIDDEN.name().equals(type)) {
                leaveCount++;
            } else if (ExamIntegrityEventType.WINDOW_BLUR.name().equals(type)) {
                blurCount++;
            } else if (ExamIntegrityEventType.COPY_BLOCKED.name().equals(type)) {
                copyBlockedCount++;
            } else if (ExamIntegrityEventType.PASTE_BLOCKED.name().equals(type)) {
                pasteBlockedCount++;
            } else if (ExamIntegrityEventType.FULLSCREEN_EXIT.name().equals(type)) {
                fullscreenExitCount++;
            } else if (ExamIntegrityEventType.SESSION_CHANGED.name().equals(type)) {
                sessionChangeCount++;
            }
            if (ExamIntegrityEventType.AUTO_SUBMIT_TRIGGERED.name().equals(type)) {
                autoSubmitted = true;
                if (autoSubmittedAt == null || (event.getReceivedAt() != null
                        && event.getReceivedAt().isBefore(autoSubmittedAt))) {
                    autoSubmittedAt = event.getReceivedAt();
                }
            }
            if (event.getReceivedAt() != null
                    && (lastIntegrityAt == null || event.getReceivedAt().isAfter(lastIntegrityAt))) {
                lastIntegrityAt = event.getReceivedAt();
            }
        }
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("violationCount", ExamIntegrityViolationSupport.count(events));
        summary.put("leaveCount", leaveCount);
        summary.put("blurCount", blurCount);
        summary.put("copyBlockedCount", copyBlockedCount);
        summary.put("pasteBlockedCount", pasteBlockedCount);
        summary.put("fullscreenExitCount", fullscreenExitCount);
        summary.put("sessionChangeCount", sessionChangeCount);
        summary.put("autoSubmitted", autoSubmitted);
        summary.put("autoSubmittedAt", autoSubmittedAt);
        summary.put("lastIntegrityAt", lastIntegrityAt);
        return summary;
    }

    private Map<String, Object> readPayload(String payloadJson) {
        if (payloadJson == null || payloadJson.isBlank()) {
            return Map.of();
        }
        try {
            return objectMapper.readValue(payloadJson, new TypeReference<Map<String, Object>>() {});
        } catch (Exception ex) {
            return Map.of();
        }
    }
}
