<template>
  <div v-if="readonly" class="survey-text__value" :aria-label="question.stem">
    {{ modelValue || '—' }}
  </div>
  <el-input
    v-else
    type="textarea"
    :model-value="modelValue ?? ''"
    :rows="2"
    resize="vertical"
    placeholder="请输入答案"
    :aria-label="question.stem"
    @update:model-value="onChange"
  />
</template>

<script setup lang="ts">
import type { SurveyQuestionView } from '@/types/survey';

withDefaults(
  defineProps<{
    question: SurveyQuestionView;
    modelValue?: string;
    readonly?: boolean;
  }>(),
  { modelValue: '', readonly: false },
);

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
const onChange = (value: unknown) => emit('update:modelValue', typeof value === 'string' ? value : '');
</script>

<style scoped>
.survey-text__value {
  min-height: calc(var(--space-6) * 2);
  padding: var(--space-2) var(--space-3);
  color: var(--color-text-primary);
  font-size: var(--font-size-base);
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
