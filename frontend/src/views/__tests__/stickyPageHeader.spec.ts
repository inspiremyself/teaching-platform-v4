import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = (relative: string): string =>
  readFileSync(new URL(relative, import.meta.url), 'utf8')

describe('详情页顶部汇总头统一 sticky', () => {
  it('全局只定义一条 sticky 规格', () => {
    const css = source('../../assets/global.css')
    const tokens = source('../../assets/tokens.css')

    expect(css).toContain('.sticky-page-header {')
    expect(css).toContain('@media (min-width: 900px)')
    expect(css).toContain('position: sticky')
    expect(css).toContain('top: var(--space-3)')
    expect(css).toContain('z-index: var(--z-sticky-header)')
    expect(css).toContain('background: var(--color-surface)')
    expect(css).toContain('box-shadow: var(--shadow-md)')
    expect(css.match(/position: sticky/g) ?? []).toHaveLength(1)
    expect(css.match(/\.sticky-page-header \{/g) ?? []).toHaveLength(2)
    expect(tokens).toContain('--z-sticky-header: 10')
  })

  it('学生端 4 页挂载统一类并保留 12-01 间距契约', () => {
    const exam = source('../student/components/ExamAnswerPanel.vue')
    expect(exam).toContain('sticky-page-header intro-sticky-head')
    expect(exam).toContain('taking-header sticky-page-header')
    expect(exam).toContain('sticky-page-header result-sticky-head')
    expect(exam).toContain('class="result-summary-strip"')
    expect(exam).toContain('.result-sticky-head {\n  gap: var(--space-4);')

    const homework = source('../student/components/HomeworkAnswerPanel.vue')
    expect(homework).toContain('class="detail-hero sticky-page-header"')
    expect(homework).not.toContain('detail-hero__body sticky-page-header')

    const lab = source('../student/components/LabStepAnswerPanel.vue')
    expect(lab).toContain('workbench-header sticky-page-header')

    const scores = source('../student/components/ScoresPanel.vue')
    expect(scores).toContain('scores-header sticky-page-header')
  })

  it('教师端 10 页挂载统一类且不回退三栏单滚动归属', () => {
    const workspace = source('../teacher/components/workbench/GradingWorkspace.vue')
    expect(workspace).toContain('workbench-header sticky-page-header')

    const results = source('../teacher/exams/Results.vue')
    expect(results).toContain('submission-context-card sticky-page-header')
    expect(results).not.toContain('position: sticky')

    expect(source('../teacher/LabReportDetail.vue')).toContain('detail-summary-grid sticky-page-header')
    expect(source('../teacher/HomeworkSubmissions.vue')).toContain('grade-dialog__identity-grid sticky-page-header')
    expect(source('../teacher/LabGradingWorkspace.vue')).toContain('lab-context-card sticky-page-header')
    expect(source('../teacher/LabReportBatchGrade.vue')).toContain('batch-grade-panel__header sticky-page-header')

    const shell = source('../teacher/components/workbench/WorkbenchShell.vue')
    expect(shell).toContain('withDefaults(')
    expect(shell).toContain('stickyHeader?: boolean')
    expect(shell).toContain(`:class="{ 'sticky-page-header': stickyHeader }"`)
    expect(source('../teacher/LabSubmissionOverview.vue')).toContain('sticky-header')

    expect(source('../teacher/Analysis.vue')).toContain('analysis-header--refactored sticky-page-header')
    expect(source('../teacher/LabBlankRegrade.vue')).toContain('blank-regrade-header sticky-page-header')
    expect(source('../teacher/LabBlankRegradeBatch.vue')).toContain('blank-batch-header sticky-page-header')

    const report = source('../teacher/LabReportViewPage.vue')
    expect(report).toContain('lab-report-head sticky-page-header')
    expect(report.indexOf('class="lab-report-header"')).toBeLessThan(
      report.indexOf('class="lab-report-sheet workbench-panel"'),
    )
  })

  it('校管端 2 页挂载统一类', () => {
    expect(source('../admin/Dashboard.vue')).toContain('workbench-header sticky-page-header')
    expect(source('../admin/School.vue')).toContain('workbench-header sticky-page-header')
  })
})
