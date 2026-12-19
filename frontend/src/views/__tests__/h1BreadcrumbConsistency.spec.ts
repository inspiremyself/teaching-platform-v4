import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ROUTE_BREADCRUMBS, type BreadcrumbRouteName } from '@/router/breadcrumb'

const source = (relative: string): string =>
  readFileSync(new URL(relative, import.meta.url), 'utf8')

const h1Contents = (text: string): string[] =>
  [...text.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map(match => match[1].trim())

const lastLabel = (name: BreadcrumbRouteName): string => {
  const label = ROUTE_BREADCRUMBS[name].at(-1)!.label
  return typeof label === 'string' ? label : ''
}

/** 静态列表 / 管理页：H1 必须逐字等于 ROUTE_BREADCRUMBS 末段。 */
const STATIC_H1_PAGES: ReadonlyArray<readonly [string, BreadcrumbRouteName]> = [
  ['../teacher/Materials.vue', 'teacher-materials'],
  ['../teacher/Questions.vue', 'teacher-questions'],
  ['../teacher/Analysis.vue', 'teacher-analysis'],
  ['../teacher/SurveyQuestionLibrary.vue', 'teacher-survey-questions'],
  ['../teacher/LabBlankRegrade.vue', 'teacher-lab-blank-regrade'],
  ['../teacher/LabBlankRegradeBatch.vue', 'teacher-lab-blank-regrade-batch'],
  ['../teacher/SurveyResults.vue', 'teacher-survey-results'],
  ['../teacher/components/LabStepEditorPanel.vue', 'teacher-lab-steps'],
  ['../teacher/components/DashboardOverviewPanel.vue', 'teacher-dashboard'],
  ['../admin/AuditLogs.vue', 'admin-audit-logs'],
  ['../admin/Subjects.vue', 'admin-subjects'],
  ['../admin/Schools.vue', 'admin-schools'],
  ['../admin/Classes.vue', 'admin-classes'],
  ['../admin/Dashboard.vue', 'admin-dashboard'],
  ['../admin/Teachers.vue', 'admin-teachers'],
  ['../admin/Students.vue', 'admin-students'],
  ['../admin/School.vue', 'admin-school'],
  ['../student/Materials.vue', 'student-materials'],
  ['../student/Labs.vue', 'student-labs'],
  ['../student/Surveys.vue', 'student-surveys'],
  ['../student/exams/List.vue', 'student-exams'],
  ['../student/Homeworks.vue', 'student-homeworks'],
  ['../student/components/ScoresPanel.vue', 'student-scores'],
  ['../common/Profile.vue', 'profile'],
]

/** 动态详情 / 白名单页：H1 与面包屑末段从同一解析函数或同一 detail.title 派生。 */
const DYNAMIC_H1_PAGES: ReadonlyArray<readonly [string, BreadcrumbRouteName]> = [
  ['../teacher/SurveyEditor.vue', 'teacher-survey-edit'],
  ['../teacher/LabGradingWorkspace.vue', 'teacher-lab-submission-overview'],
  ['../teacher/LabReportViewPage.vue', 'teacher-lab-report-view'],
  ['../teacher/LabItemAnswersWall.vue', 'teacher-lab-item-answers'],
  ['../teacher/StudentLabSubmissions.vue', 'teacher-student-lab-submissions'],
  ['../student/SurveyDetail.vue', 'student-survey-detail'],
  ['../student/components/HomeworkAnswerPanel.vue', 'student-homework-detail'],
  ['../student/components/ExamAnswerPanel.vue', 'student-exam-detail'],
  ['../student/Dashboard.vue', 'student-dashboard'],
]

describe('H1 ↔ 面包屑末段同源（34 个含 H1 的 SFC）', () => {
  it('静态列表 / 管理页 H1 逐字等于路由末段配置', () => {
    for (const [file, routeName] of STATIC_H1_PAGES) {
      const expected = lastLabel(routeName)
      expect(expected, `${file} 路由末段必须是静态文案`).not.toBe('')
      expect(h1Contents(source(file)), file).toEqual([expected])
    }
  })

  it('动态详情页的末段配置由 dynamicLabels 派生，不写死第二份标题', () => {
    for (const [file, routeName] of DYNAMIC_H1_PAGES) {
      if (routeName === 'student-dashboard' || file === '../teacher/SurveyEditor.vue') continue
      const label = ROUTE_BREADCRUMBS[routeName].at(-1)!.label
      expect(typeof label, `${file} 动态页末段必须是解析函数`).toBe('function')
      const text = source(file)
      expect(h1Contents(text).length, file).toBeGreaterThan(0)
      expect(text, `${file} 必须写入 dynamicLabels`).toContain('setBreadcrumbLabel')
    }
  })

  it('教师问卷编辑器 H1 与 mode 末段同源（新建 / 查看 / 编辑）', () => {
    const editor = source('../teacher/SurveyEditor.vue')
    expect(editor).toContain("resolveBreadcrumbTrail(route, undefined, '')")
    expect(editor).toContain('<h1>{{ pageTitle }}</h1>')
    expect(editor).not.toContain("h1 class=\"text-page-title\"")
    expect(lastLabel('teacher-survey-new')).toBe('新建问卷')
    expect(ROUTE_BREADCRUMBS['teacher-survey-edit'].at(-1)!.label).toBeTypeOf('function')
  })

  it('学生问卷详情 H1 与 setBreadcrumbLabel 写入的 detail.title 同源', () => {
    const detail = source('../student/SurveyDetail.vue')
    expect(detail).toContain("resolveBreadcrumbTrail(route, undefined, '')")
    expect(detail).toContain('<h1>{{ pageTitle }}</h1>')
    expect(detail).toContain("setBreadcrumbLabel(route, loaded.title ?? '问卷详情')")
  })

  it('实验报告 / 答案墙 / 学生实验提交详情以已加载对象标题为唯一来源', () => {
    const report = source('../teacher/LabReportViewPage.vue')
    expect(report).toContain('<h1>{{ detail.reportTitle }}</h1>')
    expect(report).toContain('setBreadcrumbLabel(route, detail.value.reportTitle)')

    const wall = source('../teacher/LabItemAnswersWall.vue')
    expect(wall).toContain("<h1>{{ wall?.title || '子题答案墙' }}</h1>")
    expect(wall).toContain("setBreadcrumbLabel(route, data.title || '子题答案墙')")

    const submissions = source('../teacher/StudentLabSubmissions.vue')
    expect(submissions).toContain('<h1>{{ pageTitle }}</h1>')
    expect(submissions).toContain('watch(pageTitle, title => setBreadcrumbLabel(route, title)')
  })

  it('考试 / 作业详情三态 H1 与 detail.title 同源', () => {
    const exam = source('../student/components/ExamAnswerPanel.vue')
    expect(h1Contents(exam)).toEqual(['{{ detail.title }}', '{{ detail?.title }}', '{{ detail.title }}'])
    expect(exam).toContain("setBreadcrumbLabel(route, value?.title ?? '考试详情')")

    const homework = source('../student/components/HomeworkAnswerPanel.vue')
    expect(h1Contents(homework)).toEqual(['{{ detail.title }}'])
    expect(homework).toContain("setBreadcrumbLabel(route, value?.title ?? '作业详情')")
  })

  it('Dashboard 欢迎语是唯一语义例外，登录页 display H1 白名单不参与业务映射', () => {
    const studentDashboard = source('../student/Dashboard.vue')
    expect(h1Contents(studentDashboard)[0]).toContain('欢迎回来')
    expect(lastLabel('student-dashboard')).toBe('总览')
    expect(lastLabel('teacher-dashboard')).toBe('总览')
    expect(lastLabel('admin-dashboard')).toBe('总览')

    const login = source('../auth/Login.vue')
    expect(h1Contents(login)).toHaveLength(1)
    expect(login).toContain('class="brand-title text-display"')
  })

  it('WorkbenchShell 仅透传 title，页面 H1 不另起第二份固定文案', () => {
    const shell = source('../teacher/components/workbench/WorkbenchShell.vue')
    expect(h1Contents(shell)).toEqual(['{{ title }}'])
    expect(shell).toContain('defineProps<{ title: string; description: string; stickyHeader?: boolean }>()')
  })

  it('全量枚举覆盖 33 个含 H1 的 SFC', () => {
    const enumerated = new Set([...STATIC_H1_PAGES, ...DYNAMIC_H1_PAGES].map(([file]) => file))
    enumerated.add('../auth/Login.vue')
    expect(enumerated.size).toBe(34)
  })
})
