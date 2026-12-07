package com.opencode.teachingplatform.exam.integrity.service;

import com.opencode.teachingplatform.exam.integrity.entity.ExamIntegrityEvent;
import com.opencode.teachingplatform.exam.integrity.enums.ExamIntegrityEventType;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * 考试违规次数统计。
 *
 * <p>切标签与退出全屏都计入违规，但同一次动作可能先后产生两条事件，
 * 因此按发生时间排序后做短窗口去重，避免一次行为被算两次。</p>
 */
public final class ExamIntegrityViolationSupport {

    private static final long VIOLATION_DEDUP_WINDOW_MS = 3000L;
    private static final List<String> VIOLATION_TYPES = List.of(
            ExamIntegrityEventType.VISIBILITY_HIDDEN.name(),
            ExamIntegrityEventType.FULLSCREEN_EXIT.name());

    private ExamIntegrityViolationSupport() {
    }

    /** 统计去重后的违规次数；入参不被修改。 */
    public static long count(List<ExamIntegrityEvent> events) {
        if (events == null || events.isEmpty()) {
            return 0L;
        }
        List<ExamIntegrityEvent> sorted = new ArrayList<>();
        for (ExamIntegrityEvent event : events) {
            if (event != null && VIOLATION_TYPES.contains(event.getEventType())
                    && effectiveTime(event) != null) {
                sorted.add(event);
            }
        }
        sorted.sort(Comparator.comparing(ExamIntegrityViolationSupport::effectiveTime)
                .thenComparing(event -> event.getId(), Comparator.nullsLast(Comparator.naturalOrder())));
        long count = 0L;
        OffsetDateTime lastCountedAt = null;
        for (ExamIntegrityEvent event : sorted) {
            OffsetDateTime occurredAt = effectiveTime(event);
            if (lastCountedAt == null
                    || Duration.between(lastCountedAt, occurredAt).toMillis() > VIOLATION_DEDUP_WINDOW_MS) {
                count++;
                lastCountedAt = occurredAt;
            }
        }
        return count;
    }

    private static OffsetDateTime effectiveTime(ExamIntegrityEvent event) {
        return event.getOccurredAt() != null ? event.getOccurredAt() : event.getReceivedAt();
    }
}
