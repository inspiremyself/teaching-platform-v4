<script setup lang="ts">
import type { QueueItemVM } from './types'
import { plainIndex } from '@/utils/tableIndex'

defineProps<{
  items: QueueItemVM[]
  selectedId: number | string | null
  keyword: string
  statusFilter: string
}>()
const emit = defineEmits<{
  'update:keyword': [value: string]
  'update:statusFilter': [value: string]
  select: [id: number | string]
}>()

const scoreText = (value: number | null): string => (value === null ? '—' : String(value))
</script>

<template>
  <section class="workbench-panel submission-queue">
    <header class="submission-queue__header">
      <h2>提交队列</h2>
      <p>选择一个学生进入逐题批改。</p>
    </header>
    <div class="submission-queue__filters">
      <el-input
        :model-value="keyword"
        placeholder="搜索学生姓名"
        clearable
        @update:model-value="emit('update:keyword', String($event))"
      />
      <el-select
        :model-value="statusFilter"
        clearable
        placeholder="全部状态"
        @update:model-value="emit('update:statusFilter', String($event ?? ''))"
      >
        <el-option v-for="status in [...new Set(items.map(item => item.status))]" :key="status" :label="items.find(item => item.status === status)?.statusLabel ?? status" :value="status" />
      </el-select>
    </div>
    <div class="submission-queue__list">
      <div class="submission-queue__table app-list-table">
        <div class="app-list-head" role="row">
          <span class="app-list-index" role="columnheader">序号</span>
          <span role="columnheader">提交项</span>
        </div>
        <button
          v-for="(item, index) in items"
          :key="String(item.id)"
          type="button"
          class="submission-queue__item app-list-row"
          :class="{ 'is-active': String(item.id) === String(selectedId) }"
          @click="emit('select', item.id)"
        >
          <span class="app-list-index">{{ plainIndex(index) }}</span>
          <span class="submission-queue__item-main">
            <span class="submission-queue__name">
              {{ item.studentName }}<template v-if="item.studentNo"> / {{ item.studentNo }}</template>
            </span>
            <span class="submission-queue__status">{{ item.statusLabel }}</span>
            <span class="submission-queue__scores">
              客观 {{ scoreText(item.objectiveScore) }} · 主观 {{ scoreText(item.manualScore) }} · 总分 {{ scoreText(item.totalScore) }}
            </span>
            <span v-if="item.draftFlag" class="submission-queue__draft">有未保存的评分</span>
            <span v-if="item.integrityCount" class="submission-queue__integrity">违规 {{ item.integrityCount }} 次</span>
          </span>
        </button>
        <p v-if="items.length === 0" class="submission-queue__empty">暂无提交记录</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.submission-queue__list {
  --app-list-columns: var(--list-columns-score-simple);
  display: block;
  gap: 0;
}

.submission-queue__item.app-list-row {
  gap: var(--space-3);
  padding: var(--space-3) 14px;
  border-width: 0 0 1px;
  border-style: solid;
  border-color: var(--color-border-soft);
  border-radius: 0;
  background: var(--color-surface);
  text-align: left;
  cursor: pointer;
}

.submission-queue__item.is-active {
  border-color: var(--wb-primary);
  background: var(--wb-primary-soft);
}

.submission-queue__item-main {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
}

.submission-queue__integrity {
  display: inline-flex;
  align-items: center;
  border-radius: var(--radius-pill);
  padding: 2px 8px;
  background: var(--color-warning-soft);
  color: var(--color-warning-strong);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
}
</style>
