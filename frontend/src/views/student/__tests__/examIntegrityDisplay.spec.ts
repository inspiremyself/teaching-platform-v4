import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = (relative: string): string => readFileSync(new URL(relative, import.meta.url), 'utf8')

describe('作答页违规信息展示', () => {
  const panel = source('../components/ExamAnswerPanel.vue')
  const lockdown = source('../../../composables/useExamLockdown.ts')
  const reporter = source('../../../utils/examIntegrityReporter.ts')

  it('遮罩与风险条复用同一份摘要计算，不重复拼装文案', () => {
    expect(panel).toContain('const integritySummary = computed(() => {')
    expect(panel.match(/\{\{ integritySummary \}\}/g)).toHaveLength(2)
    expect(panel).toContain('当前违规 ${lockdown.violationCount} 次（服务端）')
    expect(panel).toContain('本页面观测')
    expect(panel).toContain('剩余次数不限')
  })

  it('服务端未回写时只显示同步中与本地观测次数', () => {
    const computedBody = panel.slice(
      panel.indexOf('const integritySummary = computed'),
      panel.indexOf('const safeLeave ='),
    )
    expect(computedBody).toContain('服务端次数同步中；本页面已观测退出全屏')
    expect(computedBody).not.toContain('剩余 0 次')
  })

  it('阈值派生值统一取自服务端违规数，不再使用旧离开次数字段', () => {
    expect(lockdown).toContain('remainingViolationCountOf(serverViolationCount.value, maxLeaveCount.value)')
    expect(lockdown).toContain('onViolationCount: count => { serverViolationCount.value = count }')
    expect(lockdown).not.toContain('remainingLeaveCount')
    expect(reporter).toContain('state.onViolationCount?.(result.violationCount)')
  })
})
