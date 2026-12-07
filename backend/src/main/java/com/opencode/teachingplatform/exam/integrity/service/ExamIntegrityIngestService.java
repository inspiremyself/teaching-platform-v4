package com.opencode.teachingplatform.exam.integrity.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.common.enums.ActivityStatus;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.exam.dto.ExamRequests;
import com.opencode.teachingplatform.exam.entity.Exam;
import com.opencode.teachingplatform.exam.entity.ExamSubmission;
import com.opencode.teachingplatform.exam.enums.ExamSubmissionStatus;
import com.opencode.teachingplatform.exam.integrity.entity.ExamIntegrityEvent;
import com.opencode.teachingplatform.exam.integrity.enums.ExamIntegrityEventType;
import com.opencode.teachingplatform.exam.integrity.repository.ExamIntegrityEventRepository;
import com.opencode.teachingplatform.exam.repository.ExamRepository;
import com.opencode.teachingplatform.exam.repository.ExamSubmissionRepository;
import com.opencode.teachingplatform.exam.service.ExamAutoSubmitService;
import com.opencode.teachingplatform.student.repository.ClassMemberRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 学生端考试完整性事件上报。
 *
 * <p>类级不声明事务：每条事件按仓储调用独立落库，唯一键冲突只丢弃单条，
 * 同批其他事件仍可入库；阈值判定与自动交卷全部在服务端完成。</p>
 */
@Service
public class ExamIntegrityIngestService {

    private static final Logger log = LoggerFactory.getLogger(ExamIntegrityIngestService.class);
    private static final int MAX_BATCH_SIZE = 100;
    private static final int MAX_PAYLOAD_BYTES = 4096;
    private static final Duration MAX_CLOCK_SKEW = Duration.ofMinutes(10);

    private final ExamRepository examRepository;
    private final ExamSubmissionRepository submissionRepository;
    private final ClassMemberRepository classMemberRepository;
    private final ExamIntegrityEventRepository eventRepository;
    private final ExamAutoSubmitService examAutoSubmitService;
    private final ExamIntegrityEventWriter eventWriter;
    private final ObjectMapper objectMapper;

    public ExamIntegrityIngestService(ExamRepository examRepository,
                                      ExamSubmissionRepository submissionRepository,
                                      ClassMemberRepository classMemberRepository,
                                      ExamIntegrityEventRepository eventRepository,
                                      ExamAutoSubmitService examAutoSubmitService,
                                      ExamIntegrityEventWriter eventWriter,
                                      ObjectProvider<ObjectMapper> objectMapperProvider) {
        this.examRepository = examRepository;
        this.submissionRepository = submissionRepository;
        this.classMemberRepository = classMemberRepository;
        this.eventRepository = eventRepository;
        this.examAutoSubmitService = examAutoSubmitService;
        this.eventWriter = eventWriter;
        this.objectMapper = objectMapperProvider.getIfAvailable(ObjectMapper::new);
    }

