import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = (relative: string): string =>
  readFileSync(new URL(relative, import.meta.url), 'utf8')

const listPages = [
  '../student/Labs.vue',
  '../student/Homeworks.vue',
  '../student/exams/List.vue',
  '../student/Materials.vue',
  '../teacher/Questions.vue',
  '../teacher/Materials.vue',
  '../teacher/components/HomeworkListPanel.vue',
  '../teacher/components/LabListPanel.vue',
  '../teacher/components/ExamListPanel.vue',
  '../admin/Schools.vue',
  '../admin/Teachers.vue',
  '../admin/Students.vue',
  '../admin/Classes.vue',
  '../admin/Subjects.vue',
  '../admin/AuditLogs.vue',
  '../student/Surveys.vue',
]

const customSearchPages = listPages.slice(0, 9)

const workbenchFilterPages = [
  '../teacher/components/HomeworkListPanel.vue',
  '../teacher/components/LabListPanel.vue',
  '../teacher/components/ExamListPanel.vue',
]

const countedPages = [
  '../student/Labs.vue',
  '../student/Homeworks.vue',
  '../student/exams/List.vue',
  '../student/Materials.vue',
  '../teacher/Materials.vue',
  '../student/Surveys.vue',
]

describe('筛选区统一与滚动露出修复', () => {
  it('sticky 块上方 12px 间隙被同色背景遮挡，且不新增 sticky 声明', () => {
    const css = source('../../assets/global.css')
    expect(css).toMatch(/\.sticky-page-header::before \{[\s\S]*?position: absolute;[\s\S]*?top: calc\(-1 \* var\(--space-3\)\);[\s\S]*?height: var\(--space-3\);[\s\S]*?background: var\(--color-bg-app\);/)
    expect(css.match(/position: sticky/g) ?? []).toHaveLength(1)
    expect(css.match(/\.sticky-page-header \{/g) ?? []).toHaveLength(2)
  })

  it('校管 6 页共享弹性搜索框与下拉框', () => {
    const css = source('../../assets/layout.css')
    expect(css).toContain('.app-search-field {\n  flex: 2 1 240px;\n  min-width: 240px;\n  width: auto;')
    expect(css).toContain('.app-filter-field,\n.app-filter-field--md,\n.app-filter-field--wide {\n  flex: 1 1 140px;\n  min-width: 140px;\n  width: auto;\n}')
    expect(css).not.toContain('width: 260px;')
  })

  it('9 个自定义搜索页统一共享筛选类', () => {
    for (const page of customSearchPages) {
      const code = source(page)
      const filterClass = workbenchFilterPages.includes(page) ? 'workbench-filter' : 'app-filter-field'
      expect(code, page).toContain('app-search-field')
      expect(code, page).toContain(filterClass)
      expect(code, page).not.toContain('flex: 0 0 260px;')
      expect(code, page).not.toContain('width: 140px;')
      expect(code, page).not.toContain('min-width: 280px')
    }

    const global = source('../../assets/global.css')
    expect(global).toContain('.workbench-filter {\n  display: flex;\n  flex: 1 1 140px;')
    expect(global).toContain('.workbench-filter .el-select {\n  width: 100%;\n}')
  })

  it('筛选区不再显示结果条数，分页器仍显示总数', () => {
    for (const page of countedPages) {
      expect(source(page), page).not.toContain('共 {{ p.total.value }}')
      expect(source(page), page).not.toContain('共 {{ total }}')
    }
    const pager = source('../../components/ui/AppListPagination.vue')
    expect(pager).toContain("'total, sizes, prev, pager, next, jumper'")
    expect(pager).toContain("'prev, pager, next'")
    expect(pager).toContain('pager-count')
    expect(pager).toContain('compact')
  })

  it('四域六个主队列页分页统一启用 compact 窄态', () => {
    const queuePages = [
      '../teacher/exams/Results.vue',
      '../teacher/HomeworkSubmissions.vue',
      '../teacher/LabGradingWorkspace.vue',
      '../teacher/LabReportDetail.vue',
      '../teacher/LabReportBatchGrade.vue',
      '../teacher/components/survey/SurveyResponseWorkspacePanel.vue',
    ]
    for (const page of queuePages) {
      const markup = source(page)
      expect(markup, page).toMatch(/<AppListPagination\s+compact/)
    }
  })

  it('浏览面板无筛选按钮，改为下拉即时筛选', () => {
    const browse = source('../teacher/components/ContentBrowsePanel.vue')
    expect(browse).not.toContain('>筛选<')
    expect((browse.match(/@change="onSearch"/g) ?? []).length).toBeGreaterThanOrEqual(4)
    expect(browse).toContain('await onSearch()')
  })

  it('16 页 sticky 包裹层不回退', () => {
    for (const page of listPages.filter(item => !workbenchFilterPages.includes(item))) {
      expect(source(page), page).toMatch(/sticky-page-head(?!er)/)
    }
    expect(source('../teacher/components/workbench/WorkbenchShell.vue')).toMatch(/sticky-page-head(?!er)/)
    for (const page of workbenchFilterPages) {
      expect(source(page), page).toContain('sticky-header')
    }
  })
})
