import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  exitExamFullscreen,
  isFullscreenApiSupported,
  requestExamFullscreen,
} from '@/utils/examFullscreen'

interface DocumentStub {
  documentElement: { requestFullscreen?: ReturnType<typeof vi.fn> }
  exitFullscreen?: ReturnType<typeof vi.fn>
  fullscreenElement: object | null
  onfullscreenchange?: null
}

function stubDocument(overrides: Partial<DocumentStub> = {}) {
  const documentStub: DocumentStub = {
    documentElement: { requestFullscreen: vi.fn() },
    exitFullscreen: vi.fn(),
    fullscreenElement: null,
    onfullscreenchange: null,
    ...overrides,
  }
  vi.stubGlobal('document', documentStub)
  return documentStub
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('examFullscreen', () => {
  it('只按 Fullscreen API 检测能力，不使用触屏或窗口尺寸启发式', () => {
    const matchMedia = vi.fn()
    vi.stubGlobal('window', { matchMedia, innerWidth: 320 })
    const documentStub = stubDocument()

    expect(isFullscreenApiSupported()).toBe(true)
    expect(matchMedia).not.toHaveBeenCalled()

    delete documentStub.documentElement.requestFullscreen
    expect(isFullscreenApiSupported()).toBe(false)
  })

  it('已经处于全屏时不重复请求并直接成功', async () => {
    const documentStub = stubDocument({ fullscreenElement: {} })

    await expect(requestExamFullscreen()).resolves.toBe(true)
    expect(documentStub.documentElement.requestFullscreen).not.toHaveBeenCalled()
  })

  it('请求成功后会再次校验 fullscreenElement', async () => {
    const documentStub = stubDocument()
    documentStub.documentElement.requestFullscreen!.mockImplementation(async () => {
      documentStub.fullscreenElement = {}
    })

    await expect(requestExamFullscreen()).resolves.toBe(true)
    expect(documentStub.documentElement.requestFullscreen).toHaveBeenCalledOnce()
  })

  it('Promise  resolve 但未进入真实全屏时仍失败', async () => {
    const documentStub = stubDocument()
    documentStub.documentElement.requestFullscreen!.mockResolvedValue(undefined)

    await expect(requestExamFullscreen()).resolves.toBe(false)
  })

  it('请求被拒绝或 API 缺失时返回 false', async () => {
    const rejected = stubDocument()
    rejected.documentElement.requestFullscreen!.mockRejectedValue(new Error('denied'))
    await expect(requestExamFullscreen()).resolves.toBe(false)

    stubDocument({ documentElement: {} })
    await expect(requestExamFullscreen()).resolves.toBe(false)
  })

  it('仅在真实全屏时退出，退出失败不改变业务结果', async () => {
    const documentStub = stubDocument({ fullscreenElement: {} })
    documentStub.exitFullscreen!.mockImplementation(async () => {
      documentStub.fullscreenElement = null
    })
    await exitExamFullscreen()
    expect(documentStub.exitFullscreen).toHaveBeenCalledOnce()

    documentStub.fullscreenElement = {}
    documentStub.exitFullscreen!.mockRejectedValue(new Error('unsupported'))
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    await expect(exitExamFullscreen()).resolves.toBeUndefined()

    documentStub.fullscreenElement = null
    documentStub.exitFullscreen!.mockClear()
    await exitExamFullscreen()
    expect(documentStub.exitFullscreen).not.toHaveBeenCalled()
  })
})
