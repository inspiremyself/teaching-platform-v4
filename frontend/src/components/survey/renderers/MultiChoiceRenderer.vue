<template>
  <div :class="['survey-multi', { 'is-readonly': readonly }]">
    <div v-if="!readonly" class="survey-multi__hint">
      <span>{{ hintText }}</span>
      <span v-if="exclusiveLabel && !exclusiveSelected" class="survey-multi__exclusive">含排他项：{{ exclusiveLabel }}</span>
    </div>
    <div class="survey-multi__options">
      <AppChoiceOptionCard
        v-for="option in question.options"
        :key="option.key"
        :option-key="option.key"
        :label="option.label"
        :selected="selected.includes(option.key)"
        :disabled="isOptionDisabled(option.key)"
        tone="student"
        :state-text="selected.includes(option.key) ? '已选择' : '点击勾选'"
        :aria-label="`${question.stem}，${option.label}`"
        @toggle="onToggle(option.key)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import AppChoiceOptionCard from '@/components/ui/AppChoiceOptionCard.vue';
import { applyMultiSelection, remainingSelections } from '@/utils/surveyForm';
import type { SurveyQuestionView } from '@/types/survey';

const props = withDefaults(
  defineProps<{
    question: SurveyQuestionView;
    modelValue?: string[];
    readonly?: boolean;
  }>(),
  { modelValue: () => [], readonly: false },
);

const emit = defineEmits<{ 'update:modelValue': [value: string[]] }>();

const selected = computed(() => (Array.isArray(props.modelValue) ? props.modelValue : []));
const remaining = computed(() => remainingSelections(props.question.maxSelect, selected.value));
const exclusiveLabel = computed(() =>
  props.question.options.find(option => option.key === props.question.exclusiveOptionKey)?.label ?? '',
);
const exclusiveSelected = computed(() =>
  Boolean(props.question.exclusiveOptionKey) && selected.value.includes(props.question.exclusiveOptionKey!),
);
const hintText = computed(() => {
  if (exclusiveSelected.value) {
    return `已选择排他项「${exclusiveLabel.value}」，其他选项不可同时选择`;
  }
  return props.question.maxSelect ? `还可选择 ${remaining.value} 项` : '可多选';
});
const isOptionDisabled = (key: string): boolean =>
  props.readonly || (exclusiveSelected.value && key !== props.question.exclusiveOptionKey);

const onToggle = (key: string) => {
  if (isOptionDisabled(key)) {
    return;
  }
  const current = selected.value;
  const next = current.includes(key) ? current.filter(item => item !== key) : [...current, key];
  emit('update:modelValue', applyMultiSelection(
    props.question.maxSelect,
    current,
    next,
    props.question.exclusiveOptionKey,
  ));
};
</script>

<style scoped>
.survey-multi__hint {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}

.survey-multi__exclusive {
  color: var(--color-warning-strong);
}

.survey-multi__options {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  margin-top: var(--space-2);
}
</style>
