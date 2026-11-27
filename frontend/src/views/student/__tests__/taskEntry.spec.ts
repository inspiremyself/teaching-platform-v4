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
    expect(list).toContain('考试尚未开始')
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
    expect(lab).toContain('grid-template-columns: 280px minmax(0, 1fr)')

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
})
