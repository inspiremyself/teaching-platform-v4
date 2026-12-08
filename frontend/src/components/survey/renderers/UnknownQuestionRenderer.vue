<template>
  <div class="survey-unknown">
    <span>暂不支持的题型</span>
    <span v-if="question.type" class="survey-unknown__type">{{ question.type }}</span>
  </div>
</template>

<script setup lang="ts">
import type { SurveyQuestionView } from '@/types/survey';

defineProps<{
  question: SurveyQuestionView;
  modelValue?: unknown;
  readonly?: boolean;
}>();
</script>

<style scoped>
.survey-unknown {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}

.survey-unknown__type {
  color: var(--color-text-secondary);
}
</style>
