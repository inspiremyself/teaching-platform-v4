import type { ExamIntegrityEventType } from '@/types/enums'

export interface IntegrityAlert {
  title: string
  message: string
  tone: 'warning' | 'danger'
  observedCount: number | null
}

interface IntegrityAlertInput {
  eventType: ExamIntegrityEventType
  observedCount: number
  serverViolationCount: number | null
  lockdownMaxLeaveCount: number
}

const RISK_EVENT_LABELS: Partial<Record<ExamIntegrityEventType, string>> = {
  VISIBILITY_HIDDEN: '切标签/离开页面',
  FULLSCREEN_EXIT: '退出全屏',
  COPY_BLOCKED: '复制',
  CUT_BLOCKED: '剪切',
  PASTE_BLOCKED: '粘贴',
  CONTEXTMENU_BLOCKED: '右键菜单',
  DRAG_BLOCKED: '拖拽',
}

export function remainingViolationCountOf(
  serverViolationCount: number | null,
  lockdownMaxLeaveCount: number,
): number | null {
  if (serverViolationCount === null || lockdownMaxLeaveCount <= 0) return null
  return Math.max(0, lockdownMaxLeaveCount - serverViolationCount)
}

export function buildIntegrityAlert(input: IntegrityAlertInput): IntegrityAlert | null {
  const label = RISK_EVENT_LABELS[input.eventType]
  if (!label) return null
  const thresholdReached = input.serverViolationCount !== null
    && input.lockdownMaxLeaveCount > 0
    && input.serverViolationCount >= input.lockdownMaxLeaveCount
  return {
    title: `考试模式警示：${label}`,
    message: `本页面已观测第 ${input.observedCount} 次；事件将上报，达到阈值可能自动交卷。`,
    tone: thresholdReached ? 'danger' : 'warning',
    observedCount: input.observedCount,
  }
}

export function buildAutoSubmitAlert(autoSubmitFailed: boolean): IntegrityAlert {
  return autoSubmitFailed
    ? {
        title: '自动交卷失败，请立即联系教师',
        message: '服务端已达到违规阈值，但自动交卷未完成；请保留当前页面并联系教师处理。',
        tone: 'danger',
        observedCount: null,
      }
    : {
        title: '已达到违规阈值，服务端已自动交卷',
        message: '本次作答已由服务端自动交卷，正在同步考试结果。',
        tone: 'danger',
        observedCount: null,
      }
}
