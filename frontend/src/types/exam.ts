import type { UnifiedQuestionAnswerPayload } from './question-answer'
import type { AssignmentTargetFields } from './assignment'
import type { ActivityStatus, ExamIntegrityEventType, ExamSubmissionStatus, ScoreVisibilityMode, SubmissionStatus } from './enums'

export type { ScoreVisibilityMode } from './enums'

/** 复制考试接口返回的副本标识 */
export interface CreatedCopy {
  id: number
  title: string
  classId: number
  status: 'DRAFT'
}

export interface ExamListItem {
  id: number
  title: string
  description?: string
  classId: number
  className?: string
  status: ActivityStatus
  startAt: string | null
  endAt: string | null
  durationMinutes: number
  submissionCount?: number
  questionCount?: number
  submissionStatus?: ExamSubmissionStatus | null
  totalScore?: number | null
  canStart?: boolean
  canResume?: boolean
  canViewResult?: boolean
  lockdownEnabled?: boolean
  lockdownRequireFullscreen?: boolean
  scoreVisibilityMode?: ScoreVisibilityMode | null
  targetType?: AssignmentTargetFields['targetType']
  targetCount?: number
  targetLocked?: boolean
}

export interface ExamQuestionView {
  questionId: number
  questionType?: string
  type?: string
  stem: string
  options?: Array<{ key: string; label: string }>
  optionsJson?: string | null
  score?: number
  questionScore?: number
  answer?: string | null
  studentAnswer?: string | null
  standardAnswer?: string | null
  answerJson?: string | null
  isCorrect?: boolean | null
  earnedScore?: number | null
  suggestedScore?: number | null
  autoScore?: number | null
  scoreSource?: string | null
  judgeDetail?: string | null
  acceptedAutoScore?: boolean | null
  teacherComment?: string | null
  sortOrder?: number
  analysisText?: string | null
}

interface ExamDetailBase {
  id: number
  title: string
  description: string
  classId: number
  className?: string
  status: ActivityStatus
  startAt: string | null
  endAt: string | null
  durationMinutes: number
  scoreVisibilityMode?: ScoreVisibilityMode | null
  shuffleQuestions?: boolean
  lockdownEnabled?: boolean | null
  lockdownRequireFullscreen?: boolean | null
  lockdownBlockCopyPaste?: boolean | null
  lockdownMaxLeaveCount?: number | null
  lockdownAutoSubmit?: boolean | null
  lockdownAllowSessionChange?: boolean | null
  lockdownShowWatermark?: boolean | null
  targetType?: AssignmentTargetFields['targetType']
  targetCount?: number
  targetLocked?: boolean
  studentIds?: number[]
  questions: ExamQuestionView[]
}

/** 学生端考试详情：作答状态、时间窗与成绩可见性 */
export interface ExamDetailForStudent extends ExamDetailBase {
  notStarted?: boolean
  submissionId?: number
  submissionStatus?: ExamSubmissionStatus
  startedAt?: string
  deadlineAt?: string
  remainingSeconds?: number
  autoScore?: number | null
  manualScore?: number | null
  totalScore?: number | null
  resultAvailable?: boolean
  gradingInProgress?: boolean
  hasManualGrading?: boolean
}

/** 教师端考试详情：成绩发布状态与总评 */
export interface ExamDetailForTeacher extends ExamDetailBase {
  scoreReleased?: boolean
  teacherComment?: string | null
}

/** 同一详情端点按角色返回不同字段，页面按可选字段读取 */
export type ExamDetail = ExamDetailForStudent & ExamDetailForTeacher

export interface CreateExamPayload extends AssignmentTargetFields {
  title: string
  description?: string
  classId?: number
  startAt?: string
  endAt?: string
  durationMinutes?: number
  status?: ActivityStatus
  scoreVisibilityMode?: ScoreVisibilityMode
  shuffleQuestions?: boolean
  lockdownEnabled?: boolean | null
  lockdownRequireFullscreen?: boolean | null
  lockdownBlockCopyPaste?: boolean | null
  lockdownMaxLeaveCount?: number | null
  lockdownAutoSubmit?: boolean | null
  lockdownAllowSessionChange?: boolean | null
  lockdownShowWatermark?: boolean | null
  questions?: Array<{
    questionId: number
    sourceType?: 'BANK'
    sortOrder: number
    questionScore: number
  }>
  /** 新建必填；指向本校 ACTIVE 的 school_subject.id */
  subjectId: number
}

