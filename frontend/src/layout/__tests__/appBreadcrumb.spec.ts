import { readFileSync } from 'node:fs'
import type { RouteLocationNormalizedLoaded } from 'vue-router'
import { describe, expect, it } from 'vitest'
import { clearBreadcrumbLabel, resolveBreadcrumbTrail, setBreadcrumbLabel } from '@/router/breadcrumb'

const makeRoute = (
  name: string,
  params: Record<string, string> = {},
  query: Record<string, string> = {},
): RouteLocationNormalizedLoaded => ({ name, params, query, meta: {} }) as unknown as RouteLocationNormalizedLoaded

const componentSource = (): string =>
  readFileSync(new URL('../AppBreadcrumb.vue', import.meta.url), 'utf8')

describe('resolveBreadcrumbTrail', () => {
  it('教师考试结果拼出角色根与可点击中间段', () => {
    const trail = resolveBreadcrumbTrail(
      makeRoute('teacher-exam-results'),
      'TEACHER',
      '/teacher/dashboard',
    )
    expect(trail.map(item => item.label)).toEqual(['教学工作台', '考试', '考试结果'])
    expect(trail[0].to).toBe('/teacher/dashboard')
    expect(trail[1].to).toBe('/teacher/exams')
    expect(trail[2].to).toBeUndefined()
  })

  it('平台超管读取平台管理台作为角色根', () => {
    const trail = resolveBreadcrumbTrail(makeRoute('admin-schools'), 'PLATFORM_ADMIN', '/admin/schools')
    expect(trail.map(item => item.label)).toEqual(['平台管理台', '学校管理'])
  })

  it('校管读取学校管理台作为角色根', () => {
    const trail = resolveBreadcrumbTrail(makeRoute('admin-schools'), 'SCHOOL_ADMIN', '/admin/dashboard')
    expect(trail.map(item => item.label)).toEqual(['学校管理台', '学校管理'])
  })

  it('角色缺失时不注入角色根', () => {
    const trail = resolveBreadcrumbTrail(makeRoute('teacher-exam-results'), undefined, '/teacher/dashboard')
    expect(trail.map(item => item.label)).toEqual(['考试', '考试结果'])
  })

  it('未配置路由返回空数组', () => {
    expect(resolveBreadcrumbTrail(makeRoute('login'), 'TEACHER', '/teacher/dashboard')).toEqual([])
  })

  it('带参矩阵页从当前路由取 labId', () => {
    const trail = resolveBreadcrumbTrail(makeRoute('teacher-lab-matrix', { labId: 'L1' }), 'TEACHER', '/teacher/dashboard')
    expect(trail[2].to).toEqual({
      name: 'teacher-lab-submission-overview',
      params: { labId: 'L1' },
    })
  })

  it('带参重判页从 id 映射为 labId', () => {
    const trail = resolveBreadcrumbTrail(makeRoute('teacher-lab-blank-regrade', { id: 'L2' }), 'TEACHER', '/teacher/dashboard')
    const middle = trail[2].to as { params?: Record<string, string> }
    expect(middle.params?.labId).toBe('L2')
  })

  it.each([
    ['teacher-surveys', 'TEACHER', '/teacher/dashboard', ['教学工作台', '问卷']],
    ['teacher-survey-new', 'TEACHER', '/teacher/dashboard', ['教学工作台', '问卷', '新建问卷']],
    ['teacher-survey-edit', 'TEACHER', '/teacher/dashboard', ['教学工作台', '问卷', '编辑问卷']],
    ['teacher-survey-results', 'TEACHER', '/teacher/dashboard', ['教学工作台', '问卷', '问卷结果']],
    ['teacher-survey-responses', 'TEACHER', '/teacher/dashboard', ['教学工作台', '问卷', '查看结果']],
    ['teacher-survey-questions', 'TEACHER', '/teacher/dashboard', ['教学工作台', '问卷', '题目库']],
    ['student-surveys', 'STUDENT', '/student/dashboard', ['学习工作台', '调研问卷']],
    ['student-survey-detail', 'STUDENT', '/student/dashboard', ['学习工作台', '调研问卷', '问卷详情']],
  ] as const)('%s 面包屑与角色守卫', (name, role, homePath, labels) => {
    const trail = resolveBreadcrumbTrail(makeRoute(name), role, homePath)
    expect(trail.map(item => item.label)).toEqual([...labels])
    expect(trail[0].to).toBe(homePath)
    if (labels.length === 3) expect(trail[1].to).toBe(role === 'TEACHER' ? '/teacher/surveys' : '/student/surveys')
  })

  it('问卷编辑页统一显示编辑末段且不链接末段', () => {
    const viewTrail = resolveBreadcrumbTrail(
      makeRoute('teacher-survey-edit', {}, { mode: 'view' }),
      'TEACHER',
      '/teacher/dashboard',
    )
    expect(viewTrail.map(item => item.label)).toEqual(['教学工作台', '问卷', '编辑问卷'])
    expect(viewTrail[1].to).toBe('/teacher/surveys')
    expect(viewTrail[2].to).toBeUndefined()
    const editTrail = resolveBreadcrumbTrail(
      makeRoute('teacher-survey-edit'),
      'TEACHER',
      '/teacher/dashboard',
    )
    expect(editTrail.map(item => item.label)).toEqual(['教学工作台', '问卷', '编辑问卷'])
    expect(editTrail[2].to).toBeUndefined()
  })

  it('学生问卷详情加载后以问卷标题作为面包屑末段', () => {
    const route = makeRoute('student-survey-detail', { id: '7' })
    setBreadcrumbLabel(route, '未开始问卷核验（副本）')
    const trail = resolveBreadcrumbTrail(route, 'STUDENT', '/student/dashboard')
    expect(trail.map(item => item.label)).toEqual(['学习工作台', '调研问卷', '未开始问卷核验（副本）'])
    expect(trail[2].to).toBeUndefined()
    clearBreadcrumbLabel(route)
  })
})

