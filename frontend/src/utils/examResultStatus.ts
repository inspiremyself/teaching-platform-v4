import { EXAM_SUBMISSION_STATUS, SCORE_VISIBILITY_MODE } from '@/types/enums'
import type { ExamSubmissionStatus, ScoreVisibilityMode } from '@/types/enums'

export interface ExamResultStatusInput {
  resultAvailable?: boolean
  submissionStatus?: ExamSubmissionStatus
  hasManualGrading?: boolean
  scoreVisibilityMode?: ScoreVisibilityMode | null
  endAt?: string | null
  now?: Date | string | number
}

export interface ExamResultStatus {
  mode: 'result' | 'grading' | 'pending'
  title: string
  description: string
}

const SUBMITTED_STATUSES: ExamSubmissionStatus[] = [
  EXAM_SUBMISSION_STATUS.SUBMITTED,
  EXAM_SUBMISSION_STATUS.AUTO_SUBMITTED,
]

const timeOf = (value: Date | string | number | null | undefined): number | null => {
  if (value == null) return null
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime()
  return Number.isFinite(time) ? time : null
}

export function resolveExamResultStatus(input: ExamResultStatusInput): ExamResultStatus {
  const status = input.submissionStatus
  if (input.resultAvailable === true) {
    return {
      mode: 'result',
      title: '',
      description: status === EXAM_SUBMISSION_STATUS.GRADED
        ? '教师已完成批改，本页展示自动评分与人工评分的完整结果。'
        : '系统已记录你的答卷，成绩与评语已按考试设置公开。',
    }
  }

  if (status && SUBMITTED_STATUSES.includes(status)) {
    return {
      mode: 'grading',
      title: input.hasManualGrading === true
        ? '主观题阅卷中，成绩暂不公开'
        : '客观题判分已完成，答卷待教师复核结案；成绩仍按考试设置公开',
      description: '答卷已记录，但成绩和评语尚未开放，请等待教师确认。',
    }
  }

  if (status === EXAM_SUBMISSION_STATUS.GRADED && input.scoreVisibilityMode === SCORE_VISIBILITY_MODE.AFTER_DEADLINE) {
    const now = timeOf(input.now ?? new Date())
    const endAt = timeOf(input.endAt)
    if (now !== null && endAt !== null && now < endAt) {
      return {
        mode: 'pending',
        title: '阅卷已完成，成绩将在考试结束后公开',
        description: '答卷已记录，但成绩和评语尚未开放，请等待教师确认。',
      }
    }
  }

  if (status === EXAM_SUBMISSION_STATUS.GRADED && input.scoreVisibilityMode === SCORE_VISIBILITY_MODE.MANUAL_RELEASE) {
    return {
      mode: 'pending',
      title: '阅卷已完成，成绩待教师发布',
      description: '答卷已记录，但成绩和评语尚未开放，请等待教师确认。',
    }
  }

  return {
    mode: 'pending',
    title: '答卷已记录，成绩和评语尚未开放，请等待教师确认',
    description: '答卷已记录，但成绩和评语尚未开放，请等待教师确认。',
  }
}
