import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = (relative: string): string => readFileSync(new URL(relative, import.meta.url), 'utf8')

const labs = () => source('../Labs.vue')
const homeworks = () => source('../Homeworks.vue')
const exams = () => source('../exams/List.vue')
const pages = () => [labs(), homeworks(), exams()]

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

  it('工具条统一搜索 260px、下拉 140px、间距 12px，并提供清空筛选', () => {
    for (const page of pages()) {
      expect(page).toContain('AppToolbarCard')
      expect(page).toContain('flex: 0 0 260px')
      expect(page).toContain('width: 260px')
      expect(page).toContain('width: 140px')
      expect(page).toContain('resetFilters')
      expect(page).toContain('清空筛选')
    }
    expect(labs()).toContain('@click="resetFilters"')
    expect(homeworks()).toContain('@click="resetFilters"')
    expect(exams()).toContain('@click="resetFilters"')
    for (const page of pages()) {
      expect(page).toContain('gap: 12px')
    }
  })

  it('三域卡片统一双行骨架、12px 14px padding、8px 行距和 10px 卡距', () => {
    for (const page of pages()) {
      expect(page).toContain('article')
      expect(page).toContain('app-task-card')
      expect(page).toContain('app-task-meta-grid')
      expect(page).toContain('padding: 12px 14px')
      expect(page).toContain('gap: 8px')
    }
    expect(labs()).toContain('gap: 10px')
    expect(homeworks()).toContain('gap: 10px')
    expect(exams()).toContain('gap: 10px')
    expect(labs()).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))')
    expect(homeworks()).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))')
    expect(exams()).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))')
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

  it('响应式采用 1023 与 768 两个断点，≤768 首行主区与按钮纵向堆叠', () => {
    for (const page of pages()) {
      expect(page).toContain('@media (max-width: 1024px)')
      expect(page).toContain('@media (max-width: 768px)')
      expect(page).not.toContain('@media (max-width: 1280px)')
    }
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
