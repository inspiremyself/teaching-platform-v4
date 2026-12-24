import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = join(__dirname, '..');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

const viewsFiles = walk(SRC).filter(file => file.endsWith('.vue'))
const read = (path: string) => readFileSync(path, 'utf8')

describe('全站页头冗余与对齐门禁', () => {
  it('页头主区零副标题', () => {
    for (const file of viewsFiles) {
      const source = read(file)
      const main = /<(?:div|section)[^>]*class="[^"]*workbench-header__main[^"]*"[^>]*>([\s\S]*?)<\/(?:div|section)>/
      const hit = main.exec(source)
      if (hit) expect(hit[1], file).not.toMatch(/<p\b/)
    }
  })

  it('底部核对条、最近更新条与题库自述筛选标题清零', () => {
    const forbidden = [
      'labs-guidance-strip',
      'student-materials-updates',
      'question-console__filter-header',
      'filterSummaryText',
    ]
    for (const file of viewsFiles) {
      const source = read(file)
      for (const token of forbidden) expect(source, `${file}: ${token}`).not.toContain(token)
    }
  })

  it('复述筛选态胶囊文案清零', () => {
    for (const token of ['当前筛出', '当前页资料', '筛选结果']) {
      for (const file of viewsFiles) expect(read(file), `${file}: ${token}`).not.toContain(token)
    }
  })

  it('全站无实心发布按钮', () => {
    for (const file of viewsFiles) {
      const source = read(file)
      for (const fragment of source.match(/<el-button\b[^>]*>[\s\S]*?<\/el-button>/g) ?? []) {
        const head = fragment.match(/^<el-button\b[^>]*>/)?.[0] ?? ''
        const label = fragment.slice(head.length).replace(/<[^>]+>/g, '').trim()
        if (label !== '发布') continue
        expect(head, file).toMatch(/\blink\b/)
      }
    }
  })

  it('演示账号卡、待办任务卡与题库筛选/暂存区规格写死', () => {
    const layout = read(join(SRC, '../assets/layout.css'))
    expect(layout).toContain('.el-button.app-custom-button > span {')
    expect(layout).toContain('.demo-list .el-button + .el-button {')
    expect(layout).toContain('margin-left: 0;')
    const login = read(join(SRC, 'auth/Login.vue'))
    expect(login).toContain('.demo-account > span {')
    expect(login).toContain('justify-content: space-between;')
    const dashboard = read(join(SRC, 'student/Dashboard.vue'))
    expect(dashboard).toContain('.student-task-card > span {')
    expect(dashboard).toContain('justify-content: flex-start;')
    const questions = read(join(SRC, 'teacher/Questions.vue'))
    expect(questions).toContain('<div class="toolbar-row">')
    expect(questions).toContain('v-if="configuredQuestions.length"')
  })
})
