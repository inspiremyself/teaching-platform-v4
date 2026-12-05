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
