<template>
  <el-button
    class="app-custom-button app-choice-option-card"
    :class="{
      'is-selected': selected,
      'is-disabled': disabled,
      'app-choice-option-card--teacher': tone === 'teacher',
      'app-choice-option-card--compact': compact,
      'app-choice-option-card--stacked': stacked,
    }"
    :aria-label="ariaLabel"
    :aria-pressed="selected"
    :disabled="disabled"
    @click="$emit('toggle')"
  >
    <span class="app-choice-option-card__marker">{{ optionKey }}</span>
    <span v-if="!compact" class="app-choice-option-card__label">{{ label }}</span>
    <span v-if="stateText" class="app-choice-option-card__state">{{ stateText }}</span>
  </el-button>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    optionKey: string;
    label?: string;
    selected: boolean;
    disabled?: boolean;
    tone?: 'student' | 'teacher';
    stateText?: string;
    compact?: boolean;
    stacked?: boolean;
    ariaLabel?: string;
  }>(),
  {
    label: '',
    disabled: false,
    tone: 'student',
    stateText: '',
    compact: false,
    stacked: false,
    ariaLabel: undefined,
  },
);

defineEmits<{ toggle: [] }>();
</script>

<style scoped>
.app-choice-option-card {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  color: var(--color-text-primary);
  text-align: left;
  cursor: pointer;
  transition: border-color var(--duration-base) var(--ease-standard),
    background var(--duration-base) var(--ease-standard);
}

.app-choice-option-card__marker {
  display: inline-grid;
  place-items: center;
  width: var(--space-7);
  height: var(--space-7);
  border-radius: var(--radius-pill);
  background: var(--color-border);
  color: var(--color-text-secondary);
  font-weight: var(--font-weight-bold);
}

.app-choice-option-card__label {
  min-width: 0;
  line-height: var(--line-height-body);
  white-space: pre-wrap;
  word-break: break-word;
}

.app-choice-option-card__state {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-bold);
}

.app-choice-option-card.is-selected {
  border-color: var(--color-brand-student-border);
  background: var(--color-brand-student-soft);
}

.app-choice-option-card.is-selected .app-choice-option-card__marker {
  background: var(--color-brand-student-border);
  color: var(--color-text-inverse);
}

.app-choice-option-card.is-selected .app-choice-option-card__state {
  color: var(--color-brand-student);
}

.app-choice-option-card--teacher.is-selected {
  border-color: var(--color-brand-teacher-border);
  background: var(--color-brand-teacher-soft);
}

.app-choice-option-card--teacher.is-selected .app-choice-option-card__marker {
  background: var(--color-brand-teacher-border);
  color: var(--color-text-inverse);
}

.app-choice-option-card--teacher.is-selected .app-choice-option-card__state {
  color: var(--color-brand-teacher);
}

.app-choice-option-card--compact {
  grid-template-columns: auto auto;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
}

.app-choice-option-card:disabled {
  cursor: not-allowed;
}

.app-choice-option-card--stacked {
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  gap: var(--space-1);
  padding: var(--space-2) var(--space-3);
  text-align: center;
}

.app-choice-option-card--stacked .app-choice-option-card__label {
  width: 100%;
  font-size: var(--font-size-sm);
  line-height: var(--line-height-caption);
  text-align: center;
}

.app-choice-option-card--stacked .app-choice-option-card__state {
  width: 100%;
  text-align: center;
}

@media (max-width: 900px) {
  .app-choice-option-card {
    grid-template-columns: auto minmax(0, 1fr);
  }

  .app-choice-option-card__state {
    grid-column: 2 / 3;
  }

  .app-choice-option-card--compact,
  .app-choice-option-card--compact .app-choice-option-card__state {
    grid-template-columns: auto auto;
    grid-column: auto;
  }

  .app-choice-option-card--stacked {
    grid-template-columns: minmax(0, 1fr);
  }

  .app-choice-option-card--stacked .app-choice-option-card__state {
    grid-column: 1 / -1;
  }
}
</style>