export interface UpdateExamPayload {
  title: string
  description: string
  classId: number
  startAt?: string
  endAt?: string
  durationMinutes: number
  scoreVisibilityMode?: ScoreVisibilityMode
  shuffleQuestions?: boolean
  lockdownEnabled?: boolean | null
  lockdownRequireFullscreen?: boolean | null
  lockdownBlockCopyPaste?: boolean | null
  lockdownMaxLeaveCount?: number | null
  lockdownAutoSubmit?: boolean | null
  lockdownAllowSessionChange?: boolean | null
  lockdownShowWatermark?: boolean | null
  questions: Array<{
    questionId: number
    sourceType?: 'BANK'
    sortOrder: number
    questionScore: number
  }>
  /** 编辑历史考试可省略：省略表示保持原值 */
  subjectId?: number
  targetType?: AssignmentTargetFields['targetType']
  studentIds?: number[]
}

export interface SubmitExamPayload {
  answers: Array<Omit<UnifiedQuestionAnswerPayload, 'questionRefId'> & { questionId: number; answer?: any }>
}

export interface SubmitExamResult {
  submissionId: number
  status: ExamSubmissionStatus
  resultAvailable: boolean
  autoScore: number | null
  totalScore: number | null
  gradingInProgress: boolean
  hasManualGrading: boolean
}

export interface ExamSubmissionListItem {
  submissionId: number
  examId?: number
  examTitle?: string
  classId?: number
  className?: string
  studentId: number
  studentName: string
  studentUsername: string
  studentNo?: string
  status: SubmissionStatus
  autoScore: number | null
  manualScore: number | null
  totalScore: number | null
  startedAt: string | null
  submittedAt: string | null
  leaveCount?: number
  violationCount?: number
  blurCount?: number
  copyBlockedCount?: number
  pasteBlockedCount?: number
  fullscreenExitCount?: number
  sessionChangeCount?: number
  autoSubmitted?: boolean
  autoSubmittedAt?: string | null
  lastIntegrityAt?: string | null
}

export interface ExamIntegrityEventItem {
  eventUuid: string
  eventType: ExamIntegrityEventType
  occurredAt: string
  payload?: Record<string, unknown>
}

export interface ExamIntegrityIngestResult {
  accepted: number
  dropped: number
  leaveCount: number
  violationCount: number
  limitReached: boolean
  autoSubmitted: boolean
  autoSubmitFailed?: boolean
  closed?: boolean
  disabled?: boolean
}

export interface ExamIntegritySummary {
  leaveCount: number
  violationCount: number
  blurCount: number
  copyBlockedCount: number
  pasteBlockedCount: number
  fullscreenExitCount: number
  sessionChangeCount: number
  autoSubmitted: boolean
  autoSubmittedAt: string | null
  lastIntegrityAt: string | null
}

export interface ExamIntegrityTimelineEvent {
  eventType: ExamIntegrityEventType
  occurredAt: string
  receivedAt: string
  clientIp: string | null
  userAgent: string | null
  payload: Record<string, unknown>
}

export interface ExamIntegrityTimeline {
  summary: ExamIntegritySummary
  events: ExamIntegrityTimelineEvent[]
  timelineTotal: number
}

export interface ExamAnswerDetail {
  questionId: number
  questionType: string
  stem: string
  optionsJson: string | null
  standardAnswer: string | null
  studentAnswer: string | null
  isCorrect: boolean | null
  score: number | null
  autoScore?: number | null
  suggestedScore?: number | null
  scoreSource?: string | null
  judgeDetail?: string | null
  acceptedAutoScore?: boolean | null
  teacherComment: string | null
  questionScore: number
  analysisText?: string | null
}

export interface ExamSubmissionDetail {
  submissionId: number
  examId?: number
  examTitle?: string
  classId?: number
  className?: string
  studentId: number
  studentName: string
  studentUsername?: string
  studentNo?: string
  status: SubmissionStatus
  autoScore: number | null
  manualScore: number | null
  totalScore: number | null
  teacherComment?: string | null
  answers: ExamAnswerDetail[]
}

export interface GradeExamPayload {
  answers?: Array<{ questionId: number; score: number; teacherComment?: string }>
  manualScore?: number
}
