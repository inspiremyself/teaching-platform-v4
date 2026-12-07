/**
 * 考试完整性事件上报队列（技术方案 D14）。
 *
 * 模块级单例：同一时刻只允许一场考试作答会话激活。正常批量走 request.ts 的 axios 通道，
 * 关闭页面仅调用 flushNow 尽力发送，不使用 fetch keepalive，也不改实验 behaviorCollector。
 */
import { reportExamIntegrityEvents } from '@/api/exams'
import type { ExamIntegrityEventItem, ExamIntegrityIngestResult } from '@/types/exam'
import type { ExamIntegrityEventType } from '@/types/enums'

const FLUSH_INTERVAL_MS = 5000
const HEARTBEAT_INTERVAL_MS = 60000
const BATCH_SIZE = 20
const MAX_BATCH_SIZE = 100
const MAX_RETRY = 3

interface ReporterOptions {
  examId: number | string
  onAutoSubmitted?: () => void
  onAutoSubmitFailed?: () => void
  onLeaveCount?: (count: number) => void
  onViolationCount?: (count: number) => void
}

const state = {
  started: false,
  closed: false,
  examId: '' as string,
  queue: [] as ExamIntegrityEventItem[],
  retryByUuid: new Map<string, number>(),
  flushTimer: 0,
  heartbeatTimer: 0,
  retryTimer: 0,
  flushing: false,
  generation: 0,
  onAutoSubmitted: undefined as (() => void) | undefined,
  onAutoSubmitFailed: undefined as (() => void) | undefined,
  onLeaveCount: undefined as ((count: number) => void) | undefined,
  onViolationCount: undefined as ((count: number) => void) | undefined,
}

/** 与 behaviorCollector 同构的降级 UUID：非安全上下文也可生成幂等键。 */
const newEventUuid = (): string => {
  const webCrypto = typeof crypto !== 'undefined' ? crypto : undefined
  if (webCrypto && typeof webCrypto.randomUUID === 'function') {
    return webCrypto.randomUUID()
  }
  const bytes = new Uint8Array(16)
  if (webCrypto && typeof webCrypto.getRandomValues === 'function') {
    webCrypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256)
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16)}`
}

const scheduleRetry = () => {
  if (state.retryTimer || state.closed || state.queue.length === 0) return
  const maxRetries = Math.max(...state.queue.map(item => state.retryByUuid.get(item.eventUuid) ?? 0))
  const delayMs = Math.min(8000, 1000 * 2 ** Math.max(1, maxRetries))
  state.retryTimer = window.setTimeout(() => {
    state.retryTimer = 0
    void flush()
  }, delayMs)
}

/** 正常批量发送；失败按 uuid 计重试次数，超过 3 次丢弃，不阻断作答。 */
const flush = async (): Promise<void> => {
  if (!state.started || state.closed || state.flushing || state.queue.length === 0) return
  const generation = state.generation
  const batch = state.queue.slice(0, MAX_BATCH_SIZE)
  state.flushing = true
  let succeeded = false
  try {
    const result: ExamIntegrityIngestResult = await reportExamIntegrityEvents(state.examId, batch)
    if (generation !== state.generation) return
    succeeded = true
    state.queue = state.queue.slice(batch.length)
    batch.forEach(item => state.retryByUuid.delete(item.eventUuid))
    state.onLeaveCount?.(result.leaveCount)
    state.onViolationCount?.(result.violationCount)
    if (result.autoSubmitted) state.onAutoSubmitted?.()
    if (result.autoSubmitFailed) state.onAutoSubmitFailed?.()
    if (result.closed || result.disabled) examIntegrityReporter.stop()
  } catch {
    if (generation !== state.generation) return
    const survivors: ExamIntegrityEventItem[] = []
    for (const item of batch) {
      const retries = (state.retryByUuid.get(item.eventUuid) ?? 0) + 1
      if (retries <= MAX_RETRY) {
        state.retryByUuid.set(item.eventUuid, retries)
        survivors.push(item)
      } else {
        state.retryByUuid.delete(item.eventUuid)
      }
    }
    state.queue = [...survivors, ...state.queue.slice(batch.length)]
    scheduleRetry()
  } finally {
    if (generation === state.generation) {
      state.flushing = false
      if (succeeded && state.started && !state.closed && state.queue.length >= BATCH_SIZE) void flush()
    }
  }
}

const heartbeatTick = () => {
  if (document.visibilityState !== 'visible') return
  examIntegrityReporter.track('HEARTBEAT')
}

const onBeforeUnload = () => {
  examIntegrityReporter.flushNow()
}

export const examIntegrityReporter = {
  start(options: ReporterOptions) {
    this.stop()
    state.started = true
    state.closed = false
    state.generation += 1
    state.examId = String(options.examId)
    state.queue = []
    state.retryByUuid.clear()
    state.onAutoSubmitted = options.onAutoSubmitted
    state.onAutoSubmitFailed = options.onAutoSubmitFailed
    state.onLeaveCount = options.onLeaveCount
    state.onViolationCount = options.onViolationCount
    state.flushTimer = window.setInterval(() => void flush(), FLUSH_INTERVAL_MS)
    state.heartbeatTimer = window.setInterval(heartbeatTick, HEARTBEAT_INTERVAL_MS)
    window.addEventListener('beforeunload', onBeforeUnload)
  },

  stop() {
    state.started = false
    state.closed = true
    state.generation += 1
    state.flushing = false
    if (state.flushTimer) {
      window.clearInterval(state.flushTimer)
      state.flushTimer = 0
    }
    if (state.heartbeatTimer) {
      window.clearInterval(state.heartbeatTimer)
      state.heartbeatTimer = 0
    }
    if (state.retryTimer) {
      window.clearTimeout(state.retryTimer)
      state.retryTimer = 0
    }
    window.removeEventListener('beforeunload', onBeforeUnload)
    state.queue = []
    state.retryByUuid.clear()
    state.onAutoSubmitted = undefined
    state.onAutoSubmitFailed = undefined
    state.onLeaveCount = undefined
    state.onViolationCount = undefined
  },

  track(type: ExamIntegrityEventType, payload: Record<string, unknown> = {}) {
    if (!state.started || state.closed) return
    state.queue.push({
      eventUuid: newEventUuid(),
      eventType: type,
      occurredAt: new Date().toISOString(),
      payload,
    })
    if (state.queue.length >= BATCH_SIZE) void flush()
  },

  flushNow() {
    void flush()
  },

  isActive() {
    return state.started && !state.closed
  },
}
