<template>
  <div class="survey-multi">
    <div v-if="!readonly" class="survey-multi__hint">
      <span v-if="question.maxSelect">还可选择 {{ remaining }} 项</span>
      <span v-else>可多选</span>
      <span v-if="exclusiveLabel" class="survey-multi__exclusive">含排他项：{{ exclusiveLabel }}</span>
    </div>
    <el-checkbox-group
      :model-value="selected"
      :disabled="readonly"
      @change="onChange"
    >
      <div class="survey-multi__options">
        <el-checkbox
          v-for="option in question.options"
          :key="option.key"
          :value="option.key"
          :aria-label="`${question.stem}，${option.label}`"
        >
          <span class="survey-sr-only">{{ question.stem }}，</span>{{ option.label }}
        </el-checkbox>
      </div>
    </el-checkbox-group>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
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

const onChange = (value: unknown) => {
  const next = Array.isArray(value) ? value.filter(item => typeof item === 'string') : [];
  emit('update:modelValue', applyMultiSelection(
    props.question.maxSelect,
    selected.value,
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

.survey-sr-only {
  position: absolute;
  width: var(--space-1);
  height: var(--space-1);
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
