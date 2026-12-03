package com.opencode.teachingplatform.exam.entity;

import com.opencode.teachingplatform.common.enums.ActivityStatus;
import com.opencode.teachingplatform.common.enums.ScoreVisibilityMode;
import com.opencode.teachingplatform.common.model.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import java.time.OffsetDateTime;

@Entity
@Table(name = "exam")
public class Exam extends BaseEntity {
    @Column(nullable = false, length = 128)
    private String title;
    @Column(columnDefinition = "TEXT")
    private String description;
    @Column(name = "start_at")
    private OffsetDateTime startAt;
    @Column(name = "end_at")
    private OffsetDateTime endAt;
    @Column(name = "duration_minutes", nullable = false)
    private Integer durationMinutes;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private ActivityStatus status;
    @Column(name = "class_id", nullable = false)
    private Long classId;
    @Column(name = "created_by", nullable = false)
    private Long createdBy;
    @Enumerated(EnumType.STRING)
    @Column(name = "score_visibility_mode", nullable = false, length = 32)
    private ScoreVisibilityMode scoreVisibilityMode = ScoreVisibilityMode.AFTER_TEACHER_CONFIRM;
    @Column(name = "score_released", nullable = false)
    private boolean scoreReleased;
    @Column(name = "shuffle_questions", nullable = false)
    private boolean shuffleQuestions;

    @Column(name = "school_id", nullable = false)
    private Long schoolId;

    /** 指向 school_subject.id；历史行 NULL。 */
    @Column(name = "subject_id")
    private Long subjectId;

    /** 考试模式：未启用时所有作答行为与旧版一致（V34）。 */
    @Column(name = "lockdown_enabled", nullable = false)
    private boolean lockdownEnabled;
    @Column(name = "lockdown_require_fullscreen", nullable = false)
    private boolean lockdownRequireFullscreen = true;
    @Column(name = "lockdown_block_copy_paste", nullable = false)
    private boolean lockdownBlockCopyPaste = true;
    @Column(name = "lockdown_max_leave_count", nullable = false)
    private int lockdownMaxLeaveCount;
    @Column(name = "lockdown_auto_submit", nullable = false)
    private boolean lockdownAutoSubmit;
    @Column(name = "lockdown_allow_session_change", nullable = false)
    private boolean lockdownAllowSessionChange = true;
    @Column(name = "lockdown_show_watermark", nullable = false)
    private boolean lockdownShowWatermark = true;

    public Long getClassId() { return classId; }
    public void setClassId(Long classId) { this.classId = classId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public OffsetDateTime getStartAt() { return startAt; }
    public void setStartAt(OffsetDateTime startAt) { this.startAt = startAt; }
    public OffsetDateTime getEndAt() { return endAt; }
    public void setEndAt(OffsetDateTime endAt) { this.endAt = endAt; }
    public Integer getDurationMinutes() { return durationMinutes; }
    public void setDurationMinutes(Integer durationMinutes) { this.durationMinutes = durationMinutes; }
    public ActivityStatus getStatus() { return status; }
    public void setStatus(ActivityStatus status) { this.status = status; }
    public Long getCreatedBy() { return createdBy; }
    public void setCreatedBy(Long createdBy) { this.createdBy = createdBy; }
    public ScoreVisibilityMode getScoreVisibilityMode() { return scoreVisibilityMode; }
    public void setScoreVisibilityMode(ScoreVisibilityMode scoreVisibilityMode) { this.scoreVisibilityMode = scoreVisibilityMode; }
    public boolean isScoreReleased() { return scoreReleased; }
    public void setScoreReleased(boolean scoreReleased) { this.scoreReleased = scoreReleased; }
    public boolean isShuffleQuestions() { return shuffleQuestions; }
    public void setShuffleQuestions(boolean shuffleQuestions) { this.shuffleQuestions = shuffleQuestions; }
    public Long getSchoolId() { return schoolId; }
    public void setSchoolId(Long schoolId) { this.schoolId = schoolId; }
    public Long getSubjectId() { return subjectId; }
    public void setSubjectId(Long subjectId) { this.subjectId = subjectId; }
    public boolean isLockdownEnabled() { return lockdownEnabled; }
    public void setLockdownEnabled(boolean lockdownEnabled) { this.lockdownEnabled = lockdownEnabled; }
    public boolean isLockdownRequireFullscreen() { return lockdownRequireFullscreen; }
    public void setLockdownRequireFullscreen(boolean lockdownRequireFullscreen) { this.lockdownRequireFullscreen = lockdownRequireFullscreen; }
    public boolean isLockdownBlockCopyPaste() { return lockdownBlockCopyPaste; }
    public void setLockdownBlockCopyPaste(boolean lockdownBlockCopyPaste) { this.lockdownBlockCopyPaste = lockdownBlockCopyPaste; }
    public int getLockdownMaxLeaveCount() { return lockdownMaxLeaveCount; }
    public void setLockdownMaxLeaveCount(int lockdownMaxLeaveCount) { this.lockdownMaxLeaveCount = lockdownMaxLeaveCount; }
    public boolean isLockdownAutoSubmit() { return lockdownAutoSubmit; }
    public void setLockdownAutoSubmit(boolean lockdownAutoSubmit) { this.lockdownAutoSubmit = lockdownAutoSubmit; }
    public boolean isLockdownAllowSessionChange() { return lockdownAllowSessionChange; }
    public void setLockdownAllowSessionChange(boolean lockdownAllowSessionChange) { this.lockdownAllowSessionChange = lockdownAllowSessionChange; }
    public boolean isLockdownShowWatermark() { return lockdownShowWatermark; }
    public void setLockdownShowWatermark(boolean lockdownShowWatermark) { this.lockdownShowWatermark = lockdownShowWatermark; }
}
