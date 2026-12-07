import { describe, expect, it } from 'vitest'
import {
  buildAutoSubmitAlert,
  buildIntegrityAlert,
  remainingViolationCountOf,
} from '@/utils/examIntegrityFeedback'
import type { ExamIntegrityEventType } from '@/types/enums'

const labels: Array<[ExamIntegrityEventType, string]> = [
  ['VISIBILITY_HIDDEN', '切标签/离开页面'],
  ['FULLSCREEN_EXIT', '退出全屏'],
  ['COPY_BLOCKED', '复制'],
  ['CUT_BLOCKED', '剪切'],
  ['PASTE_BLOCKED', '粘贴'],
  ['CONTEXTMENU_BLOCKED', '右键菜单'],
  ['DRAG_BLOCKED', '拖拽'],
]

describe('remainingViolationCountOf', () => {
  it('服务端次数未回写或阈值非正时返回 null', () => {
    expect(remainingViolationCountOf(null, 3)).toBeNull()
    expect(remainingViolationCountOf(2, 0)).toBeNull()
    expect(remainingViolationCountOf(2, -1)).toBeNull()
  })

  it('计算非负剩余次数并截断负数', () => {
    expect(remainingViolationCountOf(1, 3)).toBe(2)
    expect(remainingViolationCountOf(3, 3)).toBe(0)
    expect(remainingViolationCountOf(5, 3)).toBe(0)
  })
})

describe('buildIntegrityAlert', () => {
  it.each(labels)('%s 输出固定文案、页面观测次数和 warning 提醒', (eventType, label) => {
    expect(buildIntegrityAlert({
      eventType,
      observedCount: 2,
      serverViolationCount: null,
      lockdownMaxLeaveCount: 3,
    })).toEqual({
      title: `考试模式警示：${label}`,
      message: '本页面已观测第 2 次；事件将上报，达到阈值可能自动交卷。',
      tone: 'warning',
      observedCount: 2,
    })
  })

  it('只有服务端次数达到正数阈值时升级为 danger', () => {
    expect(buildIntegrityAlert({
      eventType: 'VISIBILITY_HIDDEN',
      observedCount: 4,
      serverViolationCount: 3,
      lockdownMaxLeaveCount: 3,
    })?.tone).toBe('danger')
    expect(buildIntegrityAlert({
      eventType: 'VISIBILITY_HIDDEN',
      observedCount: 4,
      serverViolationCount: 2,
      lockdownMaxLeaveCount: 3,
    })?.tone).toBe('warning')
  })

  it.each<ExamIntegrityEventType>([
    'EXAM_ENTER',
    'EXAM_LEAVE',
    'VISIBILITY_VISIBLE',
    'WINDOW_BLUR',
    'WINDOW_FOCUS',
    'FULLSCREEN_ENTER',
    'PASTE_ALLOWED',
  ])('%s 不生成风险提醒', eventType => {
    expect(buildIntegrityAlert({
      eventType,
      observedCount: 1,
      serverViolationCount: null,
      lockdownMaxLeaveCount: 3,
    })).toBeNull()
  })
})

describe('buildAutoSubmitAlert', () => {
  it('只有真实自动交卷成功回调使用成功文案', () => {
    expect(buildAutoSubmitAlert(false)).toEqual({
      title: '已达到违规阈值，服务端已自动交卷',
      message: '本次作答已由服务端自动交卷，正在同步考试结果。',
      tone: 'danger',
      observedCount: null,
    })
  })

  it('自动交卷失败明确提示救济且不宣称成功', () => {
    expect(buildAutoSubmitAlert(true)).toEqual({
      title: '自动交卷失败，请立即联系教师',
      message: '服务端已达到违规阈值，但自动交卷未完成；请保留当前页面并联系教师处理。',
      tone: 'danger',
      observedCount: null,
    })
  })
})
