import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = readFileSync(new URL('../components/ContentReaderPanel.vue', import.meta.url), 'utf8')

describe('学习内容页页头与骨架规格', () => {
  it('使用 sticky 工作页头且 H1 与面包屑末段一致', () => {
    expect(source).toContain('class="workbench-page content-reader"')
    expect(source).toContain('class="sticky-page-head sticky-page-header"')
    expect(source).toContain('class="workbench-header"')
    expect(source).toContain('<h1>学习内容</h1>')
    expect(source).not.toContain('content-reader__heading')
    expect(source).not.toContain('>学习任务<')
  })

  it('保留两处空态与左右两栏', () => {
    expect(source).toContain("emptyDescription('noData', '布置的学习内容')")
    expect(source).toContain("emptyDescription('noSelection')")
    expect(source).toContain('class="content-reader__layout"')
    expect(source).toContain('class="content-reader__sidebar"')
    expect(source).toContain('class="content-reader__main"')
  })

  it('尺寸全部 token 化', () => {
    expect(source).toContain('gap: var(--space-4);')
    expect(source).toContain('width: var(--content-reader-sidebar-width);')
    expect(source).toContain('padding: var(--space-1) var(--space-4) var(--space-6);')
    expect(source).not.toContain('gap: 20px;')
    expect(source).not.toContain('width: 300px;')
    expect(source).not.toContain('padding: 4px 16px 24px;')
  })
})
