import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = (relative: string): string => readFileSync(new URL(relative, import.meta.url), 'utf8')

describe('学生考试严格全屏入口', () => {
  const list = source('../exams/List.vue')
  const detail = source('../../../composables/useExamDetail.ts')

  it('列表确认开始先等待全屏，失败不调用开始接口或跳转', () => {
    const confirmStart = list.slice(list.indexOf('const confirmStart = async'))
    expect(confirmStart).toContain('if (!(await ensureStrictFullscreen(row))) return')
    expect(confirmStart.indexOf('await ensureStrictFullscreen(row)')).toBeLessThan(
      confirmStart.indexOf('await startExam(row.id)'),
    )
    expect(confirmStart.indexOf('await startExam(row.id)')).toBeLessThan(
      confirmStart.indexOf('router.push(`/student/exams/${row.id}`)'),
    )
  })

  it('列表继续作答先等待全屏，只有成功才路由跳转', () => {
    const action = list.slice(list.indexOf('const handleCardAction = async'), list.indexOf('const confirmStart = async'))
    expect(action).toContain('if (await ensureStrictFullscreen(row)) router.push(`/student/exams/${row.id}`)')
    expect(list).toContain('const succeeded = await requestExamFullscreen()')
    expect(list).toContain('if (!succeeded)')
  })

  it('列表主操作四态统一且暂不可用为禁用态', () => {
    const action = list.slice(list.indexOf('const actionText ='), list.indexOf('const startDisabledReason'))
    expect(action).toContain("return '继续考试'")
    expect(action).toContain("return '开始考试'")
    expect(action).toContain("return '查看结果'")
    expect(action).toContain("return '暂不可用'")
    expect(action).not.toContain('查看进度')
    expect(list).toContain(':disabled="actionText(row) === \'暂不可用\'"')
    const handler = list.slice(list.indexOf('const handleCardAction = async'), list.indexOf('const confirmStart = async'))
    expect(handler).not.toContain('ElMessage.warning')
  })

  it('开始接口失败清理严格全屏，非严格考试不请求全屏', () => {
    expect(list).toContain('if (requiresStrictFullscreen(row)) await exitExamFullscreen()')
    expect(list).toContain('if (!requiresStrictFullscreen(row)) return true')
    expect(list).toContain('row.lockdownEnabled === true')
    expect(list).toContain('row.lockdownRequireFullscreen !== false')
  })

  it('详情开始不存在全屏失败降级放行', () => {
    const doStart = detail.slice(detail.indexOf('async function doStart()'), detail.indexOf('function clearRetryTimer()'))
    expect(doStart).toContain('await requestExamFullscreen()')
    expect(doStart.indexOf('await requestExamFullscreen()')).toBeLessThan(doStart.indexOf('await startExam(examId)'))
    expect(doStart).toContain('if (strictFullscreen) await exitExamFullscreen()')
    expect(doStart).not.toContain('void lockdown.enterFullscreen()')
  })
})
