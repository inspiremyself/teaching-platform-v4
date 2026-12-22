<template>
  <section class="typed-editor-shell question-dialog__group">
    <div class="question-dialog__group-title typed-editor-shell__header">
      <span>{{ title }}</span>
      <div v-if="$slots.actions" class="question-dialog__group-actions typed-editor-shell__actions">
        <slot name="actions" />
      </div>
    </div>

    <div v-if="messages.length" class="question-dialog__validation typed-editor-shell__validation">
      <div class="question-dialog__validation-title">保存前请补齐以下内容</div>
      <ul>
        <li v-for="message in messages" :key="message">{{ message }}</li>
      </ul>
    </div>

    <div class="typed-editor-shell__body">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  title: string;
  messages: string[];
}>();
</script>

<style scoped>
.typed-editor-shell {
  display: flex;
  flex-direction: column;
  width: 100%;
  gap: var(--space-4xl);
  min-height: 0;
  overflow: visible;
}

.typed-editor-shell__header {
  margin-bottom: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.typed-editor-shell__actions {
  display: flex;
  gap: var(--space-2);
}

.typed-editor-shell__validation {
  padding: var(--space-4xl) var(--space-4);
  border-color: var(--color-orange-300);
  background: linear-gradient(180deg, var(--color-warning-soft), var(--color-orange-50-warm));
}

.typed-editor-shell__validation ul {
  margin: var(--space-2xl) 0 0;
  padding-left: var(--space-5xl);
  color: var(--color-orange-800);
  font-size: var(--font-size-sm);
  line-height: 1.6;
}

.typed-editor-shell__body {
  display: block;
  min-height: 0;
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  background: linear-gradient(180deg, var(--color-surface), var(--color-surface-muted));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.75);
  overflow: visible;
}

.typed-editor-shell__body > * {
  width: 100%;
  min-width: 0;
}

@media (max-width: 768px) {
  .typed-editor-shell__header {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