describe('AppBreadcrumb.vue', () => {
  it('面包屑与主内容壳共用同一组宽度 token', () => {
    const breadcrumb = componentSource()
    const shell = readFileSync(new URL('../../assets/layout.css', import.meta.url), 'utf8')
    const tokens = readFileSync(new URL('../../assets/tokens.css', import.meta.url), 'utf8')
    for (const token of ['--app-shell-max-width', '--app-shell-max-width-1440', '--app-shell-max-width-1680']) {
      expect(tokens).toContain(`${token}:`)
      expect(breadcrumb).toContain(`var(${token})`)
      expect(shell).toContain(`var(${token})`)
    }
    expect(breadcrumb).not.toContain('max-width: 1380px')
    expect(shell).not.toContain('max-width: 1380px')
    expect(shell).not.toContain('max-width: 1320px')
    expect(shell).not.toContain('max-width: 1280px')
  })

  it('具备可访问性与移动端紧凑常显规则', () => {
    const source = componentSource()
    expect(source).toContain('aria-label="面包屑导航"')
    expect(source).toContain('aria-current')
    expect(source).toContain('router-link')
    expect(source).toContain('resolveBreadcrumbTrail')
    expect(source).toContain('max-width: 899px')
    // 紧凑常显：不再对 .app-breadcrumb 使用 display: none
    expect(source).not.toContain('display: none')
    // 紧凑标记
    expect(source).toContain('min-height: var(--size-34)')
    expect(source).toContain('flex-wrap: wrap')
  })

  it('面包屑行高留白与字号档位维持既定规格', () => {
    const source = componentSource()
    expect(source).toContain('line-height: var(--line-height-heading);')
    expect(source).toContain('margin-bottom: var(--space-2);')
    expect(source).not.toContain('margin-bottom: var(--space-3)')
    expect(source).toContain('height: var(--size-42);')
    expect(source).toContain('font-size: var(--font-size-lg);')
    expect(source).toContain('font-weight: 700;')
    expect(source).toContain('letter-spacing: var(--letter-spacing-caps);')
  })

  it('sticky 页头遮罩带与 top 对齐且不改动', () => {
    const globalCss = readFileSync(new URL('../../assets/global.css', import.meta.url), 'utf8')
    expect(globalCss).toContain('top: var(--space-3);')
    expect(globalCss).toContain('z-index: var(--z-sticky-header);')
    expect(globalCss).toContain('top: calc(-1 * var(--space-3));')
    expect(globalCss).toContain('height: var(--space-3);')
  })
})
