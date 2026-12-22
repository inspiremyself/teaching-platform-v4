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
    expect(css).toContain('.sticky-page-head {\n  display: flex;\n  flex-direction: column;\n  gap: var(--space-4);')
    expect(css).toMatch(/\.sticky-page-header::before \{[\s\S]*?top: calc\(-1 \* var\(--space-3\)\);[\s\S]*?background: var\(--color-bg-app\);/)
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
    expect(results).toContain('class="sticky-page-head sticky-page-header"')
    expect(results).toContain('<h1>{{ detail.studentName }}</h1>')
    expect(results).not.toContain('submission-context-card')
    expect(results).not.toContain('position: sticky')

    expect(source('../teacher/LabReportDetail.vue')).toContain('detail-summary-grid sticky-page-header')
    expect(source('../teacher/HomeworkSubmissions.vue')).toContain('grade-dialog__identity-grid sticky-page-header')
    expect(source('../teacher/LabGradingWorkspace.vue')).toContain('class="sticky-page-head sticky-page-header"')
    expect(source('../teacher/LabReportBatchGrade.vue')).toContain('class="sticky-page-head sticky-page-header"')

    const shell = source('../teacher/components/workbench/WorkbenchShell.vue')
    expect(shell).toContain('withDefaults(')
    expect(shell).toContain('stickyHeader?: boolean')
    expect(shell).toContain(`:class="{ 'sticky-page-header': stickyHeader }"`)
    expect(source('../teacher/LabSubmissionOverview.vue')).toContain('sticky-header')

    expect(source('../teacher/Analysis.vue')).toContain('analysis-header--refactored sticky-page-header')
    expect(source('../teacher/LabBlankRegrade.vue')).toContain('class="sticky-page-head sticky-page-header"')
    expect(source('../teacher/LabBlankRegradeBatch.vue')).toContain('class="sticky-page-head sticky-page-header"')

    const report = source('../teacher/LabReportViewPage.vue')
    expect(report).toContain('class="sticky-page-head sticky-page-header"')
    expect(report.indexOf('class="workbench-header__main lab-report-header"')).toBeLessThan(
      report.indexOf('class="lab-report-sheet workbench-panel"'),
    )
  })

  it('8 个自绘页头迁移到 sticky-page-head > workbench-header > workbench-header__main h1', () => {
    const pages: ReadonlyArray<readonly [string, string]> = [
      ['../teacher/LabBlankRegrade.vue', 'blank-regrade-header'],
      ['../teacher/LabBlankRegradeBatch.vue', 'blank-batch-header'],
      ['../teacher/LabReportViewPage.vue', 'lab-report-head'],
      ['../teacher/LabGradingWorkspace.vue', 'lab-context-card'],
      ['../teacher/StudentLabSubmissions.vue', 'student-submissions-header'],
      ['../teacher/LabItemAnswersWall.vue', 'answers-wall-header'],
      ['../teacher/LabReportBatchGrade.vue', 'batch-grade-panel__header'],
      ['../teacher/exams/Results.vue', 'submission-context-card'],
    ]
    for (const [file, oldClass] of pages) {
      const text = source(file)
      expect(text, file).toContain('class="sticky-page-head sticky-page-header"')
      expect(text, file).toContain('class="workbench-header"')
      expect(text, file).toContain('class="workbench-header__main')
      expect(text, file).toMatch(/<h1[^>]*>/)
      expect(text, file).not.toMatch(new RegExp(`\\b${oldClass}\\b`))
      expect(text, file).not.toContain('box-shadow: 0 8px 24px')
    }
  })

  it('校管端 2 页挂载统一类', () => {
    expect(source('../admin/Dashboard.vue')).toContain('workbench-header sticky-page-header')
    expect(source('../admin/School.vue')).toContain('workbench-header sticky-page-header')
  })
})

