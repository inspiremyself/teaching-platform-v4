import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const source = (relative: string): string => readFileSync(new URL(relative, import.meta.url), 'utf8')

const SRC = fileURLToPath(new URL('../../', import.meta.url))
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name)
    return entry.isDirectory() ? walk(full) : [full]
  })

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
  ['../teacher/Questions.vue', ['questions']],
  ['../teacher/components/ExamListPanel.vue', ['examList']],
  ['../teacher/components/LabListPanel.vue', ['labList']],
  ['../teacher/components/HomeworkListPanel.vue', ['homeworkList']],
  ['../teacher/LabSubmissionOverview.vue', ['labSubmissionOverview']],
  ['../teacher/LabBlankRegradeBatch.vue', ['labBlankRegradeBatch']],
  ['../teacher/LabReportBatchGrade.vue', ['labReportBatchGrade']],
  ['../teacher/Surveys.vue', ['surveys']],
  ['../teacher/SurveyQuestionLibrary.vue', ['surveyQuestionLibrary']],
  ['../teacher/components/ParticipationPanel.vue', ['participation']],
  ['../../views/admin/Classes.vue', ['adminClasses']],
  ['../../views/admin/Schools.vue', ['adminSchools']],
  ['../../views/admin/Students.vue', ['adminStudents']],
  ['../../views/admin/Subjects.vue', ['adminSubjects']],
  ['../../views/admin/Teachers.vue', ['adminTeachers']],
  ['../../views/admin/components/PlatformContentPanel.vue', ['platformSubjects', 'platformTextbooks', 'platformCourses', 'platformCredits']],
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

  it('19 个真实操作列绑定 ACTION_COLUMN_WIDTHS', () => {
    for (const [relative, keys] of actionColumns) {
      const content = source(relative)
      const label = relative === '../teacher/LabSubmissionOverview.vue' ? '批改操作' : '操作'
      const pattern = /:width="ACTION_COLUMN_WIDTHS\.([A-Za-z]+)"/g
      const actual = [...content.matchAll(pattern)]
      expect(actual.length, relative).toBe(keys.length)
      actual.forEach((match, index) => {
        expect(match[1], `${relative} #${index + 1}`).toBe(keys[index])
      })
      expect(content).toContain(`label="${label}"`)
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

  it('全站表头规格由 token 单点供给', () => {
    const tokens = source('../../assets/tokens.css')
    expect(tokens).toContain('--table-header-bg: var(--color-surface-muted);')
    expect(tokens).toContain('--table-header-text: var(--color-text-secondary);')
    expect(tokens).toContain('--table-header-font-size: var(--font-size-sm);')
    expect(tokens).toContain('--table-header-font-weight: var(--font-weight-semibold);')

    const globalStyles = source('../../assets/global.css')
    expect(globalStyles).toMatch(
      /\.el-table th\.el-table__cell\s*\{[^}]*font-size:\s*var\(--table-header-font-size\)\s*!important;/,
    )

    const layout = source('../../assets/layout.css')
    expect(layout).toMatch(/\.app-list-head\s*\{[^}]*font-size:\s*var\(--table-header-font-size\);/)

    const vueFiles = walk(SRC).filter(file => file.endsWith('.vue') && !file.includes('__tests__'))
    expect(vueFiles.length).toBeGreaterThan(0)
    for (const file of vueFiles) {
      const content = readFileSync(file, 'utf8')
      expect(content, file).not.toMatch(/\.el-table\s+th[^{]*\{[^}]*font-size\s*:/)
      expect(content, file).not.toMatch(/\.el-table__cell[^{]*\{[^}]*font-size\s*:/)
    }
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

  it('卡片规格 / 表头 nowrap / 序号 48px / 嵌套空态由共享层单点供给', () => {
    const layout = source('../../assets/layout.css')
    expect(layout).toMatch(/\.table-card\s*\{[^}]*padding: 0 var\(--space-4\) var\(--space-2\);/)
    expect(layout).toMatch(/\.table-card\s*\{[^}]*border-radius: var\(--radius-md\);/)
    expect(layout).toMatch(/\.app-table-card__header\s*\{[^}]*padding: var\(--space-3\) 0;/)
    expect(layout).not.toMatch(/\.app-table-card__header\s*\{[^}]*padding: 14px 16px;/)

    const globalStyles = source('../../assets/global.css')
    expect(globalStyles).toMatch(/\.table-card \.el-table\s*\{[^}]*border: 0;[^}]*border-radius: 0;/)
    expect(globalStyles).toMatch(/\.el-table th\.el-table__cell\s*\{[^}]*font-size: var\(--table-header-font-size\) !important;/)
    expect(globalStyles).toMatch(/\.el-table th\.el-table__cell > \.cell\s*\{[^}]*white-space: nowrap;[^}]*padding: 0 var\(--space-1\);/)

    const tokens = source('../../assets/tokens.css')
    expect(tokens).toContain('--table-header-font-size: var(--font-size-sm);')
    expect(tokens).toContain('--table-index-width: 48px;')

    const scores = source('../student/components/ScoresPanel.vue')
    expect(scores).not.toContain('<el-card class="scores-card"')
    expect(scores).not.toMatch(/\.group-section\s*\{[^}]*(border:|background:|border-radius:|padding:)/)

    const materials = source('../student/Materials.vue')
    expect(materials).toContain('tone="error" title="加载失败"')
    expect(materials).toContain('<el-button link type="primary" @click="fetchData">重新加载</el-button>')
  })
})
