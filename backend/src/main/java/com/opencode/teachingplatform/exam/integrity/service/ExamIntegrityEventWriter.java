package com.opencode.teachingplatform.exam.integrity.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.opencode.teachingplatform.common.trace.RequestTraceContext;
import com.opencode.teachingplatform.exam.entity.Exam;
import com.opencode.teachingplatform.exam.entity.ExamSubmission;
import com.opencode.teachingplatform.exam.integrity.entity.ExamIntegrityEvent;
import com.opencode.teachingplatform.exam.integrity.enums.ExamIntegrityEventType;
import com.opencode.teachingplatform.exam.integrity.repository.ExamIntegrityEventRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * 服务端完整性事件写入器。
 *
 * <p>事件独立事务写入：即使草稿保存或交卷主流程随后失败，服务端已判定事件仍可保留，
 * 同时事件写入异常绝不影响主业务。</p>
 */
@Service
public class ExamIntegrityEventWriter {

    private static final Logger log = LoggerFactory.getLogger(ExamIntegrityEventWriter.class);

    private final ExamIntegrityEventRepository repository;
    private final ObjectMapper objectMapper;

    public ExamIntegrityEventWriter(ExamIntegrityEventRepository repository,
                                    ObjectProvider<ObjectMapper> objectMapperProvider) {
        this.repository = repository;
        this.objectMapper = objectMapperProvider.getIfAvailable(ObjectMapper::new);
    }

    /** 换会话事件：payload 只记录是否被拦截，不写入会话明文。 */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void writeSessionChanged(Exam exam, ExamSubmission submission,
                                    String sessionKey, boolean blocked) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("blocked", blocked);
        persist(exam, submission, sessionKey, ExamIntegrityEventType.SESSION_CHANGED, payload);
    }

    /** 违规阈值自动交卷事件：记录触发时统一违规数、分项数与配置上限，便于教师复核。 */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void writeAutoSubmitTriggered(Exam exam, ExamSubmission submission,
                                         long violationCount, long leaveCount, int maxLeaveCount) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("violationCount", violationCount);
        payload.put("leaveCount", leaveCount);
        payload.put("maxLeaveCount", maxLeaveCount);
        persist(exam, submission, null, ExamIntegrityEventType.AUTO_SUBMIT_TRIGGERED, payload);
    }

    private void persist(Exam exam, ExamSubmission submission, String sessionKey,
                         ExamIntegrityEventType type, Map<String, Object> payload) {
        try {
            OffsetDateTime now = OffsetDateTime.now();
            ExamIntegrityEvent event = new ExamIntegrityEvent();
            event.setEventUuid(UUID.randomUUID().toString());
            event.setExamId(exam.getId());
            event.setStudentId(submission.getStudentId());
            event.setSubmissionId(submission.getId());
            event.setSessionKey(sessionKey);
            event.setEventType(type.name());
            event.setOccurredAt(now);
            event.setReceivedAt(now);
            event.setPayloadJson(objectMapper.writeValueAsString(payload));
            event.setSchoolId(exam.getSchoolId());
            event.setClientIp(RequestTraceContext.getClientIp());
            event.setTraceId(RequestTraceContext.getTraceId());
            repository.save(event);
        } catch (Exception ex) {
            // 服务端事件是审计增强，不应因审计失败阻断草稿或交卷主流程。
            log.warn("写入考试完整性事件失败: examId={}, submissionId={}, type={}",
                    exam.getId(), submission.getId(), type.name(), ex);
        }
    }
}