describe('列表页顶部头与冗余收敛', () => {
  it('学生 4 页页头与筛选框整块固定且考试卡只保留一处状态', () => {
    for (const [file, header] of [
      ['../student/Homeworks.vue', 'student-homeworks-header'],
      ['../student/Labs.vue', 'labs-header-card'],
      ['../student/exams/List.vue', 'student-exams-header'],
      ['../student/Materials.vue', 'student-materials-header'],
    ]) {
      const text = source(file)
      expect(text).toContain('class="sticky-page-head sticky-page-header"')
      expect(text).not.toContain(`${header} sticky-page-header`)
      const toolbarIndex = Math.max(
        text.indexOf('AppToolbarCard'),
        text.indexOf('AppFilterToolbar'),
        text.indexOf('student-materials-toolbar'),
      )
      expect(toolbarIndex).toBeGreaterThan(-1)
      expect(text.indexOf('sticky-page-head')).toBeLessThan(toolbarIndex)
    }
    const exams = source('../student/exams/List.vue')
    expect(exams).not.toContain('exam-inline-hint')
    expect(exams).not.toContain('actionHint(row)')
    expect(exams).not.toContain('当前排序：')
    expect(exams).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))')
    const materials = source('../student/Materials.vue')
    expect(materials.indexOf('student-materials-toolbar')).toBeLessThan(materials.indexOf('student-materials-updates'))
    expect(materials.indexOf('student-materials-updates')).toBeLessThan(materials.indexOf('student-materials-list'))
  })

  it('教师 6 页挂类且 2 个无页头页不新增', () => {
    for (const file of [
      '../teacher/components/HomeworkListPanel.vue',
      '../teacher/components/LabListPanel.vue',
      '../teacher/components/ExamListPanel.vue',
    ]) {
      expect(source(file)).toContain('sticky-header')
    }
    const shell = source('../teacher/components/workbench/WorkbenchShell.vue')
    expect(shell).toContain('class="sticky-page-head" :class="{ \'sticky-page-header\': stickyHeader }"')
    expect(shell).toContain('v-if="$slots.toolbar"')
    for (const [file, header] of [
      ['../teacher/Questions.vue', 'question-header'],
      ['../teacher/Materials.vue', 'materials-header'],
    ]) {
      const text = source(file)
      expect(text).toContain('class="sticky-page-head sticky-page-header"')
      expect(text).not.toContain(`${header} sticky-page-header`)
      const toolbarIndex = Math.max(text.indexOf('AppToolbarCard'), text.indexOf('AppFilterToolbar'))
      expect(toolbarIndex).toBeGreaterThan(-1)
      expect(text.indexOf('sticky-page-head')).toBeLessThan(toolbarIndex)
    }
    expect(source('../teacher/StudentLabSubmissions.vue')).toContain('class="sticky-page-head sticky-page-header"')
    expect(source('../teacher/components/ContentBrowsePanel.vue')).not.toContain('sticky-page-header')
    expect(source('../admin/components/PlatformContentPanel.vue')).not.toContain('sticky-page-header')
  })

  it('校管 6 页挂类且 5 个列表页删除当前页计数', () => {
    for (const file of [
      '../admin/Schools.vue',
      '../admin/Teachers.vue',
      '../admin/Students.vue',
      '../admin/Classes.vue',
      '../admin/Subjects.vue',
      '../admin/AuditLogs.vue',
    ]) {
      const text = source(file)
      expect(text).toContain('class="sticky-page-head sticky-page-header"')
      expect(text).not.toContain('workbench-header sticky-page-header')
      const toolbarIndex = Math.max(text.indexOf('AppToolbarCard'), text.indexOf('AppFilterToolbar'))
      expect(toolbarIndex).toBeGreaterThan(-1)
      expect(text.indexOf('sticky-page-head')).toBeLessThan(toolbarIndex)
    }
    for (const file of [
      '../admin/Schools.vue',
      '../admin/Teachers.vue',
      '../admin/Students.vue',
      '../admin/Classes.vue',
      '../admin/Subjects.vue',
    ]) {
      expect(source(file)).not.toMatch(/<\/strong> 当前页<\/span>/)
    }
    expect(source('../admin/AuditLogs.vue')).not.toContain('本校组织与账号相关操作审计记录')
  })

  it('汇总页只去重：4 页不新增 sticky，3 页保持 sticky', () => {
    expect(source('../student/Dashboard.vue')).not.toContain('sticky-page-header')
    expect(source('../teacher/components/DashboardOverviewPanel.vue')).not.toContain('sticky-page-header')
    expect(source('../student/components/ScoresPanel.vue')).toContain('scores-header sticky-page-header')
    expect(source('../admin/Dashboard.vue')).toContain('workbench-header sticky-page-header')
    expect(source('../admin/School.vue')).toContain('workbench-header sticky-page-header')
    const scores = source('../student/components/ScoresPanel.vue')
    expect(scores.match(/completionRateDisplay/g) ?? []).toHaveLength(2)
    expect(scores).not.toContain('完成进度')
    expect(scores).not.toContain('scores-header__summary')
  })

  it('问卷 6 页使用统一 sticky 与紧凑滚动避让', () => {
    const css = source('../../assets/global.css')
    const tokens = source('../../assets/tokens.css')
    expect(tokens).toContain('--sticky-page-offset: calc(var(--space-5) * 10 + var(--space-7))')
    expect(css).toContain('scroll-padding-top: var(--sticky-page-offset)')
    expect(css).toContain('.survey-compact-sticky .sticky-page-head')

    for (const file of [
      '../teacher/Surveys.vue',
      '../teacher/SurveyEditor.vue',
      '../teacher/SurveyResults.vue',
      '../teacher/SurveyQuestionLibrary.vue',
      '../student/Surveys.vue',
      '../student/SurveyDetail.vue',
    ]) {
      const s = source(file)
      if (file === '../teacher/Surveys.vue') {
        expect(s).toContain('<WorkbenchShell')
        expect(s).toContain('sticky-header')
      } else {
        expect(s).toContain('sticky-page-head sticky-page-header')
        expect(s).toContain('survey-compact-sticky')
      }
    }
  })

  it('7 个排除页不新增 sticky 整块，学生实验提交页已迁共享骨架', () => {
    for (const file of [
      '../teacher/components/ContentBrowsePanel.vue',
      '../admin/components/PlatformContentPanel.vue',
      '../student/Dashboard.vue',
      '../student/components/ScoresPanel.vue',
      '../teacher/components/DashboardOverviewPanel.vue',
      '../admin/Dashboard.vue',
      '../admin/School.vue',
    ]) {
      expect(source(file)).not.toMatch(/sticky-page-head(?!er)/)
    }
    expect(source('../teacher/StudentLabSubmissions.vue')).toContain('class="sticky-page-head sticky-page-header"')
  })
})
