<template>
  <section class="question-answer-shell">
    <div class="question-answer-shell__header">
      <div>
        <div class="question-answer-shell__title">{{ title }}</div>
        <p v-if="hint" class="question-answer-shell__hint">{{ hint }}</p>
      </div>
      <span v-if="chip" class="question-answer-shell__chip">{{ chip }}</span>
    </div>

    <slot name="callout"></slot>
    <div class="question-answer-shell__body">
      <slot></slot>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  title?: string;
  hint?: string;
  chip?: string;
}>();
</script>

<style scoped>
.question-answer-shell {
  padding: var(--space-4xl) var(--space-4);
  border-radius: var(--radius-xl);
  background: var(--color-bg-app);
}

.question-answer-shell__header {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  align-items: flex-start;
  margin-bottom: var(--space-3);
}

.question-answer-shell__title {
  margin-bottom: var(--space-2);
  color: var(--color-text-primary);
  font-weight: 700;
}

.question-answer-shell__hint {
  margin: 0;
  color: var(--color-text-muted);
  line-height: var(--line-height-body);
}

.question-answer-shell__chip {
  display: inline-flex;
  align-items: center;
  min-height: var(--size-28);
  padding: 0 var(--space-2xl);
  border-radius: var(--radius-pill);
  background: var(--color-border);
  color: var(--color-slate-600);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.question-answer-shell__body {
  min-width: 0;
}

@media (max-width: 900px) {
  .question-answer-shell__header {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
