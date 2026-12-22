<script setup lang="ts">
import type { ActionTone } from './types'

withDefaults(
  defineProps<{ label: string; tone: ActionTone; disabled?: boolean; size?: 'default' | 'roomy' }>(),
  { disabled: false, size: 'default' },
)
const emit = defineEmits<{ click: [] }>()

const variantOf = (tone: ActionTone): { type: 'primary' | 'danger'; link: boolean } => {
  if (tone === 'warning') return { type: 'danger', link: true }
  if (tone === 'ghost') return { type: 'primary', link: true }
  return { type: 'primary', link: false }
}
</script>

<template>
  <el-button
    class="action-button"
    :class="[`action-button--${tone}`, { 'action-button--roomy': size === 'roomy' }]"
    :type="variantOf(tone).type"
    :link="variantOf(tone).link"
    :disabled="disabled"
    @click="emit('click')"
  >
    {{ label }}
  </el-button>
</template>

<style scoped>
/* 薄封装：颜色 / 高度 / 圆角 / 阴影统一由 el-button + L1 规格提供 */
.action-button--ghost { font-weight: var(--font-weight-semibold); }

.action-button--primary,
.action-button--success { font-weight: var(--font-weight-semibold); }

.action-button--warning { font-weight: var(--font-weight-semibold); }

.action-button--roomy { min-height: var(--control-height-lg); }
</style>
