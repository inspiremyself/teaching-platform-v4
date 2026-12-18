import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = (relative: string): string => readFileSync(new URL(relative, import.meta.url), 'utf8')

const tableFiles = [
  '../student/exams/List.vue',
  '../student/Homeworks.vue',
  '../student/Labs.vue',
  '../student/Materials.vue',
  '../student/components/ScoresPanel.vue',
  '../teacher/Materials.vue',
  '../teacher/Questions.vue',
  '../teacher/components/ExamListPanel.vue',
  '../teacher/components/LabListPanel.vue',
  '../teacher/components/HomeworkListPanel.vue',
  '../teacher/components/ContentBrowsePanel.vue',
  '../teacher/LabSubmissionOverview.vue',
  '../teacher/LabBlankRegrade.vue',
  '../teacher/LabBlankRegradeBatch.vue',
  '../teacher/LabReportBatchGrade.vue',
  '../teacher/StudentLabSubmissions.vue',
  '../teacher/HomeworkSubmissions.vue',
  '../teacher/exams/Results.vue',
  '../teacher/components/LabStepEditorPanel.vue',
  '../teacher/components/ParticipationPanel.vue',
  '../teacher/components/workbench/SubmissionQueue.vue',
  '../../views/admin/AuditLogs.vue',
  '../../views/admin/Classes.vue',
  '../../views/admin/Schools.vue',
  '../../views/admin/Students.vue',
  '../../views/admin/Subjects.vue',
  '../../views/admin/Teachers.vue',
  '../../views/admin/components/PlatformContentPanel.vue',
  '../../components/question-config/QuestionPickerDialog.vue',
  '../../components/question-config/QuestionImportSpecPanel.vue',
  '../../components/question-config/QuestionConfigList.vue',
]

const delegatedFiles = [
  '../teacher/HomeworkSubmissions.vue',
  '../teacher/exams/Results.vue',
]

const statusColumns: Array<[string, string]> = [
  ['../teacher/components/ExamListPanel.vue', 'label="状态" min-width="140"'],
  ['../teacher/components/LabListPanel.vue', 'label="状态" min-width="140"'],
  ['../teacher/components/HomeworkListPanel.vue', 'label="状态" min-width="140"'],
  ['../teacher/Questions.vue', 'label="校验状态" min-width="140"'],
  ['../teacher/LabSubmissionOverview.vue', 'label="提交状态" min-width="140"'],
  ['../teacher/LabSubmissionOverview.vue', 'label="风险" min-width="140"'],
  ['../teacher/LabBlankRegrade.vue', 'label="当前判对" min-width="140"'],
  ['../teacher/components/ParticipationPanel.vue', 'label="参与状态" min-width="140"'],
  ['../teacher/components/ParticipationPanel.vue', 'label="完成情况" min-width="140"'],
  ['../../views/admin/Subjects.vue', 'label="状态" min-width="140"'],
  ['../../views/admin/Teachers.vue', 'label="状态" min-width="140"'],
  ['../../views/admin/Schools.vue', 'label="状态" min-width="140"'],
  ['../../views/admin/Students.vue', 'label="状态" min-width="140"'],
  ['../../views/admin/Classes.vue', 'label="状态" min-width="140"'],
  ['../../views/admin/components/PlatformContentPanel.vue', 'label="状态" min-width="140"'],
  ['../../components/question-config/QuestionImportSpecPanel.vue', 'label="必填" min-width="140"'],
]

const actionColumns: Array<[string, string[]]> = [
  ['../teacher/Questions.vue', ['320']],
  ['../teacher/components/ExamListPanel.vue', ['320']],
  ['../teacher/components/LabListPanel.vue', ['440']],
  ['../teacher/components/HomeworkListPanel.vue', ['320']],
  ['../teacher/LabSubmissionOverview.vue', ['220']],
  ['../teacher/LabBlankRegradeBatch.vue', ['320']],
  ['../teacher/LabReportBatchGrade.vue', ['320']],
  ['../teacher/components/ParticipationPanel.vue', ['120']],
  ['../../views/admin/Classes.vue', ['320']],
  ['../../views/admin/Schools.vue', ['120']],
  ['../../views/admin/Students.vue', ['320']],
  ['../../views/admin/Subjects.vue', ['220']],
  ['../../views/admin/Teachers.vue', ['220']],
  ['../../views/admin/components/PlatformContentPanel.vue', ['120', '120', '440', '120']],
]

describe('全站列表表头 / 序号列 / 列宽规格', () => {
  it('31 个文件均具备列名行与序号列（委托 SubmissionQueue 的两页除外）', () => {
    for (const relative of tableFiles) {
      const content = source(relative)
      if (delegatedFiles.includes(relative)) {
        expect(content, relative).toContain('<SubmissionQueue')
        continue
      }
      const hasTableIndex = content.includes('type="index"') && content.includes('label="序号"')
      const hasManualHead = content.includes('app-list-head') && content.includes('app-list-index')
      expect(hasTableIndex || hasManualHead, relative).toBe(true)
    }
  })

  it('序号列按分页偏移计算或明确使用无分页序号', () => {
    const withPage = tableFiles.filter((relative) => source(relative).includes('indexWithPage('))
    const plain = tableFiles.filter((relative) => source(relative).includes('plainIndex'))
    expect(withPage.length).toBeGreaterThanOrEqual(15)
    expect(plain.length).toBeGreaterThanOrEqual(8)
  })

  it('17 处状态 / 校验列使用 min-width=140', () => {
    for (const [relative, column] of statusColumns) {
      expect(source(relative), `${relative} ${column}`).toContain(column)
    }
  })

  it('17 个真实操作列按 120/220/320/440 分档', () => {
    for (const [relative, widths] of actionColumns) {
      const content = source(relative)
      const label = relative === '../teacher/LabSubmissionOverview.vue' ? '批改操作' : '操作'
      const pattern = new RegExp(`<el-table-column[^>]*label="${label}"[^>]*width="\\d+"`, 'g')
      const actual = content.match(pattern) ?? []
      expect(actual.length, relative).toBe(widths.length)
      actual.forEach((column, index) => {
        expect(column, `${relative} #${index + 1}`).toContain(`width="${widths[index]}"`)
      })
    }
  })

  it('5 份内联表头样式已清零', () => {
    for (const relative of [
      '../teacher/Questions.vue',
      '../teacher/components/ExamListPanel.vue',
      '../teacher/components/LabListPanel.vue',
      '../teacher/components/HomeworkListPanel.vue',
      '../teacher/LabSubmissionOverview.vue',
      '../../composables/useExamList.ts',
    ]) {
      expect(source(relative), relative).not.toMatch(/headerCellStyle|header-cell-style/)
    }
  })

  it('共享提交队列表头使用统一列模板（含问卷域）', () => {
    expect(source('../teacher/components/workbench/SubmissionQueue.vue'))
      .toContain('--app-list-columns: var(--list-columns-score-simple)')
  })

  it('共享操作按钮容器保持单行，页面列模板只引用 token', () => {
    const layout = source('../../assets/layout.css')
    expect(layout).toMatch(/\.app-action-cell\s*\{[^}]*flex-wrap:\s*nowrap/)
    for (const relative of tableFiles) {
      const declarations = source(relative).match(/--app-list-columns:\s*[^;]+;/g) ?? []
      for (const declaration of declarations) {
        expect(declaration.trim(), relative).toMatch(/^--app-list-columns:\s*var\(--list-columns-/)
      }
    }
  })
})
