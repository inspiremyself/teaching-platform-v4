<template>
  <div :class="['survey-single', { 'is-readonly': readonly }]">
    <div class="survey-single__options">
      <AppChoiceOptionCard
        v-for="option in question.options"
        :key="option.key"
        :option-key="option.key"
        :label="option.label"
        :selected="selected === option.key"
        :disabled="readonly"
        tone="student"
        :state-text="selected === option.key ? '已选择' : '点击选择'"
        :stacked="stacked"
        :aria-label="`${question.stem}，${option.label}`"
        @toggle="onToggle(option.key)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import AppChoiceOptionCard from '@/components/ui/AppChoiceOptionCard.vue';
import type { SurveyQuestionView } from '@/types/survey';

const props = withDefaults(
  defineProps<{
    question: SurveyQuestionView;
    modelValue?: string;
    readonly?: boolean;
    stacked?: boolean;
  }>(),
  { modelValue: '', readonly: false, stacked: false },
);

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const selected = computed(() => props.modelValue ?? '');
const onToggle = (key: string) => {
  if (props.readonly) {
    return;
  }
  emit('update:modelValue', key);
};
</script>

<style scoped>
.survey-single {
  display: block;
  width: 100%;
}

.survey-single__options {
  display: grid;
  grid-template-columns: repeat(var(--survey-option-count, 1), minmax(0, 1fr));
  gap: var(--space-2);
}
</style>
