import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { HomeworkQuestionItem } from '@/types/homework'
import { canFinalizeObjectiveHomework, isPureObjectiveHomework } from '../homeworkGradingState'

const question = (id: number, type: string): HomeworkQuestionItem => ({
  id,
  sortOrder: id,
  type,
  stem: `题目 ${id}`,
  score: 10,
})

describe('作业纯客观评分状态', () => {
  it('只有非空且全部已知客观题才属于纯客观', () => {
    expect(isPureObjectiveHomework([question(1, 'SINGLE'), question(2, 'FILL_BLANK')])).toBe(true)
    expect(isPureObjectiveHomework([])).toBe(false)
    expect(isPureObjectiveHomework([question(1, 'SINGLE'), question(2, 'SHORT')])).toBe(false)
    expect(isPureObjectiveHomework([question(1, 'ESSAY')])).toBe(false)
  })

  it('只有 SUBMITTED 历史异常纯客观记录可结案，附件型作业保留总体评分', () => {
    const objective = [question(1, 'SINGLE_CHOICE')]
    expect(canFinalizeObjectiveHomework('SUBMITTED', objective)).toBe(true)
    expect(canFinalizeObjectiveHomework('GRADED', objective)).toBe(false)
    expect(canFinalizeObjectiveHomework('SUBMITTED', [])).toBe(false)
    expect(canFinalizeObjectiveHomework('SUBMITTED', [question(1, 'UNKNOWN')])).toBe(false)
  })

  it('作业与考试页面均以题型守卫逐题编辑和保存入口', () => {
    const homework = readFileSync(new URL('../HomeworkSubmissions.vue', import.meta.url), 'utf-8')
    const exam = readFileSync(new URL('../exams/Results.vue', import.meta.url), 'utf-8')
    expect(homework).toContain('v-if="isManualAnswer(question)"')
    expect(homework).toContain('v-else-if="!isPureObjective"')
    expect(homework).toContain('canFinalizeObjectiveHomework')
    expect(homework).toContain('确认客观题评分并结案')
    expect(exam).toContain('v-else-if="detail?.status !== EXAM_SUBMISSION_STATUS.IN_PROGRESS && !isPureObjective"')
    expect(exam).toContain('canFinalizeObjectiveExam')
    expect(exam).toContain('确认客观题评分并结案')
  })
})
