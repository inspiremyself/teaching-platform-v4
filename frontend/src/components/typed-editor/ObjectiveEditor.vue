<template>
  <div class="typed-objective-editor">
    <div v-if="kind === 'JUDGE'" class="question-dialog__judge-grid typed-objective-editor__judge-grid">
      <AppChoiceOptionCard
        v-for="choice in TYPED_EDITOR_JUDGE_CHOICES"
        :key="choice.value"
        :option-key="choice.value"
        :label="choice.label"
        :selected="judgeAnswer === choice.value"
        tone="teacher"
        :state-text="judgeAnswer === choice.value ? '已设为正确答案' : '点击设为正确答案'"
        :aria-label="`判断题，${choice.label}`"
        @toggle="$emit('update:judgeAnswer', choice.value)"
      />
    </div>

    <div v-else class="question-dialog__editor-stack typed-objective-editor__stack">
      <div class="question-dialog__editor-toolbar typed-objective-editor__toolbar">
        <div class="question-dialog__editor-toolbar-copy typed-objective-editor__toolbar-copy">
          <span class="question-dialog__editor-note">{{ toolbarLabel }}</span>
          <span class="question-dialog__editor-subnote">先点左侧选择正确答案，再填写选项文案。</span>
        </div>
        <el-button type="primary" size="small" class="typed-objective-editor__add-button" @click="$emit('add-option')">
          新增选项
        </el-button>
      </div>

      <div class="question-dialog__option-list typed-objective-editor__option-list">
        <article
          v-for="option in options"
          :key="option.id"
          class="question-dialog__option-card"
        >
          <AppChoiceOptionCard
            compact
            :option-key="option.key"
            :label="''"
            :selected="selectedIds.includes(option.id)"
            tone="teacher"
            :state-text="kind === 'SINGLE' ? '正确答案' : '多选答案'"
            :aria-label="`选项 ${option.key}，${kind === 'SINGLE' ? '正确答案' : '多选答案'}`"
            @toggle="$emit('toggle-answer', option.id)"
          />

          <el-input :model-value="option.content" placeholder="输入选项内容" @update:model-value="updateOptionContent(option.id, $event)" />

          <button
            type="button"
            class="question-dialog__option-remove"
            :disabled="options.length <= 2"
            @click="$emit('remove-option', option.id)"
          >
            <span class="material-symbols-outlined">delete</span>
          </button>
        </article>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import AppChoiceOptionCard from '@/components/ui/AppChoiceOptionCard.vue';
import { TYPED_EDITOR_JUDGE_CHOICES } from './constants';
import type { TypedEditorJudgeAnswer, TypedEditorKind, TypedEditorOptionDraft } from './types';

const props = defineProps<{
  kind: Extract<TypedEditorKind, 'SINGLE' | 'MULTI' | 'JUDGE'>;
  options: TypedEditorOptionDraft[];
  selectedIds: string[];
  judgeAnswer: TypedEditorJudgeAnswer;
}>();

const emit = defineEmits<{
  (e: 'add-option'): void;
  (e: 'remove-option', id: string): void;
  (e: 'toggle-answer', id: string): void;
  (e: 'update-option-content', payload: { id: string; content: string }): void;
  (e: 'update:judgeAnswer', value: TypedEditorJudgeAnswer): void;
}>();

const toolbarLabel = computed(() =>
  props.kind === 'SINGLE' ? '点击一个选项设为正确答案' : '点击多个选项切换为正确答案',
);

const updateOptionContent = (id: string, content: string) => {
  emit('update-option-content', { id, content });
};
</script>

<style scoped>
.typed-objective-editor {
  display: flex;
  width: 100%;
  min-height: 0;
  overflow: visible;
}

.typed-objective-editor__stack {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: var(--space-3);
  min-height: 0;
  overflow: visible;
}

.typed-objective-editor__toolbar {
  align-items: flex-start;
  padding: var(--space-3) var(--space-4xl);
  border: 1px solid var(--color-border-soft);
  border-radius: var(--radius-xl);
  background: linear-gradient(180deg, var(--color-surface), var(--color-surface-muted));
  box-shadow: 0 10px 20px rgba(15, 23, 42, 0.04);
}

.typed-objective-editor__toolbar-copy {
  min-width: 0;
  gap: var(--space-1);
}

.question-dialog__editor-note {
  color: var(--color-text-primary);
  font-size: var(--font-size-sm);
  font-weight: 800;
  line-height: 1.4;
}

.question-dialog__editor-subnote {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: 1.5;
}

.typed-objective-editor__add-button {
  flex-shrink: 0;
}

.typed-objective-editor__add-button :deep(.el-button) {
  font-weight: 700;
}

.typed-objective-editor__toolbar :deep(.el-button--primary) {
  --el-button-bg-color: var(--color-brand-teacher);
  --el-button-border-color: var(--color-brand-teacher);
  --el-button-hover-bg-color: var(--color-brand-teacher-border);
  --el-button-hover-border-color: var(--color-brand-teacher-border);
  --el-button-active-bg-color: var(--color-teal-800);
  --el-button-active-border-color: var(--color-teal-800);
  min-height: 34px;
  padding-inline: var(--space-4xl);
  border-radius: var(--radius-pill);
  box-shadow: 0 10px 20px rgba(15, 118, 110, 0.18);
  font-weight: 700;
}

.typed-objective-editor__toolbar :deep(.el-button--primary:hover) {
  transform: translateY(-1px);
}

.typed-objective-editor__option-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xl);
  min-height: 0;
  overflow: visible;
}

.question-dialog__option-card {
  display: grid;
  grid-template-columns: 148px minmax(0, 1fr) 44px;
  gap: var(--space-2xl);
  align-items: stretch;
  padding: var(--space-2xl);
  border: 1px solid var(--color-border-soft);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
  box-shadow: 0 6px 16px rgba(15, 23, 42, 0.03);
  transition: border-color 0.18s ease, box-shadow 0.18s ease, background 0.18s ease;
}

.question-dialog__option-card :deep(.el-input__wrapper) {
  min-height: 44px;
  border-radius: var(--radius-xl);
  box-shadow: 0 0 0 1px var(--color-border-soft) inset;
  background: var(--color-surface);
}

.question-dialog__option-remove {
  align-self: center;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 1px solid var(--color-red-200);
  border-radius: var(--radius-xl);
  background: linear-gradient(180deg, var(--color-rose-50), var(--color-rose-200));
  color: var(--color-danger-strong);
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.question-dialog__option-remove:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 12px 20px rgba(220, 38, 38, 0.14);
}

.question-dialog__option-remove:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.typed-objective-editor__judge-grid {
  display: grid;
  width: 100%;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-2xl);
  align-content: start;
  min-height: 0;
}

@media (max-width: 768px) {
  .typed-objective-editor__toolbar,
  .question-dialog__option-card,
  .typed-objective-editor__judge-grid {
    grid-template-columns: 1fr;
    flex-direction: column;
    align-items: stretch;
  }

  .question-dialog__option-card {
    padding: var(--space-3);
  }

  .question-dialog__option-remove {
    width: 100%;
  }
}
</style>
