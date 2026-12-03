package com.opencode.teachingplatform.exam.integrity.enums;

/**
 * 考试完整性事件类型。
 *
 * <p>客户端只能上报浏览器可观测的事件；{@code SESSION_CHANGED} 与
 * {@code AUTO_SUBMIT_TRIGGERED} 必须由服务端判定后写入，防止学生伪造或规避。</p>
 */
public enum ExamIntegrityEventType {
    EXAM_ENTER,
    EXAM_LEAVE,
    FULLSCREEN_ENTER,
    FULLSCREEN_EXIT,
    VISIBILITY_HIDDEN,
    VISIBILITY_VISIBLE,
    WINDOW_BLUR,
    WINDOW_FOCUS,
    COPY_BLOCKED,
    CUT_BLOCKED,
    PASTE_BLOCKED,
    PASTE_ALLOWED,
    CONTEXTMENU_BLOCKED,
    DRAG_BLOCKED,
    SESSION_CHANGED,
    HEARTBEAT,
    AUTO_SUBMIT_TRIGGERED;

    /** 非法类型返回 null，由上报服务按单条丢弃处理。 */
    public static ExamIntegrityEventType parseOrNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        for (ExamIntegrityEventType type : values()) {
            if (type.name().equalsIgnoreCase(value.trim())) {
                return type;
            }
        }
        return null;
    }

    /** 服务端专属事件不允许客户端上报。 */
    public boolean isServerOnly() {
        return this == SESSION_CHANGED || this == AUTO_SUBMIT_TRIGGERED;
    }
}
