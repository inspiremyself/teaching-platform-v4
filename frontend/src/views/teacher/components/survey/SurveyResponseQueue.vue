<template>
  <section class="workbench-panel submission-queue survey-response-queue">
    <header class="submission-queue__header">
      <h2>答卷队列</h2>
      <p>选择一个学生查看逐题作答。</p>
    </header>
    <div class="submission-queue__filters">
      <el-input
        :model-value="keyword"
        placeholder="搜索姓名或学号"
        clearable
        @update:model-value="emit('update:keyword', String($event))"
      />
    </div>
    <div class="submission-queue__list survey-response-queue__list">
      <div class="app-list-table survey-response-queue__table">
        <div class="app-list-head" role="row">
          <span class="app-list-index" role="columnheader">序号</span>
          <span role="columnheader">答卷</span>
        </div>
        <button
          v-for="(item, index) in items"
          :key="item.id"
          type="button"
          class="survey-response-queue__item app-list-row"
          :class="{ 'is-active': item.id === selectedId }"
          @click="emit('select', item.id)"
        >
          <span class="app-list-index">{{ plainIndex(index) }}</span>
          <span class="survey-response-queue__item-main">
            <span class="survey-response-queue__name">{{ item.studentName }}<template v-if="item.studentNo"> / {{ item.studentNo }}</template></span>
            <span class="survey-response-queue__meta">
              {{ formatDateTime(item.submittedAt) }} · 已答 {{ item.answeredCount }}/{{ item.totalCount }}
            </span>
            <span class="survey-response-queue__status">{{ item.statusLabel }}</span>
          </span>
        </button>
        <p v-if="items.length === 0" class="survey-response-queue__empty">暂无答卷</p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { plainIndex } from '@/utils/tableIndex';
import { formatDateTime } from '@/utils/format';
import type { SurveyQueueItem } from '@/composables/useSurveyResponseWorkspace';

defineProps<{
  items: SurveyQueueItem[];
  selectedId: number | null;
  keyword: string;
}>();

const emit = defineEmits<{
  'update:keyword': [value: string];
  select: [id: number];
}>();
</script>

<style scoped>
.survey-response-queue__list {
  --app-list-columns: var(--list-columns-score-simple);
}

.survey-response-queue__item.app-list-row {
  background: var(--color-surface);
  text-align: left;
  cursor: pointer;
}

.survey-response-queue__item.is-active {
  border-color: var(--wb-primary);
  background: var(--wb-primary-soft);
}

.survey-response-queue__item-main {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
}

.survey-response-queue__name {
  color: var(--wb-text);
  font-weight: 700;
}

.survey-response-queue__meta {
  color: var(--wb-muted);
  font-size: var(--font-size-xs);
}

.survey-response-queue__status {
  color: var(--wb-primary);
  font-size: var(--font-size-xs);
}

.survey-response-queue__empty {
  padding: var(--space-4);
  color: var(--wb-muted);
  font-size: var(--font-size-sm);
}
</style>
