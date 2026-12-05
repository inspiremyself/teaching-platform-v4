import { describe, expect, it } from 'vitest'
import { resolveExamResultStatus } from '@/utils/examResultStatus'
import { EXAM_SUBMISSION_STATUS, SCORE_VISIBILITY_MODE } from '@/types/enums'

const HIDDEN_DESCRIPTION = '答卷已记录，但成绩和评语尚未开放，请等待教师确认。'
const END_AT = '2026-12-05T10:00:00+08:00'

describe('resolveExamResultStatus', () => {
  it('成绩已公开且已结案时只由 resultAvailable 决定展示完整结果', () => {
    expect(resolveExamResultStatus({
      resultAvailable: true,
      submissionStatus: EXAM_SUBMISSION_STATUS.GRADED,
      hasManualGrading: true,
    })).toEqual({
      mode: 'result',
      title: '',
      description: '教师已完成批改，本页展示自动评分与人工评分的完整结果。',
    })
  })

  it('成绩已公开但未结案时不猜测仍有人工阅卷', () => {
    expect(resolveExamResultStatus({
      resultAvailable: true,
      submissionStatus: EXAM_SUBMISSION_STATUS.SUBMITTED,
      hasManualGrading: false,
    })).toEqual({
      mode: 'result',
      title: '',
      description: '系统已记录你的答卷，成绩与评语已按考试设置公开。',
    })
  })

  it.each([EXAM_SUBMISSION_STATUS.SUBMITTED, EXAM_SUBMISSION_STATUS.AUTO_SUBMITTED])(
    '%s 含主观题时明确阅卷中',
    submissionStatus => {
      expect(resolveExamResultStatus({
        resultAvailable: false,
        submissionStatus,
        hasManualGrading: true,
      })).toEqual({
        mode: 'grading',
        title: '主观题阅卷中，成绩暂不公开',
        description: HIDDEN_DESCRIPTION,
      })
    },
  )

  it.each([EXAM_SUBMISSION_STATUS.SUBMITTED, EXAM_SUBMISSION_STATUS.AUTO_SUBMITTED])(
    '%s 纯客观卷不再显示主观题阅卷中',
    submissionStatus => {
      expect(resolveExamResultStatus({
        resultAvailable: false,
        submissionStatus,
        hasManualGrading: false,
      })).toEqual({
        mode: 'grading',
        title: '客观题判分已完成，答卷待教师复核结案；成绩仍按考试设置公开',
        description: HIDDEN_DESCRIPTION,
      })
    },
  )

  it('已结案且考试结束后公开时，结束前显示明确等待原因', () => {
    expect(resolveExamResultStatus({
      resultAvailable: false,
      submissionStatus: EXAM_SUBMISSION_STATUS.GRADED,
      scoreVisibilityMode: SCORE_VISIBILITY_MODE.AFTER_DEADLINE,
      endAt: END_AT,
      now: '2026-12-05T09:59:59+08:00',
    })).toEqual({
      mode: 'pending',
      title: '阅卷已完成，成绩将在考试结束后公开',
      description: HIDDEN_DESCRIPTION,
    })
  })

  it.each(['2026-12-05T10:00:00+08:00', '2026-12-05T10:00:01+08:00'])(
    'now=%s 不自行推断考试结束后应公开',
    now => {
      expect(resolveExamResultStatus({
        resultAvailable: false,
        submissionStatus: EXAM_SUBMISSION_STATUS.GRADED,
        scoreVisibilityMode: SCORE_VISIBILITY_MODE.AFTER_DEADLINE,
        endAt: END_AT,
        now,
      })).toEqual({
        mode: 'pending',
        title: '答卷已记录，成绩和评语尚未开放，请等待教师确认',
        description: HIDDEN_DESCRIPTION,
      })
    },
  )

  it('已结案且人工发布时显示待教师发布', () => {
    expect(resolveExamResultStatus({
      resultAvailable: false,
      submissionStatus: EXAM_SUBMISSION_STATUS.GRADED,
      scoreVisibilityMode: SCORE_VISIBILITY_MODE.MANUAL_RELEASE,
    })).toEqual({
      mode: 'pending',
      title: '阅卷已完成，成绩待教师发布',
      description: HIDDEN_DESCRIPTION,
    })
  })

  it('其他未公开状态使用统一兜底且不读取分数或答案', () => {
    expect(resolveExamResultStatus({
      resultAvailable: false,
      submissionStatus: EXAM_SUBMISSION_STATUS.IN_PROGRESS,
    })).toEqual({
      mode: 'pending',
      title: '答卷已记录，成绩和评语尚未开放，请等待教师确认',
      description: HIDDEN_DESCRIPTION,
    })
  })
})
