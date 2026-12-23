import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = (relative: string): string =>
  readFileSync(new URL(relative, import.meta.url), 'utf8')

const hasToolbarSkeleton = (code: string): boolean =>
  code.includes('<AppFilterToolbar') || code.includes('class="toolbar-row"')

const hasSearchSkeleton = (code: string): boolean =>
  code.includes('<AppFilterToolbar') || code.includes('app-search-field')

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

const aSkeletonPages = [
  '../student/Labs.vue',
  '../student/Homeworks.vue',
  '../student/exams/List.vue',
  '../student/Materials.vue',
  '../student/Surveys.vue',
  '../teacher/components/HomeworkListPanel.vue',
  '../teacher/components/LabListPanel.vue',
  '../teacher/components/ExamListPanel.vue',
  '../teacher/Surveys.vue',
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
    expect(css).toContain('.toolbar-row {')
    expect(css).toContain('.toolbar-search.app-search-field {')
    expect(css).toContain('.toolbar-search .material-symbols-outlined {')
    expect(css).toContain('.app-search-field {\n  flex: 2 1 240px;\n  min-width: var(--size-240);\n  width: auto;')
    expect(css).toContain('.app-filter-field,\n.app-filter-field--md,\n.app-filter-field--wide {\n  flex: 1 1 140px;\n  min-width: var(--size-140);\n  width: auto;\n}')
    expect(css).not.toContain('width: 260px;')
    expect(css).toContain('@media (max-width: 768px)')
  })

  it('9 个自定义搜索页统一 A 骨架，B/C 自绘类不残留', () => {
    for (const page of customSearchPages) {
      const code = source(page)
      expect(hasSearchSkeleton(code), page).toBe(true)
      expect(code, page).toContain('app-filter-field')
      expect(code, page).not.toContain('flex: 0 0 260px;')
      expect(code, page).not.toContain('width: 140px;')
      expect(code, page).not.toContain('min-width: 280px')
    }

    for (const page of aSkeletonPages) {
      const code = source(page)
      expect(hasToolbarSkeleton(code), page).toBe(true)
      expect(hasSearchSkeleton(code), page).toBe(true)
      expect(code, page).not.toContain('class="toolbar-filters"')
      expect(code, page).not.toContain('workbench-toolbar__main')
      expect(code, page).not.toContain('workbench-toolbar__search')
      expect(code, page).not.toContain('workbench-toolbar__filters')
      expect(code, page).not.toMatch(/\.toolbar-search\s*\{/)
      expect(code, page).not.toMatch(/\.toolbar-filters\s*\{/)
      expect(code, page).not.toMatch(/\.workbench-filter\s*\{/)
    }

    const shell = source('../teacher/components/workbench/WorkbenchShell.vue')
    expect(shell).toContain('<AppToolbarCard')
    expect(shell).not.toContain('class="workbench-toolbar"')
    const workbenchCss = source('../teacher/components/workbench/workbench.css')
    expect(workbenchCss).not.toContain('.workbench-filter')
    expect(workbenchCss).not.toContain('.workbench-toolbar__main')
    expect(workbenchCss).not.toContain('.workbench-toolbar__search')
    expect(workbenchCss).not.toContain('.workbench-toolbar__filters')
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
