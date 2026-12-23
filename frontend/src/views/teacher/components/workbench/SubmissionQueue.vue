<script setup lang="ts">
import type { QueueItemVM } from './types'
import { plainIndex } from '@/utils/tableIndex'

const props = withDefaults(
  defineProps<{
    items: QueueItemVM[]
    selectedId: number | string | null
    keyword: string
    statusFilter: string
    /** submission：学生提交队列；question：实验题项列表 */
    mode?: 'submission' | 'question'
    /** 第 3 行业务摘要形态；question 模式常用 'question' */
    summaryKind?: 'score' | 'answered' | 'question'
    /** question 模式是否显示搜索框（题项导航可关闭） */
    showSearch?: boolean
  }>(),
  { mode: 'submission', summaryKind: 'score', showSearch: undefined },
)
const emit = defineEmits<{
  'update:keyword': [value: string]
  'update:statusFilter': [value: string]
  select: [id: number | string]
}>()

const scoreText = (value: number | null | undefined): string => (value === null || value === undefined ? '—' : String(value))

const isQuestion = () => props.mode === 'question'
const hasSearch = () => props.showSearch ?? !isQuestion()
const headerTitle = () => (isQuestion() ? '题项列表' : '提交队列')
const headerHint = () => (isQuestion() ? '选择一个题项查看作答与评分。' : '选择一个学生进入逐题批改。')
const secondColumnLabel = () => (isQuestion() ? '题项' : '提交项')
const searchPlaceholder = () => (isQuestion() ? '搜索题项' : '搜索姓名或学号')
const emptyText = () => (isQuestion() ? '当前实验暂无题项' : '暂无提交记录')
</script>

<template>
  <section class="workbench-panel submission-queue">
    <header class="submission-queue__header">
      <h2>{{ headerTitle() }}</h2>
      <p>{{ headerHint() }}</p>
    </header>
    <div v-if="hasSearch()" class="submission-queue__filters">
      <el-input
        :model-value="keyword"
        :placeholder="searchPlaceholder()"
        clearable
        @update:model-value="emit('update:keyword', String($event))"
      />
      <el-select
        v-if="!isQuestion()"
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
          <span role="columnheader">{{ secondColumnLabel() }}</span>
        </div>
        <el-button
          v-for="(item, index) in items"
          :key="String(item.id)"
          class="app-custom-button submission-queue__item app-list-row"
          :class="{ 'is-active': String(item.id) === String(selectedId) }"
          @click="emit('select', item.id)"
        >
          <span class="app-list-index">{{ plainIndex(index) }}</span>
          <span class="submission-queue__item-main">
            <span class="submission-queue__name">
              {{ item.studentName }}<template v-if="item.studentNo"> / {{ item.studentNo }}</template>
            </span>
            <span v-if="item.statusLabel" class="submission-queue__status">{{ item.statusLabel }}</span>
            <span v-if="summaryKind === 'score'" class="submission-queue__scores">
              客观 {{ scoreText(item.objectiveScore) }} · 主观 {{ scoreText(item.manualScore) }} · 总分 {{ scoreText(item.totalScore) }}
            </span>
            <span v-else-if="summaryKind === 'answered'" class="submission-queue__scores">
              <template v-if="item.submittedAt">{{ item.submittedAt }} · </template>已答 {{ scoreText(item.answeredCount) }}/{{ scoreText(item.totalCount) }}
            </span>
            <span v-else-if="summaryKind === 'question' && item.questionMeta" class="submission-queue__scores">
              {{ item.questionMeta }}
            </span>
            <span v-if="item.draftFlag" class="submission-queue__draft">有未保存的评分</span>
            <span v-if="item.integrityCount" class="submission-queue__integrity">违规 {{ item.integrityCount }} 次</span>
          </span>
        </el-button>
        <p v-if="items.length === 0" class="submission-queue__empty">{{ emptyText() }}</p>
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
  padding: var(--space-3) var(--space-4xl);
  border-width: 0 0 var(--size-1);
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
  padding: var(--space-2xs) var(--space-2);
  background: var(--color-warning-soft);
  color: var(--color-warning-strong);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
}
</style>
