<script setup lang="ts">
import type { ActionTone } from './types'

withDefaults(
  defineProps<{ label: string; tone: ActionTone; disabled?: boolean; size?: 'default' | 'roomy' }>(),
  { disabled: false, size: 'default' },
)
const emit = defineEmits<{ click: [] }>()
</script>

<template>
  <button
    class="action-button"
    :class="[`action-button--${tone}`, { 'action-button--roomy': size === 'roomy' }]"
    type="button"
    :disabled="disabled"
    @click="emit('click')"
  >
    {{ label }}
  </button>
</template>

<style scoped>
.action-button {
  min-height: var(--control-height-md);
  padding: 0 var(--space-3);
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--el-color-primary);
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-bold);
  cursor: pointer;
  transition: opacity var(--duration-fast) ease;
}

.action-button--ghost {
  color: var(--el-color-primary);
}

.action-button--primary,
.action-button--success {
  background: var(--el-color-primary);
  color: var(--color-text-inverse);
}

.action-button--warning {
  color: var(--el-color-danger);
}

.action-button--roomy {
  min-height: var(--control-height-lg);
  padding: var(--space-2) var(--space-3);
}

.action-button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
