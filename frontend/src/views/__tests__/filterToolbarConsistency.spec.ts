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
]

const customSearchPages = listPages.slice(0, 9)

const countedPages = [
  '../student/Labs.vue',
  '../student/Homeworks.vue',
  '../student/exams/List.vue',
  '../student/Materials.vue',
  '../teacher/Materials.vue',
]

describe('筛选区统一与滚动露出修复', () => {
  it('sticky 块上方 12px 间隙被同色背景遮挡，且不新增 sticky 声明', () => {
    const css = source('../../assets/global.css')
    expect(css).toMatch(/\.sticky-page-header::before \{[\s\S]*?position: absolute;[\s\S]*?top: calc\(-1 \* var\(--space-3\)\);[\s\S]*?height: var\(--space-3\);[\s\S]*?background: var\(--color-bg-app\);/)
    expect(css.match(/position: sticky/g) ?? []).toHaveLength(1)
    expect(css.match(/\.sticky-page-header \{/g) ?? []).toHaveLength(2)
  })

  it('校管 6 页共享搜索 260px / 下拉 140px', () => {
    const css = source('../../assets/layout.css')
    expect(css).toContain('.app-search-field {\n  width: 260px;\n  max-width: none;\n}')
    expect(css).toContain('.app-filter-field {\n  width: 140px;\n}')
  })

  it('9 个自定义搜索页统一 260px 搜索框与 140px 下拉', () => {
    for (const page of customSearchPages) {
      const code = source(page)
      expect(code, page).toMatch(/(flex: 0 0 260px;|width: 260px;)/)
      expect(code, page).toContain('width: 140px;')
      expect(code, page).not.toContain('min-width: 280px')
    }

    const global = source('../../assets/global.css')
    expect(global).toContain('.workbench-toolbar__search {\n  flex: 0 0 260px;')
    expect(global).toContain('.workbench-filter .el-select {\n  width: 140px;\n}')
  })

  it('筛选区不再显示结果条数，分页器仍显示总数', () => {
    for (const page of countedPages) {
      expect(source(page), page).not.toContain('共 {{ p.total.value }}')
    }
    expect(source('../../components/ui/AppListPagination.vue')).toContain(
      'layout="total, sizes, prev, pager, next, jumper"',
    )
  })

  it('浏览面板无筛选按钮，改为下拉即时筛选', () => {
    const browse = source('../teacher/components/ContentBrowsePanel.vue')
    expect(browse).not.toContain('>筛选<')
    expect((browse.match(/@change="onSearch"/g) ?? []).length).toBeGreaterThanOrEqual(4)
    expect(browse).toContain('await onSearch()')
  })

  it('15 页 sticky 包裹层不回退', () => {
    const shellWrappedPages = [
      '../teacher/components/HomeworkListPanel.vue',
      '../teacher/components/LabListPanel.vue',
      '../teacher/components/ExamListPanel.vue',
    ]
    for (const page of listPages.filter(item => !shellWrappedPages.includes(item))) {
      expect(source(page), page).toMatch(/sticky-page-head(?!er)/)
    }
    expect(source('../teacher/components/workbench/WorkbenchShell.vue')).toMatch(/sticky-page-head(?!er)/)
    for (const page of shellWrappedPages) {
      expect(source(page), page).toContain('sticky-header')
    }
  })
})
