<template>
  <el-input
    type="textarea"
    :model-value="modelValue ?? ''"
    :readonly="readonly"
    :rows="2"
    resize="vertical"
    :placeholder="readonly ? '' : '请输入答案'"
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
