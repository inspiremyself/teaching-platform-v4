/**
 * 学生端考试模式锁定（技术方案 D15–D17）。
 *
 * 只做浏览器内可观测行为记录与视觉约束：全屏请求必须由用户手势触发，失败或移动端降级为仅记录；
 * 阈值判定、会话拦截和自动交卷全部由服务端完成，前端计数只用于提示。
 */
import { computed, onMounted, onUnmounted, reactive, ref, watch, type Ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { examIntegrityReporter } from '@/utils/examIntegrityReporter'
import type { ExamDetail } from '@/types/exam'

interface ExamLockdownOptions {
  examId: string
  state: Ref<'A' | 'B' | 'C'>
  detail: Ref<ExamDetail | null>
  onAutoSubmitted: () => void
}

const BLUR_DEBOUNCE_MS = 300

export function useExamLockdown(options: ExamLockdownOptions) {
  const authStore = useAuthStore()
  const active = computed(() => options.state.value === 'B' && options.detail.value?.lockdownEnabled === true)
  const requireFullscreen = computed(() => options.detail.value?.lockdownRequireFullscreen !== false)
  const blockCopyPaste = computed(() => options.detail.value?.lockdownBlockCopyPaste !== false)
  const showWatermark = computed(() => options.detail.value?.lockdownShowWatermark !== false)
  const maxLeaveCount = computed(() => options.detail.value?.lockdownMaxLeaveCount ?? 0)

  const isFullscreen = ref(false)
  const fullscreenPending = ref(false)
  const leaveCount = ref(0)
  const fullscreenExitCount = ref(0)
  const maskVisible = ref(false)
  const fullscreenSupported = ref(
    typeof document !== 'undefined'
      && typeof document.documentElement.requestFullscreen === 'function'
      && !window.matchMedia('(pointer: coarse)').matches,
  )

  const remainingLeaveCount = computed(() =>
    maxLeaveCount.value > 0 ? Math.max(maxLeaveCount.value - leaveCount.value, 0) : null,
  )
  const watermarkText = computed(() => {
    const user = authStore.user
    const who = [user?.displayName, user?.username].filter(Boolean).join(' / ')
    return `${who} · ${options.detail.value?.title ?? ''} · ${new Date().toLocaleString()}`
  })

  let hiddenAt: number | null = null
  let blurTimer = 0
  let leaveTracked = false

  const track = (type: Parameters<typeof examIntegrityReporter.track>[0], payload: Record<string, unknown> = {}) => {
    examIntegrityReporter.track(type, payload)
  }

  const enterFullscreen = async (): Promise<boolean> => {
    if (!fullscreenSupported.value) return false
    fullscreenPending.value = true
    try {
      await document.documentElement.requestFullscreen()
      isFullscreen.value = true
      maskVisible.value = false
      return true
    } catch {
      fullscreenSupported.value = false
      isFullscreen.value = false
      maskVisible.value = false
      ElMessage.warning('无法进入全屏，已改为仅记录行为，不影响作答')
      return false
    } finally {
      fullscreenPending.value = false
    }
  }

  const exitFullscreen = async (): Promise<void> => {
    if (!document.fullscreenElement) return
    try {
      await document.exitFullscreen()
    } catch {
      // 浏览器可能拒绝非手势触发的退出，忽略即可，不影响交卷流程。
    }
  }

  const continueExam = () => {
    void enterFullscreen()
  }

  const onVisibilityChange = () => {
    if (!active.value) return
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now()
      track('VISIBILITY_HIDDEN')
      leaveCount.value += 1
      examIntegrityReporter.flushNow()
      ElMessage.warning(`已记录第 ${leaveCount.value} 次离开`)
      return
    }
    const hiddenMs = hiddenAt == null ? 0 : Date.now() - hiddenAt
    hiddenAt = null
    track('VISIBILITY_VISIBLE', { hiddenMs })
  }

  const onFullscreenChange = () => {
    const current = Boolean(document.fullscreenElement)
    if (current === isFullscreen.value) return
    isFullscreen.value = current
    if (!active.value) return
    if (current) {
      track('FULLSCREEN_ENTER')
      maskVisible.value = false
      return
    }
    track('FULLSCREEN_EXIT')
    fullscreenExitCount.value += 1
    if (requireFullscreen.value && fullscreenSupported.value) {
      maskVisible.value = true
    }
  }

  const onWindowBlur = () => {
    if (!active.value) return
    window.clearTimeout(blurTimer)
    blurTimer = window.setTimeout(() => track('WINDOW_BLUR'), BLUR_DEBOUNCE_MS)
  }

  const onWindowFocus = () => {
    if (!active.value) return
    window.clearTimeout(blurTimer)
    blurTimer = window.setTimeout(() => track('WINDOW_FOCUS'), BLUR_DEBOUNCE_MS)
  }

  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    if (!active.value) return
    event.preventDefault()
    event.returnValue = ''
    track('EXAM_LEAVE', { reason: 'unload' })
    examIntegrityReporter.flushNow()
  }

  const onCopy = (event: ClipboardEvent) => {
    if (!active.value || !blockCopyPaste.value) return
    event.preventDefault()
    track('COPY_BLOCKED')
  }

  const onCut = (event: ClipboardEvent) => {
    if (!active.value || !blockCopyPaste.value) return
    event.preventDefault()
    track('CUT_BLOCKED')
  }

  const onPaste = (event: ClipboardEvent) => {
    if (!active.value) return
    if (blockCopyPaste.value) {
      event.preventDefault()
      track('PASTE_BLOCKED')
      return
    }
    track('PASTE_ALLOWED', { pastedLength: event.clipboardData?.getData('text').length ?? 0 })
  }

  const onContextMenu = (event: Event) => {
    if (!active.value || !blockCopyPaste.value) return
    event.preventDefault()
    track('CONTEXTMENU_BLOCKED')
  }

  const onDragStart = (event: Event) => {
    if (!active.value || !blockCopyPaste.value) return
    event.preventDefault()
    track('DRAG_BLOCKED')
  }

  const finishSession = (reason: 'route' | 'submitted') => {
    track('EXAM_LEAVE', { reason })
    examIntegrityReporter.flushNow()
    examIntegrityReporter.stop()
    leaveTracked = true
  }

  watch(active, (now, previous) => {
    if (now) {
      leaveTracked = false
      leaveCount.value = 0
      fullscreenExitCount.value = 0
      isFullscreen.value = Boolean(document.fullscreenElement)
      // 用户手势触发的 requestFullscreen 仍在等待 Promise，不能提前判定为不支持。
      fullscreenSupported.value = fullscreenSupported.value && (isFullscreen.value || fullscreenPending.value)
      if (!fullscreenSupported.value) {
        ElMessage.warning('当前设备不支持强制全屏，已改为仅记录行为')
      }
      maskVisible.value = active.value && requireFullscreen.value && !isFullscreen.value
        && fullscreenSupported.value && !fullscreenPending.value
      examIntegrityReporter.start({
        examId: options.examId,
        onAutoSubmitted: options.onAutoSubmitted,
        onAutoSubmitFailed: () => ElMessage.warning('自动交卷失败，请联系教师'),
        onLeaveCount: count => { leaveCount.value = count },
      })
      track('EXAM_ENTER')
      return
    }
    if (previous && !leaveTracked) finishSession('submitted')
    maskVisible.value = false
  })

  onBeforeRouteLeave(async () => {
    if (!active.value) return true
    try {
      await ElMessageBox.confirm('离开将记录违规，确认离开？', '提示', {
        type: 'warning',
        confirmButtonText: '确认离开',
        cancelButtonText: '继续作答',
      })
    } catch {
      return false
    }
    finishSession('route')
    return true
  })

  onMounted(() => {
    isFullscreen.value = Boolean(document.fullscreenElement)
    document.addEventListener('visibilitychange', onVisibilityChange)
    document.addEventListener('fullscreenchange', onFullscreenChange)
    window.addEventListener('blur', onWindowBlur)
    window.addEventListener('focus', onWindowFocus)
    window.addEventListener('beforeunload', onBeforeUnload)
  })

  onUnmounted(() => {
    if (active.value && !leaveTracked) finishSession('route')
    window.clearTimeout(blurTimer)
    document.removeEventListener('visibilitychange', onVisibilityChange)
    document.removeEventListener('fullscreenchange', onFullscreenChange)
    window.removeEventListener('blur', onWindowBlur)
    window.removeEventListener('focus', onWindowFocus)
    window.removeEventListener('beforeunload', onBeforeUnload)
    examIntegrityReporter.stop()
  })

  return reactive({
    active,
    requireFullscreen,
    showWatermark,
    blockCopyPaste,
    maxLeaveCount,
    isFullscreen,
    leaveCount,
    remainingLeaveCount,
    fullscreenExitCount,
    maskVisible,
    watermarkText,
    enterFullscreen,
    exitFullscreen,
    continueExam,
    onCopy,
    onCut,
    onPaste,
    onContextMenu,
    onDragStart,
  })
}

export type ExamLockdown = ReturnType<typeof useExamLockdown>
