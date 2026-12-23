<template>
  <section class="exam-integrity-panel" v-loading="loading">
    <header class="exam-integrity-panel__header">
      <div>
        <h2>考试行为记录</h2>
        <p>以下为浏览器内可观测行为，仅作为复核线索，不代表已确认作弊；同一次动作 3 秒内去重合并计为一次违规。</p>
      </div>
      <span class="exam-integrity-panel__total">共 {{ total }} 条</span>
    </header>

    <div v-if="summary" class="exam-integrity-panel__metrics">
      <div class="exam-integrity-panel__metric">
        <span>违规离开</span>
        <strong>{{ summary.violationCount }}</strong>
      </div>
      <div class="exam-integrity-panel__metric">
        <span>离开页面</span>
        <strong>{{ summary.leaveCount }}</strong>
      </div>
      <div class="exam-integrity-panel__metric">
        <span>窗口失焦</span>
        <strong>{{ summary.blurCount }}</strong>
      </div>
      <div class="exam-integrity-panel__metric">
        <span>复制拦截</span>
        <strong>{{ summary.copyBlockedCount }}</strong>
      </div>
      <div class="exam-integrity-panel__metric">
        <span>粘贴拦截</span>
        <strong>{{ summary.pasteBlockedCount }}</strong>
      </div>
      <div class="exam-integrity-panel__metric">
        <span>退出全屏</span>
        <strong>{{ summary.fullscreenExitCount }}</strong>
      </div>
      <div class="exam-integrity-panel__metric">
        <span>会话变更</span>
        <strong>{{ summary.sessionChangeCount }}</strong>
      </div>
    </div>

    <p v-if="summary?.autoSubmitted" class="exam-integrity-panel__auto">
      因违规自动交卷：{{ formatShortDateTime(summary.autoSubmittedAt, { fallback: '时间待同步' }) }}
    </p>

    <div v-if="events.length" class="exam-integrity-panel__timeline">
      <article v-for="(event, index) in events" :key="`${event.eventType}-${index}`" class="exam-integrity-panel__event">
        <div class="exam-integrity-panel__event-head">
          <strong class="app-table-title-cell" :title="eventLabel(event.eventType)">{{ eventLabel(event.eventType) }}</strong>
          <span>{{ formatShortDateTime(event.occurredAt, { fallback: '时间待同步' }) }}</span>
        </div>
        <p class="exam-integrity-panel__event-meta">
          {{ event.clientIp || 'IP 未记录' }} · {{ event.userAgent || 'UA 未记录' }}
        </p>
        <p v-if="payloadText(event.payload)" class="exam-integrity-panel__event-payload">
          {{ payloadText(event.payload) }}
        </p>
      </article>
    </div>
    <p v-else class="exam-integrity-panel__empty">无违规记录</p>
  </section>
</template>

<script setup lang="ts">
import { formatShortDateTime } from '@/utils/format'
import type { ExamIntegritySummary, ExamIntegrityTimelineEvent } from '@/types/exam'

const props = withDefaults(defineProps<{
  summary: ExamIntegritySummary | null
  events: ExamIntegrityTimelineEvent[]
  total: number
  loading: boolean
}>(), {
  summary: null,
  events: () => [],
  total: 0,
  loading: false,
})

const eventLabels: Record<string, string> = {
  EXAM_ENTER: '进入考试',
  EXAM_LEAVE: '离开考试',
  FULLSCREEN_ENTER: '进入全屏',
  FULLSCREEN_EXIT: '退出全屏',
  VISIBILITY_HIDDEN: '页面隐藏',
  VISIBILITY_VISIBLE: '页面恢复',
  WINDOW_BLUR: '窗口失焦',
  WINDOW_FOCUS: '窗口聚焦',
  COPY_BLOCKED: '复制被拦截',
  CUT_BLOCKED: '剪切被拦截',
  PASTE_BLOCKED: '粘贴被拦截',
  PASTE_ALLOWED: '粘贴发生',
  CONTEXTMENU_BLOCKED: '右键菜单被拦截',
  DRAG_BLOCKED: '拖拽被拦截',
  SESSION_CHANGED: '登录会话变更',
  HEARTBEAT: '活跃心跳',
  AUTO_SUBMIT_TRIGGERED: '触发自动交卷',
}

const eventLabel = (type: string) => eventLabels[type] ?? type

const payloadText = (payload: Record<string, unknown>): string => {
  const keys = ['hiddenMs', 'pastedLength', 'blocked', 'leaveCount', 'maxLeaveCount', 'reason', 'clockAdjusted']
  const parts = keys
    .filter(key => payload[key] !== undefined && payload[key] !== null)
    .map(key => `${key}=${String(payload[key])}`)
  return parts.join(' · ')
}

void props
</script>

<style scoped>
.exam-integrity-panel {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  padding: var(--space-4);
}

.exam-integrity-panel__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
}

.exam-integrity-panel__header h2 {
  margin: 0;
  font-size: var(--font-size-lg);
  color: var(--color-text-primary);
}

.exam-integrity-panel__header p {
  margin: var(--space-1) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.exam-integrity-panel__total {
  border-radius: var(--radius-pill);
  padding: var(--space-1) var(--space-2xl);
  background: var(--color-bg-app);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
}

.exam-integrity-panel__metrics {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: var(--space-2);
  margin-top: var(--space-3);
}

.exam-integrity-panel__metric {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-2);
  border-radius: var(--radius-md);
  background: var(--color-bg-app);
}

.exam-integrity-panel__metric span {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}

.exam-integrity-panel__metric strong {
  color: var(--color-warning-strong);
  font-size: var(--font-size-lg);
}

.exam-integrity-panel__auto {
  margin: var(--space-3) 0 0;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  background: var(--color-warning-soft);
  color: var(--color-warning-strong);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-bold);
}

.exam-integrity-panel__timeline {
  max-height: var(--size-320);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-top: var(--space-3);
}

.exam-integrity-panel__event {
  border-left: 3px solid var(--color-warning-strong);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  background: var(--color-bg-app);
}

.exam-integrity-panel__event-head {
  display: flex;
  justify-content: space-between;
  gap: var(--space-2);
  color: var(--color-text-primary);
  font-size: var(--font-size-sm);
}

.exam-integrity-panel__event-meta,
.exam-integrity-panel__event-payload {
  margin: var(--space-1) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  line-height: var(--line-height-caption);
}

.exam-integrity-panel__empty {
  margin: var(--space-3) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

@media (max-width: 1024px) {
  .exam-integrity-panel__metrics {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
