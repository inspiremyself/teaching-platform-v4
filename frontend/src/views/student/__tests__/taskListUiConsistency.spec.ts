import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = (relative: string): string => readFileSync(new URL(relative, import.meta.url), 'utf8')

const labs = () => source('../Labs.vue')
const homeworks = () => source('../Homeworks.vue')
const exams = () => source('../exams/List.vue')
const pages = () => [labs(), homeworks(), exams()]
const materials = () => source('../Materials.vue')
const scoresPanel = () => source('../components/ScoresPanel.vue')
const dashboard = () => source('../Dashboard.vue')
const surveys = () => source('../Surveys.vue')
const filterPages = () => [...pages(), materials(), surveys()]

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const cssRuleBlocks = (page: string, selectors: string[]): string[] => {
  const styleStart = page.indexOf('<style scoped>')
  if (styleStart < 0) return []
  const styleEnd = page.indexOf('</style>', styleStart)
  const style = page.slice(styleStart, styleEnd < 0 ? undefined : styleEnd)
  const blocks: string[] = []
  for (const selector of selectors) {
    const pattern = new RegExp(`${escapeRegExp(selector)}(?![\\w-])`, 'g')
    let match: RegExpExecArray | null
    while ((match = pattern.exec(style))) {
      const open = style.indexOf('{', match.index)
      if (open < 0) break
      const closeBeforeOpen = style.indexOf('}', match.index)
      if (closeBeforeOpen >= 0 && closeBeforeOpen < open) {
        pattern.lastIndex = match.index + selector.length
        continue
      }
      let depth = 0
      let end = open
      for (; end < style.length; end += 1) {
        if (style[end] === '{') depth += 1
        if (style[end] === '}') {
          depth -= 1
          if (depth === 0) break
        }
      }
      blocks.push(style.slice(open + 1, end))
      pattern.lastIndex = end + 1
    }
  }
  return blocks
}

const mediaBlock = (page: string, width: number): string => {
  const marker = `@media (max-width: ${width}px) {`
  const start = page.indexOf(marker)
  if (start < 0) return ''
  let depth = 0
  for (let index = page.indexOf('{', start); index < page.length; index += 1) {
    if (page[index] === '{') depth += 1
    if (page[index] === '}') {
      depth -= 1
      if (depth === 0) return page.slice(start, index + 1)
    }
  }
  return ''
}

