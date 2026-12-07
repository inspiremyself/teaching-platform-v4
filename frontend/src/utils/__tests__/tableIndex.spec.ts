import { describe, expect, it } from 'vitest'
import { indexWithPage, plainIndex } from '../tableIndex'

describe('列表序号工具', () => {
  it('第一页从 1 起算', () => {
    expect(indexWithPage(1, 10)(0)).toBe(1)
  })

  it('第三页按 page size 偏移', () => {
    expect(indexWithPage(3, 10)(2)).toBe(23)
  })

  it('不同 page size 不影响首行', () => {
    expect(indexWithPage(1, 20)(0)).toBe(1)
  })

  it('无分页列表从 1 起算', () => {
    expect(plainIndex(0)).toBe(1)
  })
})
