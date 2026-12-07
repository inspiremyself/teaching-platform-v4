import { computed, onMounted, onUnmounted, reactive, ref, watch, type Ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { ElMessage, ElMessageBox, ElNotification } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { examIntegrityReporter } from '@/utils/examIntegrityReporter'
import { exitExamFullscreen, isFullscreenApiSupported, requestExamFullscreen } from '@/utils/examFullscreen'
import {
  buildAutoSubmitAlert,
  buildIntegrityAlert,
  remainingViolationCountOf,
  type IntegrityAlert,
} from '@/utils/examIntegrityFeedback'
import type { ExamDetail } from '@/types/exam'
import type { ExamIntegrityEventType } from '@/types/enums'

interface ExamLockdownOptions {
  examId: string
  state: Ref<'A' | 'B' | 'C'>
  detail: Ref<ExamDetail | null>
  onAutoSubmitted: () => void
}

const BLUR_DEBOUNCE_MS = 300
const FULLSCREEN_FAILURE_MESSAGE = '当前浏览器无法满足全屏要求，请使用支持全屏的桌面浏览器；可安全离开本页并联系教师'

export function useExamLockdown(options: ExamLockdownOptions) {
  const authStore = useAuthStore()
  const active = computed(() => options.state.value === 'B' && options.detail.value?.lockdownEnabled === true)
  const requireFullscreen = computed(() => options.detail.value?.lockdownRequireFullscreen !== false)
  const blockCopyPaste = computed(() => options.detail.value?.lockdownBlockCopyPaste !== false)
  const showWatermark = computed(() => options.detail.value?.lockdownShowWatermark !== false)
  const maxLeaveCount = computed(() => options.detail.value?.lockdownMaxLeaveCount ?? 0)

  const isFullscreen = ref(typeof document !== 'undefined' && Boolean(document.fullscreenElement))
  const fullscreenPending = ref(false)
  const fullscreenSupported = ref(isFullscreenApiSupported())
  const fullscreenFailureReason = ref('')
  const serverLeaveCount = ref<number | null>(null)
  const serverViolationCount = ref<number | null>(null)
  const leaveCount = computed(() => serverLeaveCount.value)
  const violationCount = computed(() => serverViolationCount.value)
  const fullscreenExitCount = ref(0)
  const integrityAlert = ref<IntegrityAlert | null>(null)
  const maskVisible = computed(() => active.value && requireFullscreen.value
    && (!isFullscreen.value || fullscreenPending.value))
  const remainingViolationCount = computed(
    () => remainingViolationCountOf(serverViolationCount.value, maxLeaveCount.value),
  )
  const watermarkText = computed(() => {
    const user = authStore.user
    const who = [user?.displayName, user?.username].filter(Boolean).join(' / ')
    return `${who} · ${options.detail.value?.title ?? ''} · ${new Date().toLocaleString()}`
  })

  let hiddenAt: number | null = null
  let blurTimer = 0
  let leaveTracked = false
  let integrityNotification: ReturnType<typeof ElNotification> | null = null
  const observedCounts = new Map<string, number>()

  const showIntegrityAlert = (alert: IntegrityAlert) => {
    integrityAlert.value = alert
    integrityNotification?.close()
    integrityNotification = ElNotification({
      title: alert.title,
      message: alert.message,
      type: alert.tone === 'danger' ? 'error' : 'warning',
      customClass: `exam-integrity-notification exam-integrity-notification--${alert.tone}`,
      position: 'top-left',
      duration: 5000,
      showClose: true,
    })
  }

  const track = (type: ExamIntegrityEventType, payload: Record<string, unknown> = {}) => {
    const key = `${options.examId}:${type}`
    const observedCount = (observedCounts.get(key) ?? 0) + 1
    const alert = buildIntegrityAlert({
      eventType: type,
      observedCount,
      serverViolationCount: serverViolationCount.value,
      lockdownMaxLeaveCount: maxLeaveCount.value,
    })
    if (alert) {
      observedCounts.set(key, observedCount)
      showIntegrityAlert(alert)
    }
    examIntegrityReporter.track(type, payload)
  }

  const enterFullscreen = async (): Promise<boolean> => {
    fullscreenPending.value = true
    fullscreenFailureReason.value = ''
    try {
      const succeeded = await requestExamFullscreen()
      fullscreenSupported.value = isFullscreenApiSupported()
      isFullscreen.value = succeeded && Boolean(document.fullscreenElement)
      if (!succeeded) {
        fullscreenFailureReason.value = FULLSCREEN_FAILURE_MESSAGE
        ElMessage.error(FULLSCREEN_FAILURE_MESSAGE)
      }
      return succeeded
    } finally {
      fullscreenPending.value = false
    }
  }

  const exitFullscreen = async (): Promise<void> => {
    await exitExamFullscreen()
    isFullscreen.value = Boolean(document.fullscreenElement)
  }

  const continueExam = () => enterFullscreen()

  const onVisibilityChange = () => {
    if (!active.value) return
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now()
      track('VISIBILITY_HIDDEN')
      examIntegrityReporter.flushNow()
      return
    }
    const hiddenMs = hiddenAt == null ? 0 : Date.now() - hiddenAt
    hiddenAt = null
    track('VISIBILITY_VISIBLE', { hiddenMs })
  }

  const onFullscreenChange = () => {
    const current = Boolean(document.fullscreenElement)
    const previous = isFullscreen.value
    isFullscreen.value = current
    if (!active.value) return
    if (current) {
      track('FULLSCREEN_ENTER')
      fullscreenFailureReason.value = ''
      return
    }
    if (!previous) return
    track('FULLSCREEN_EXIT')
    fullscreenExitCount.value += 1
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
      serverLeaveCount.value = null
      serverViolationCount.value = null
      fullscreenExitCount.value = 0
      isFullscreen.value = Boolean(document.fullscreenElement)
      fullscreenSupported.value = isFullscreenApiSupported()
      examIntegrityReporter.start({
        examId: options.examId,
        onAutoSubmitted: () => {
          showIntegrityAlert(buildAutoSubmitAlert(false))
          options.onAutoSubmitted()
        },
        onAutoSubmitFailed: () => showIntegrityAlert(buildAutoSubmitAlert(true)),
        onLeaveCount: count => { serverLeaveCount.value = count },
        onViolationCount: count => { serverViolationCount.value = count },
      })
      track('EXAM_ENTER')
      return
    }
    if (previous) {
      if (!leaveTracked) finishSession('submitted')
      void exitFullscreen()
    }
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
    fullscreenSupported.value = isFullscreenApiSupported()
    document.addEventListener('visibilitychange', onVisibilityChange)
    document.addEventListener('fullscreenchange', onFullscreenChange)
    window.addEventListener('blur', onWindowBlur)
    window.addEventListener('focus', onWindowFocus)
    window.addEventListener('beforeunload', onBeforeUnload)
  })

  onUnmounted(() => {
    if (active.value && !leaveTracked) finishSession('route')
    integrityNotification?.close()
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
    violationCount,
    remainingViolationCount,
    fullscreenExitCount,
    fullscreenPending,
    fullscreenSupported,
    fullscreenFailureReason,
    integrityAlert,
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
