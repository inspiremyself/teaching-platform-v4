import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = (relative: string): string => readFileSync(new URL(relative, import.meta.url), 'utf8')

const labs = () => source('../Labs.vue')
const homeworks = () => source('../Homeworks.vue')
const exams = () => source('../exams/List.vue')
const pages = () => [labs(), homeworks(), exams()]
const materials = () => source('../Materials.vue')
const scoresPanel = () => source('../components/ScoresPanel.vue')
const filterPages = () => [...pages(), materials()]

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

describe('学生端三域任务列表页 UI 一致性', () => {
  it('页头仅保留标题、任务总数与进行中两枚统计', () => {
    for (const page of pages()) {
      expect(page.match(/<AppMetaChip\b/g) ?? []).toHaveLength(2)
      expect(page).toContain('label="任务总数"')
      expect(page).toContain('label="进行中"')
    }
    expect(labs()).toContain('p.total.value')
    expect(homeworks()).toContain('p.total.value')
    expect(exams()).toContain('p.total.value')
    expect(labs()).not.toContain('activeFilterLabel')
    expect(homeworks()).not.toContain('即将截止')
    expect(homeworks()).not.toContain('已提交/批改')
    expect(exams()).not.toContain('student-exams-meta')
    expect(exams()).not.toContain('activeFilterLabel')
  })

  it('工具条统一共享筛选控件类，不再写页面级固定筛选宽度', () => {
    for (const page of filterPages()) {
      expect(page).toContain('app-search-field')
      expect(page).toContain('app-filter-field')
      expect(page).not.toMatch(/\bflex:\s*0 0 260px\b/)
      expect(page).not.toMatch(/\bwidth:\s*260px\b/)
      expect(page).not.toMatch(/\bwidth:\s*140px\b/)
      expect(page).toContain('resetFilters')
      expect(page).toContain('清空筛选')
      expect(page).toContain('@media (max-width: 768px)')
      expect((page.match(/class="app-filter-field"/g) ?? []).length).toBe((page.match(/<el-select\b/g) ?? []).length)
    }
    for (const page of pages()) {
      expect(page).toContain('AppToolbarCard')
      expect(page).toContain('gap: 12px')
      expect(page).toContain('@click="resetFilters"')
    }
    expect(materials()).toContain('student-materials-toolbar')
    expect(materials()).toContain('@click="resetFilters"')
  })

  it('筛选卡与任务卡不再叠加页面级卡片阴影', () => {
    const cases: Array<[string, string[]]> = [
      ['../Labs.vue', ['.student-lab-card']],
      ['../Homeworks.vue', ['.student-toolbar-card', '.student-homework-card']],
      ['../exams/List.vue', ['.exams-toolbar-card', '.exam-card']],
      ['../Materials.vue', ['.student-materials-toolbar', '.material-row-card']],
    ]
    for (const [relative, selectors] of cases) {
      const blocks = cssRuleBlocks(source(relative), selectors)
      expect(blocks.length).toBeGreaterThan(0)
      for (const block of blocks) {
        expect(block).not.toMatch(/box-shadow:\s*0\s/)
      }
    }
    expect(materials()).toContain('box-shadow: var(--shadow-md)')
  })

  it('非 R2 自定义条目行标题使用共享折行类并保留全文 title', () => {
    const materialsPage = materials()
    expect(materialsPage).toContain('<h3 class="app-table-title-cell" :title="row.title">{{ row.title }}</h3>')
    expect(materialsPage).toContain('class="material-row-card__actions app-action-cell"')
    const scores = scoresPanel()
    const fragments = [
      '<div class="metric-card__label app-table-title-cell" :title="card.title">{{ card.title }}</div>',
      '<h3 class="app-table-title-cell" :title="section.label">{{ section.label }}</h3>',
      '<h4 class="app-table-title-cell" :title="record.businessName">{{ record.businessName }}</h4>',
      '<strong class="app-table-title-cell" :title="record.businessName">{{ record.businessName }}</strong>',
      '<h3 class="app-table-title-cell" :title="record.businessName">{{ record.businessName }}</h3>',
      '<h3 class="app-table-title-cell" :title="feedbackNotes[0]?.title">{{ feedbackNotes[0]?.title }}</h3>',
      '<strong class="app-table-title-cell" :title="item.title">{{ item.title }}</strong>',
    ]
    for (const fragment of fragments) {
      expect(scores).toContain(fragment)
    }
    for (const page of pages()) {
      expect(page).not.toContain('app-table-title-cell')
    }
  })

  it('考试列表补轻量表头并收窄标题列，且不扩散到实验/作业', () => {
    const exam = exams()
    expect(exam).toContain('class="exam-list-head"')
    expect(exam).toContain('aria-hidden="true"')
    for (const label of ['考试任务', '状态', '操作']) {
      expect(exam).toContain(`<span>${label}</span>`)
    }
    expect(exam).toContain('grid-template-columns: minmax(0, 60%) minmax(0, 1fr) 104px 240px')
    expect(exam).toContain('.exam-card__head > .exam-card__title-wrap {')
    expect(exam).toContain('.exam-card__head > .app-status-tag {')
    expect(exam).toContain('.exam-card__head > .el-button {')
    expect(mediaBlock(exam, 768)).toMatch(/\.exam-list-head\s*\{\s*display:\s*none;\s*\}/)
    expect(mediaBlock(exam, 768)).toContain('grid-template-columns: minmax(0, 1fr) auto auto')
    expect(mediaBlock(exam, 768)).toContain('grid-column: auto')
    expect(labs()).not.toContain('exam-list-head')
    expect(homeworks()).not.toContain('exam-list-head')
  })

  it('三域卡片统一单行骨架、12px 14px padding、8px 行距和 10px 卡距', () => {
    for (const page of pages()) {
      expect(page).toContain('article')
      expect(page).toContain('app-task-card')
      expect(page).not.toContain('app-task-meta-grid')
      expect(page).toContain(':title="row.title"')
      expect(page).toContain('padding: 12px 14px')
      expect(page).toContain('gap: 8px')
    }
    expect(labs()).toContain('gap: 10px')
    expect(homeworks()).toContain('gap: 10px')
    expect(exams()).toContain('gap: 10px')
    expect(labs()).not.toContain('student-lab-card__meta-grid')
    expect(homeworks()).not.toContain('student-homework-card__info-row')
    expect(exams()).not.toContain('exam-card__info-row')
    expect(labs()).not.toContain('{{ row.description || progressText(row) }}')
    expect(homeworks()).not.toContain('student-homework-card__desc')
    expect(exams()).not.toContain('{{ mergedStatusLabel(row) }} · {{ availabilityHint(row) }}')
    expect(exams()).toContain('<AppStatusTag')
  })

  it('主按钮位于首行，不再保留独立底部按钮行或第三行', () => {
    expect(labs()).toContain('@click="goDetail(row.id)"')
    expect(homeworks()).toContain('@click="goDetail(row.id)"')
    expect(exams()).toContain('@click="handleCardAction(row)"')
    expect(labs()).not.toContain('student-lab-card__side')
    expect(homeworks()).not.toContain('student-homework-card__cta')
    expect(exams()).not.toContain('exam-card__footer')
  })

  it('单行规格下按钮始终与标题同行，768px 仅恢复考试卡片列模板', () => {
    const pagesWithCards = pages()
    const cardButtonRules = [
      '.student-lab-card__row .el-button',
      '.student-homework-card__head .el-button',
      '.exam-card__head .el-button',
    ]
    const cardHeadSelectors = [
      '.student-lab-card__row',
      '.student-homework-card__head',
      '.exam-card__head',
    ]

    pagesWithCards.forEach((page, index) => {
      expect(page).not.toContain(cardButtonRules[index])
      expect(page).toContain('@media (max-width: 768px)')
      expect(page).not.toContain('@media (max-width: 1280px)')
      for (const width of [1024, 768]) {
        if (index === 2 && width === 768) {
          expect(mediaBlock(page, width)).toContain(cardHeadSelectors[index])
        } else {
          expect(mediaBlock(page, width)).not.toContain(cardHeadSelectors[index])
        }
      }
    })
  })

  it('状态解析继续走共享语义层且保留真实加载/错误/空态', () => {
    expect(labs()).toContain('resolveStatusPresentation')
    expect(homeworks()).toContain('resolveStatusPresentation')
    expect(exams()).toContain('resolveStatusPresentation')
    for (const page of pages()) {
      expect(page).toContain('v-loading="loading"')
      expect(page).toContain('loadError')
      expect(page).toContain('AppEmptyState')
    }
    for (const label of ['继续考试', '开始考试', '查看进度', '查看结果', '暂不可用']) {
      expect(exams()).toContain(label)
    }
  })

  it('教师端考试主操作文案与新/创建口径一致', () => {
    const panel = source('../../teacher/components/ExamListPanel.vue')
    expect(panel).toContain('<ActionButton label="新建考试" tone="primary"')
  })
})