    /** 批量上报：返回计数与阈值状态，不下发事件明细。 */
    public Map<String, Object> ingest(CurrentUser currentUser, Long examId,
                                      ExamRequests.IngestIntegrityEventsRequest request,
                                      String userAgent) {
        if (currentUser.role() != UserRole.STUDENT) {
            throw new BusinessException(40300, "无学生权限");
        }
        Exam exam = examRepository.findByIdAndSchoolId(examId, currentUser.schoolId())
                .orElseThrow(() -> new BusinessException(40400, "考试不存在"));
        if (exam.getStatus() != ActivityStatus.PUBLISHED) {
            throw new BusinessException(40000, "考试未发布");
        }
        if (classMemberRepository.findByClassIdAndStudentUserId(exam.getClassId(), currentUser.id()).isEmpty()) {
            throw new BusinessException(40300, "无权限参加该考试");
        }
        ExamSubmission submission = submissionRepository.findByExamIdAndStudentId(examId, currentUser.id())
                .orElseThrow(() -> new BusinessException(40400, "未找到考试提交记录"));

        List<ExamRequests.IntegrityEventItem> items = request == null || request.events() == null
                ? List.of()
                : request.events();
        if (!exam.isLockdownEnabled()) {
            Map<String, Object> disabled = result(0, items.size(), 0L, 0L, false, false, false);
            disabled.put("disabled", true);
            return disabled;
        }
        if (submission.getStatus() != ExamSubmissionStatus.IN_PROGRESS) {
            Map<String, Object> closed = result(0, items.size(), 0L, 0L, false, false, false);
            closed.put("closed", true);
            return closed;
        }
        if (items.isEmpty()) {
            throw new BusinessException(40000, "事件列表不能为空");
        }
        if (items.size() > MAX_BATCH_SIZE) {
            throw new BusinessException(40000, "事件批量大小超限");
        }

        Set<String> uniqueUuids = new HashSet<>();
        for (ExamRequests.IntegrityEventItem item : items) {
            if (item != null && item.eventUuid() != null && !item.eventUuid().isBlank()
                    && item.eventUuid().length() <= 36) {
                uniqueUuids.add(item.eventUuid().trim());
            }
        }
        Set<String> existingUuids = uniqueUuids.isEmpty()
                ? Set.of()
                : new HashSet<>(eventRepository.findByEventUuidIn(uniqueUuids).stream()
                .map(ExamIntegrityEvent::getEventUuid).toList());

        OffsetDateTime now = OffsetDateTime.now();
        Set<String> seenUuids = new HashSet<>();
        int dropped = 0;
        int accepted = 0;
        for (ExamRequests.IntegrityEventItem item : items) {
            if (!acceptOne(exam, submission, item, userAgent, now, seenUuids, existingUuids)) {
                dropped++;
            } else {
                accepted++;
            }
        }

        eventRepository.flush();
        List<ExamIntegrityEvent> violationEvents = eventRepository
                .findBySubmissionIdAndEventTypeInOrderByOccurredAtAscIdAsc(
                        submission.getId(),
                        List.of(ExamIntegrityEventType.VISIBILITY_HIDDEN.name(),
                                ExamIntegrityEventType.FULLSCREEN_EXIT.name()));
        long leaveCount = violationEvents.stream()
                .filter(event -> ExamIntegrityEventType.VISIBILITY_HIDDEN.name().equals(event.getEventType()))
                .count();
        long violationCount = ExamIntegrityViolationSupport.count(violationEvents);
        int maxLeaveCount = exam.getLockdownMaxLeaveCount();
        boolean limitReached = maxLeaveCount > 0 && violationCount >= maxLeaveCount;
        boolean autoSubmitted = false;
        boolean autoSubmitFailed = false;
        if (limitReached && exam.isLockdownAutoSubmit()) {
            try {
                autoSubmitted = examAutoSubmitService.submitForIntegrity(submission.getId());
                if (autoSubmitted) {
                    eventWriter.writeAutoSubmitTriggered(
                            exam, submission, violationCount, leaveCount, maxLeaveCount);
                }
            } catch (Exception ex) {
                autoSubmitFailed = true;
                log.warn("考试违规自动交卷失败: examId={}, submissionId={}", examId, submission.getId(), ex);
            }
        }
        return result(accepted, dropped, leaveCount, violationCount,
                limitReached, autoSubmitted, autoSubmitFailed);
    }

    /** 单条落库：任一校验失败返回 false，由调用方统一计数。 */
    private boolean acceptOne(Exam exam, ExamSubmission submission,
                              ExamRequests.IntegrityEventItem item, String userAgent,
                              OffsetDateTime now, Set<String> seenUuids, Set<String> existingUuids) {
        if (item == null || item.eventUuid() == null || item.eventUuid().isBlank()
                || item.eventUuid().length() > 36) {
            return false;
        }
        String eventUuid = item.eventUuid().trim();
        if (!seenUuids.add(eventUuid) || existingUuids.contains(eventUuid)) {
            return false;
        }
        ExamIntegrityEventType type = ExamIntegrityEventType.parseOrNull(item.eventType());
        if (type == null || type.isServerOnly()) {
            return false;
        }
        OffsetDateTime occurredAt;
        try {
            occurredAt = OffsetDateTime.parse(item.occurredAt());
        } catch (DateTimeParseException ex) {
            return false;
        }
        Map<String, Object> payload = item.payload() == null
                ? new LinkedHashMap<>()
                : new LinkedHashMap<>(item.payload());
        if (Duration.between(occurredAt, now).abs().compareTo(MAX_CLOCK_SKEW) > 0) {
            occurredAt = now;
            payload.put("clockAdjusted", true);
        }
        String payloadJson;
        try {
            payloadJson = objectMapper.writeValueAsString(payload);
        } catch (Exception ex) {
            return false;
        }
        if (payloadJson.getBytes(StandardCharsets.UTF_8).length > MAX_PAYLOAD_BYTES) {
            return false;
        }

        ExamIntegrityEvent event = new ExamIntegrityEvent();
        event.setEventUuid(eventUuid);
        event.setExamId(exam.getId());
        event.setStudentId(submission.getStudentId());
        event.setSubmissionId(submission.getId());
        event.setSessionKey(submission.getSessionKey());
        event.setEventType(type.name());
        event.setOccurredAt(occurredAt);
        event.setReceivedAt(now);
        event.setPayloadJson(payloadJson);
        event.setSchoolId(exam.getSchoolId());
        event.setUserAgent(userAgent);
        try {
            eventRepository.save(event);
            return true;
        } catch (DataIntegrityViolationException ex) {
            // 并发重试可能命中 event_uuid 唯一键，按重复事件丢弃即可。
            return false;
        }
    }

    private Map<String, Object> result(int accepted, int dropped, long leaveCount, long violationCount,
                                       boolean limitReached, boolean autoSubmitted,
                                       boolean autoSubmitFailed) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("accepted", accepted);
        result.put("dropped", dropped);
        result.put("leaveCount", leaveCount);
        result.put("violationCount", violationCount);
        result.put("limitReached", limitReached);
        result.put("autoSubmitted", autoSubmitted);
        result.put("autoSubmitFailed", autoSubmitFailed);
        return result;
    }
}
