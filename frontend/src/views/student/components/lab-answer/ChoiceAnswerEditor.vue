<template>
  <div class="choice-answer-editor">
    <AppChoiceOptionCard
      v-for="option in resolvedOptions"
      :key="option.key"
      :option-key="option.key"
      :label="option.label"
      :selected="isSelected(option.key)"
      :disabled="disabled"
      tone="student"
      :state-text="isSelected(option.key) ? '已选择' : selectionLabel"
      :aria-label="option.label"
      @toggle="toggleOption(option.key)"
    />

    <div v-if="!resolvedOptions.length" class="choice-answer-editor__empty">
      当前题目暂无可展示选项，暂时无法使用点击交互作答。
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import AppChoiceOptionCard from '@/components/ui/AppChoiceOptionCard.vue';
import type { StudentChoiceOption } from '@/types/lab';
import type { LabAnswerDraft } from './types';

const props = defineProps<{
  modelValue: LabAnswerDraft | null;
  options?: StudentChoiceOption[];
  mode: 'single' | 'multiple' | 'judge';
  disabled?: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: LabAnswerDraft];
}>();

const resolvedOptions = computed<StudentChoiceOption[]>(() => {
  if (props.options?.length) {
    return props.options;
  }

  if (props.mode === 'judge') {
    return [
      { key: 'TRUE', label: '正确' },
      { key: 'FALSE', label: '错误' },
    ];
  }

  return [];
});

const selectionLabel = computed(() => (props.mode === 'multiple' ? '点击勾选' : '点击选择'));

const isSelected = (key: string) => {
  if (!props.modelValue) {
    return false;
  }

  if (props.mode === 'multiple' && props.modelValue.kind === 'multiple') {
    return props.modelValue.selectedKeys.includes(key);
  }

  if (props.mode === 'judge' && props.modelValue.kind === 'judge') {
    return props.modelValue.value === key;
  }

  return props.modelValue.kind === 'single' && props.modelValue.selectedKey === key;
};

const toggleOption = (key: string) => {
  if (props.disabled) {
    return;
  }

  if (props.mode === 'multiple') {
    const currentKeys = props.modelValue?.kind === 'multiple' ? [...props.modelValue.selectedKeys] : [];
    const exists = currentKeys.includes(key);
    const nextKeys = exists ? currentKeys.filter(item => item !== key) : [...currentKeys, key];
    emit('update:modelValue', {
      kind: 'multiple',
      selectedKeys: nextKeys,
    });
    return;
  }

  if (props.mode === 'judge') {
    const currentValue = props.modelValue?.kind === 'judge' ? props.modelValue.value : null;
    emit('update:modelValue', {
      kind: 'judge',
      value: currentValue === key ? null : (key as 'TRUE' | 'FALSE'),
    });
    return;
  }

  const currentValue = props.modelValue?.kind === 'single' ? props.modelValue.selectedKey : null;
  emit('update:modelValue', {
    kind: 'single',
    selectedKey: currentValue === key ? null : key,
  });
};
</script>

<style scoped>
.choice-answer-editor {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.choice-answer-editor__empty {
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-warning);
  border-radius: var(--radius-lg);
  background: var(--color-warning-soft);
  color: var(--color-warning-strong);
  font-size: var(--font-size-base);
}
</style>
