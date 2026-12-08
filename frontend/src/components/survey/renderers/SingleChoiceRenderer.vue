<template>
  <el-radio-group
    class="survey-single"
    :model-value="selected"
    :disabled="readonly"
    @change="onChange"
  >
    <div class="survey-single__options">
      <el-radio v-for="option in question.options" :key="option.key" :value="option.key">
        {{ option.label }}
      </el-radio>
    </div>
  </el-radio-group>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { SurveyQuestionView } from '@/types/survey';

const props = withDefaults(
  defineProps<{
    question: SurveyQuestionView;
    modelValue?: string;
    readonly?: boolean;
  }>(),
  { modelValue: '', readonly: false },
);

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const selected = computed(() => props.modelValue ?? '');
const onChange = (value: unknown) => emit('update:modelValue', typeof value === 'string' ? value : String(value ?? ''));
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