describe('学生端列表页四段式 UI 一致性', () => {
  it('页头仅保留标题、任务总数与进行中两枚共享统计胶囊', () => {
    for (const page of pages()) {
      expect(page.match(/class="workbench-meta__item/g) ?? []).toHaveLength(2)
      expect(page).not.toContain('AppMetaChip')
      expect(page).toContain('任务总数')
      expect(page).toContain('进行中')
    }
    expect(labs()).toContain('p.total.value')
    expect(homeworks()).toContain('p.total.value')
    expect(exams()).toContain('p.total.value')
    expect(labs()).not.toContain('activeFilterLabel')
    expect(homeworks()).not.toContain('即将截止')
    expect(homeworks()).not.toContain('已提交/批改')
    expect(exams()).not.toContain('student-exams-meta')
    expect(exams()).not.toContain('activeFilterLabel')
    for (const page of [labs(), homeworks(), exams()]) {
      const topEnd = page.indexOf('</div>\n        <div class="workbench-meta">')
      const metaStart = page.indexOf('<div class="workbench-meta">')
      expect(topEnd, '统计胶囊须在 __top 之后').toBeGreaterThan(-1)
      expect(metaStart).toBeGreaterThan(topEnd)
    }
  })

  it('页头去渐变与裸 padding，五页外层 gap 统一 token', () => {
    const exactBlock = (page: string, selector: string): string => {
      const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const found = page.match(new RegExp(`(^|\\n)\\s*${escaped}\\s*\\{([^}]*)\\}`))
      expect(found, selector).not.toBeNull()
      return found?.[2] ?? ''
    }
    const cases: Array<[() => string, string]> = [
      [labs, '.student-labs-page'],
      [homeworks, '.student-homeworks-page'],
      [exams, '.student-exams-page'],
      [materials, '.student-materials-page'],
    ]
    for (const [pageOf, selector] of cases) {
      expect(exactBlock(pageOf(), selector)).toContain('gap: var(--space-4);')
    }
    const headerSelectors = ['.labs-header-card', '.student-homeworks-header', '.student-exams-header']
    for (const page of pages()) {
      for (const block of cssRuleBlocks(page, headerSelectors)) {
        expect(block).not.toContain('linear-gradient')
        expect(block).not.toContain('padding: 10px 12px 6px')
      }
      expect(page).not.toContain('max-width: 460px')
    }
  })

  it('工具条统一共享 A 骨架与筛选控件类，不再写页面级固定筛选宽度', () => {
    const layout = source('../../../assets/layout.css')
    for (const page of filterPages()) {
      const hasSharedToolbar = page.includes('<AppFilterToolbar')
      expect(hasSharedToolbar || page.includes('class="toolbar-search app-search-field"')).toBe(true)
      expect(page).toContain('app-filter-field')
      expect(hasSharedToolbar || page.includes('class="toolbar-row"')).toBe(true)
      expect(hasSharedToolbar || page.includes('class="toolbar-search app-search-field"')).toBe(true)
      expect(page).not.toContain('class="toolbar-filters"')
      expect(page).not.toMatch(/\.toolbar-search\s*\{/)
      expect(page).not.toMatch(/\.toolbar-filters\s*\{/)
      expect(page).not.toMatch(/\bflex:\s*0 0 260px\b/)
      expect(page).not.toMatch(/\bwidth:\s*260px\b/)
      expect(page).not.toMatch(/\bwidth:\s*140px\b/)
      expect(page).toContain('resetFilters')
      expect(hasSharedToolbar || page.includes('清空筛选')).toBe(true)
      expect((page.match(/class="app-filter-field"/g) ?? []).length).toBe((page.match(/<el-select\b/g) ?? []).length)
    }
    for (const page of pages()) {
      const usesSharedToolbar = page.includes('<AppFilterToolbar')
      expect(usesSharedToolbar || page.includes('AppToolbarCard')).toBe(true)
      expect(page.includes('@click="resetFilters"') || page.includes('@clear="resetFilters"')).toBe(true)
    }
    expect(materials()).toContain('AppToolbarCard')
    expect(materials()).toContain('@click="resetFilters"')
    expect(layout).toMatch(/\.toolbar-row \{[\s\S]*?gap: var\(--space-3\);/)
    expect(layout).toContain('@media (max-width: 768px)')
    expect(layout).not.toContain('width: 260px;')
  })

  it('筛选卡不再叠加页面级卡片阴影', () => {
    const cases: Array<[string, string[]]> = [
      ['../Homeworks.vue', ['.student-toolbar-card']],
      ['../exams/List.vue', ['.exams-toolbar-card']],
      ['../Materials.vue', ['.student-materials-toolbar']],
    ]
    for (const [relative, selectors] of cases) {
      const page = source(relative)
      for (const selector of selectors) {
        expect(page, `${relative} ${selector}`).not.toContain(selector)
      }
      const blocks = cssRuleBlocks(page, selectors)
      for (const block of blocks) {
        expect(block).not.toMatch(/box-shadow:\s*0\s/)
      }
    }
    expect(materials()).toContain('box-shadow: var(--shadow-md)')
  })

  it('标题使用共享折行类并保留全文 title', () => {
    expect(materials()).toContain('<div class="app-table-title-cell" :title="row.title">{{ row.title }}</div>')
    expect(materials()).toContain('<el-button link type="primary" @click="download(row.id, row.fileName)">下载资料</el-button>')
    const scores = scoresPanel()
    expect(scores).toContain('<div class="metric-card__label app-table-title-cell" :title="card.title">{{ card.title }}</div>')
    expect(scores).toContain('<h3 class="app-table-title-cell" :title="section.label">{{ section.label }}</h3>')
    for (const page of pages()) {
      expect(page).toContain('class="app-table-title-cell" :title="row.title"')
    }
    expect(surveys()).toContain('class="app-table-title-cell" :title="row.title"')
  })

  it('问卷列表行仅保留标题，不显示说明与有效期', () => {
    const page = surveys()
    expect(page).not.toContain('row.description')
    expect(page).not.toContain('student-surveys__desc')
    expect(page).not.toContain('student-surveys__period')
    expect(page).not.toContain('有效期：')
    expect(page).not.toContain('student-surveys__list')
    expect(page).not.toContain('student-surveys__item')
    expect(page).toContain('class="app-table-title-cell" :title="row.title"')
    expect(page).toContain('formatDateTime(row.endAt')
    expect(page).toContain('AppStatusTag')
  })

  it('四页列表统一 AppTableCard + el-table + 48px 序号列', () => {
    for (const page of [...pages(), materials(), surveys()]) {
      expect(page).toContain('<AppTableCard')
      expect(page).toContain('<el-table')
      expect(page).toContain('type="index" label="序号" width="48"')
      expect(page).toContain('indexWithPage(')
      expect(page).not.toContain('app-list-head')
      expect(page).not.toContain('class="app-list-index"')
      expect(page).not.toContain('--app-list-columns')
    }
    const exam = exams()
    expect(exam).toContain('<el-table-column label="" min-width="200"')
    expect(exam).toContain('<el-table-column label="状态" min-width="140">')
    expect(exam).toContain('<AppStatusTag')
  })

  it('操作列统一 AppActionCell + link primary + 派生宽度', () => {
    const cases: Array<[() => string, string]> = [
      [labs, 'studentLabList'],
      [homeworks, 'studentHomeworkList'],
      [exams, 'studentExamList'],
      [materials, 'studentMaterials'],
      [surveys, 'studentSurveys'],
    ]
    for (const [pageOf, key] of cases) {
      const page = pageOf()
      expect(page, key).toContain(`ACTION_COLUMN_WIDTHS.${key}`)
      expect(page, key).toContain('<AppActionCell>')
      expect(page, key).toContain('<el-button link type="primary"')
      expect(page, key).not.toContain('<ActionButton')
      expect(page, key).not.toContain('size="roomy"')
    }
  })

  it('列表主操作点击处理逐字保留', () => {
    expect(labs()).toContain('@click="goDetail(row.id)"')
    expect(homeworks()).toContain('@click="goDetail(row.id)"')
    expect(exams()).toContain('@click="handleCardAction(row)"')
    expect(materials()).toContain('@click="download(row.id, row.fileName)"')
    expect(surveys()).toContain('router.push(`/student/surveys/${row.id}`)')
  })

  it('分页统一 AppListPagination 且位于表格卡内', () => {
    for (const page of [...pages(), materials(), surveys()]) {
      expect(page).toContain('<AppListPagination')
      expect(page.indexOf('<AppListPagination')).toBeGreaterThan(page.indexOf('<AppTableCard'))
    }
  })

  it('窄屏不再用手写列模板兜底', () => {
    for (const page of pages()) {
      for (const width of [1024, 768]) {
        expect(mediaBlock(page, width)).not.toContain('--app-list-columns')
      }
    }
  })

  it('状态解析继续走共享语义层且保留真实加载/错误/空态', () => {
    expect(labs()).toContain('resolveStatusPresentation')
    expect(homeworks()).toContain('resolveStatusPresentation')
    expect(exams()).toContain('resolveStatusPresentation')
    for (const page of pages()) {
      expect(page).toContain('v-loading="loading"')
      expect(page).toContain('loadError')
      expect(page).toMatch(/AppEmptyState|AppErrorState/)
      expect(page).toContain('empty-text=')
    }
    for (const label of ['继续考试', '开始考试', '查看结果', '暂不可用']) {
      expect(exams()).toContain(label)
    }
    expect(exams()).not.toContain('查看进度')
    expect(exams()).toContain(':disabled="actionText(row) === \'暂不可用\'"')
    expect(labs()).toContain("return '查看结果'")
    expect(homeworks()).toContain('>查看详情</el-button>')
    expect(surveys()).toContain("? '填写' : '查看详情'")
  })

  it('ScoresPanel / Dashboard 汇总页保留非列表块与豁免', () => {
    expect(scoresPanel()).toContain('class="scores-card"')
    expect(scoresPanel()).toContain('class="group-section"')
    expect(scoresPanel()).not.toContain('class="app-list-head"')
    expect(scoresPanel()).toContain('<AppTableCard')
    expect(dashboard()).toContain('class="app-custom-button student-task-card"')
    expect(dashboard()).toContain('.task-stack .el-button + .el-button')
    expect(dashboard()).toContain('margin-left: 0;')
    expect(dashboard()).toContain('<AppTableCard')
    expect(dashboard()).not.toContain('sticky-page-header')
  })

  it('教师端考试主操作文案与新/创建口径一致', () => {
    const panel = source('../../teacher/components/ExamListPanel.vue')
    expect(panel).toContain('<ActionButton label="新建考试" tone="primary"')
  })
})
