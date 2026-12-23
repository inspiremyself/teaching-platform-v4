import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = (relative: string): string =>
  readFileSync(new URL(relative, import.meta.url), 'utf8')

describe('学生端三域进入层级', () => {
  it('实验列表直达作答页，不再经过详情中转页', () => {
    const labs = source('../Labs.vue')
    expect(labs).toContain('/student/labs/${id}/steps')
    expect(labs).not.toContain('student-lab-detail')
  })

  it('考试列表在可参加行提供开考确认弹窗', () => {
    const list = source('../exams/List.vue')
    expect(list).toContain('确认开始考试')
    expect(list).toContain('startExam')
    expect(list).toContain('handleCardAction')
    expect(list).not.toContain('ElMessage.warning(`考试尚未开始')
    expect(list).not.toContain('查看并开始')
    expect(list).not.toContain('进入详情页后可先查看说明，再开始考试。')
  })

  it('作答页承载实验信息且不再存在中转页文件', () => {
    const panel = source('../components/LabStepAnswerPanel.vue')
    expect(panel).toContain('实验信息')
    expect(panel).toContain('下载实验指导')
    expect(panel).toContain('教师总评')
    expect(panel).toContain('toggleInfoExpanded')
    expect(panel).toContain('展开详情')
    expect(panel).toContain('expand_more')
    expect(panel).toContain('hasLabIntro')
    expect(panel).toContain('lab-info-empty')
    expect(panel).toContain('lab-info-tile')
    expect(() => source('../LabDetail.vue')).toThrow()
  })

  it('三域作答页完成页头合并与冗余卡片清理', () => {
    const lab = source('../components/LabStepAnswerPanel.vue')
    expect(lab).not.toContain('status-card')
    expect(lab).not.toContain('question-focus-strip')
    expect(lab).toContain('workflow-progress')
    expect(lab).toContain('grid-template-columns: var(--size-280) minmax(0, 1fr)')

    const homework = source('../components/HomeworkAnswerPanel.vue')
    expect(homework).not.toContain('detail-card--meta')
    expect(homework).not.toContain('提交清单')
    expect(homework).not.toContain('detail-hero__topline')
    expect(homework).toContain('提交附件')

    const exam = source('../components/ExamAnswerPanel.vue')
    expect(exam).not.toContain('exam-banner')
    expect(exam).not.toContain('submit-card')
    expect(exam).toContain('map-stats')
  })

  it('作答页导航卡去掉常驻说明文案，题项列表优先', () => {
    const lab = source('../components/LabStepAnswerPanel.vue')
    expect(lab).not.toContain('切换题目或提交前')
    expect(lab).not.toContain('progressText')
    expect(lab).toContain('workflow-progress')

    const homework = source('../components/HomeworkAnswerPanel.vue')
    expect(homework).not.toContain('切换题目并查看当前完成状态')
    expect(homework).not.toContain('题已填写')
    expect(homework).not.toContain('detail-card__header--stacked')
  })

  it('三域详情/结果页横铺空间、合并摘要与伸缩抽屉落地', () => {
    const lab = source('../components/LabStepAnswerPanel.vue')
    const labStyles = lab.slice(lab.indexOf('<style scoped>'))
    expect(labStyles).toContain('grid-template-columns: var(--size-280) minmax(0, 1fr)')
    expect(labStyles).toContain('gap: var(--space-4)')

    const homework = source('../components/HomeworkAnswerPanel.vue')
    const homeworkTemplate = homework.slice(0, homework.indexOf('<script setup'))
    expect(homeworkTemplate).toContain('detail-hero__summary')
    expect(homeworkTemplate).toContain('countdownLabel')
    expect(homeworkTemplate).not.toContain('detail-card--dark')
    expect(homeworkTemplate).toContain('attachment-entry')
    expect(homeworkTemplate).not.toContain('detail-side-column')
    expect(homeworkTemplate).toContain('detail-workspace--with-nav')
    expect(homework).toContain('grid-template-columns: var(--size-280) minmax(0, 1fr)')

    const exam = source('../components/ExamAnswerPanel.vue')
    const examTemplate = exam.slice(0, exam.indexOf('<script setup'))
    expect(examTemplate).toContain('result-summary-strip')
    expect(examTemplate).toContain('result-map-fab')
    expect(examTemplate).toContain('result-map-drawer')
    expect(examTemplate).not.toContain('class="result-side"')
    expect(exam).toContain('resultMapOpen')

    const examStyles = exam.slice(exam.indexOf('<style scoped>'))
    expect(examStyles).toMatch(/\.result-layout \{[\s\S]*?gap: var\(--space-4\);/)
    expect(examStyles).toMatch(/\.result-main \{[\s\S]*?gap: var\(--space-3\);/)
    const stripRule = examStyles.match(/\.result-summary-strip \{[\s\S]*?\}/)?.[0] ?? ''
    expect(stripRule).not.toContain('margin-top')

    const scores = source('../components/ScoresPanel.vue')
    expect(scores).toContain('gap: var(--space-4)')

    for (const page of [lab, homework, exam, scores]) {
      expect(page).not.toContain('@media (max-width: 1440px)')
    }
  })

  it('考试作答页交卷上移页头且题号导航改为可折叠抽屉', () => {
    const exam = source('../components/ExamAnswerPanel.vue')
    const template = exam.slice(0, exam.indexOf('<script setup'))
    const headerStart = template.indexOf('<header class="taking-header')
    const header = template.slice(headerStart, template.indexOf('</header>', headerStart))
    const footerStart = template.indexOf('class="question-card__footer"')
    const footer = template.slice(footerStart, template.indexOf('</article>', footerStart))

    expect(header).toMatch(/>\s*交卷\s*</)
    expect(footer).not.toMatch(/>\s*交卷\s*</)
    expect(template).toContain('taking-map-fab')
    expect(template).toContain('taking-map-drawer')
    expect(template).toContain('takingMapOpen')
    expect(exam).toContain('grid-template-columns: minmax(0, 1fr)')
  })

  it('四页题目导航统一状态语义、标题竖条与 token 规格', () => {
    const exam = source('../components/ExamAnswerPanel.vue')
    const tone = source('../../../composables/useExamDetail.ts')
    const toneStart = tone.indexOf('function questionMapTone')
    const toneBody = tone.slice(toneStart, tone.indexOf('function displayScore', toneStart))
    expect(toneBody).not.toContain('is-current')
    expect(exam).toContain("{ 'is-current': index === currentIndex }")
    expect(exam).toContain('.question-map-item.is-done.is-current')
    expect(exam).toContain('.question-map-item.is-current:not(.is-done)')
    expect(exam).toContain('class="question-map-title"')
    expect(exam).toContain('.taking-map-drawer__header {')
    expect(exam).toContain('.result-map-drawer__header {')
    expect(exam).toMatch(/\.taking-map-drawer__header \{[\s\S]*?position: sticky/)
    expect(exam).toMatch(/\.result-map-drawer__header \{[\s\S]*?position: sticky/)
    const cssBlock = (src: string, from: string, to: string): string => {
      const start = src.indexOf(from)
      const end = src.indexOf(to, start)
      return src.slice(start, end < 0 ? src.length : end)
    }
    const examGridCss = cssBlock(exam, '.question-map-grid {', '.map-legend {')
    const examResultCss = cssBlock(exam, '.question-map-title {', '.taking-map-fab {')
    const examTakingCss = cssBlock(exam, '.taking-map-drawer {', '@media (max-width: 1024px)')
    expect(examGridCss).not.toMatch(/#ecfeff|border-radius: 12px/i)
    expect(examGridCss).toContain('var(--radius-sm)')
    expect(examResultCss).not.toMatch(/#ecfeff|border-radius: 12px/i)
    expect(examTakingCss).not.toMatch(/#ecfeff|border-radius: 12px/i)

    const homework = source('../components/HomeworkAnswerPanel.vue')
    expect(homework).toContain('class="question-map-title"')
    const hwNavStart = homework.indexOf('<article class="detail-card detail-card--nav"')
    const homeworkNavTemplate = homework.slice(hwNavStart, homework.indexOf('</article>', hwNavStart))
    expect(homeworkNavTemplate).toContain('class="question-map-title"')
    expect(homeworkNavTemplate).not.toContain('detail-card__eyebrow')
    const homeworkNavCss = cssBlock(homework, '.question-map-title {', '.homework-question-wheel__body {')
    expect(homeworkNavCss).not.toMatch(/#bbf7d0|#f0fdf4|#334155|#93c5fd/i)

    const lab = source('../components/LabStepAnswerPanel.vue')
    expect(lab).toContain('class="question-map-title"')
    const labNavCss = cssBlock(lab, '.question-map-title {', '.steps-main {')
    expect(labNavCss).not.toMatch(/#15803d|#fbbf24|#fffbeb|#93c5fd/i)
  })
})
