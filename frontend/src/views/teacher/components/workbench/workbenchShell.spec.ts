import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = (relative: string): string =>
  readFileSync(new URL(relative, import.meta.url), 'utf8')

describe('workbench shell adoption', () => {
  const shellPages = [
    '../ExamListPanel.vue',
    '../HomeworkListPanel.vue',
    '../LabListPanel.vue',
    '../../LabSubmissionOverview.vue',
  ]
  const gradingPages = [
    '../../exams/Results.vue',
    '../../HomeworkSubmissions.vue',
    '../../LabReportDetail.vue',
    '../../LabReportBatchGrade.vue',
    '../../LabGradingWorkspace.vue',
  ]

  it.each(shellPages)('%s uses WorkbenchShell', path => {
    expect(source(path)).toContain('WorkbenchShell')
  })

  it.each(gradingPages)('%s uses GradingWorkspace', path => {
    expect(source(path)).toContain('GradingWorkspace')
  })

  it.each(shellPages.slice(0, 3))('%s uses TaskEditorDialog', path => {
    expect(source(path)).toContain('TaskEditorDialog')
  })

  it.each(shellPages.slice(0, 3))('%s renders AssignmentTargetSelector', path => {
    expect(source(path)).toContain('AssignmentTargetSelector')
  })

  it('布置目标选择器使用受控 props/emits 并复用 AppEmptyState', () => {
    const selector = source('./AssignmentTargetSelector.vue')
    expect(selector).toContain('classId: number | null')
    expect(selector).toContain('targetType: AssignmentTargetType')
    expect(selector).toContain('studentIds: number[]')
    expect(selector).toContain('students: ClassStudentOption[]')
    expect(selector).toContain("'update:targetType'")
    expect(selector).toContain("'update:studentIds'")
    expect(selector).toContain('retry: []')
    expect(selector).toContain('AppEmptyState')
  })

  it('removes card-row and quick-grade markup from the unified pages', () => {
    expect(source('../HomeworkListPanel.vue')).not.toContain('class="homework-row"')
    expect(source('../LabListPanel.vue')).not.toContain('class="lab-row"')
    expect(source('../../HomeworkSubmissions.vue')).not.toContain('class="quick-grade-card"')
  })

  it('keeps the exam draft port and grade payload chain', () => {
    const results = source('../../exams/Results.vue')
    expect(results).toContain('examDraftPort')
    expect(results).toContain('buildGradePayload')
  })

  it('does not pull workbench.css into global.css', () => {
    const global = readFileSync(new URL('../../../../assets/global.css', import.meta.url), 'utf8')
    expect(global).not.toContain('workbench.css')
  })

  it('locks grading workspace height and scrolls each column independently', () => {
    const shell = source('./GradingWorkspace.vue')
    expect(shell).toContain('workbench-page--locked')
    const css = source('./workbench.css')
    expect(css).toContain('.grading-workspace .grading-layout')
    expect(css).toContain('align-items: stretch')
    expect(css).toContain('overflow-y: auto')
    expect(css).toContain('grid-template-rows: minmax(0, 1fr) auto')
  })

  it('keeps a single scroll owner in the grading queue and clears sticky cards', () => {
    const css = source('./workbench.css')
    expect(css).toContain('.grading-workspace .submission-queue__list')
    expect(css).toContain('max-height: none')
    const results = source('../../exams/Results.vue')
    expect(results).not.toContain('position: sticky')
  })
})
