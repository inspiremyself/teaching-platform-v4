<script setup lang="ts">
import { computed } from 'vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    title?: string
    description?: string
    size?: 'sm' | 'md' | 'lg' | 'xl'
    defaultFooter?: boolean
    showFooter?: boolean
    confirmText?: string
    cancelText?: string
    confirmLoading?: boolean
    confirmDisabled?: boolean
    footerAlign?: 'end' | 'between'
  }>(),
  {
    title: '',
    description: '',
    size: 'md',
    defaultFooter: false,
    showFooter: true,
    confirmText: '保存',
    cancelText: '取消',
    confirmLoading: false,
    confirmDisabled: false,
    footerAlign: 'end',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  confirm: []
  cancel: []
}>()

const SIZES = { sm: 520, md: 680, lg: 880, xl: 1080 } as const

const width = computed(() => `min(${SIZES[props.size]}px, calc(100vw - 48px))`)
</script>

<template>
  <el-dialog
    v-bind="$attrs"
    :model-value="modelValue"
    :width="width"
    align-center
    class="app-dialog"
    @update:model-value="emit('update:modelValue', Boolean($event))"
  >
    <template #header>
      <div class="app-dialog__header">
        <div class="app-dialog__heading">
          <h2 class="app-dialog__title">{{ title }}</h2>
          <p v-if="description" class="app-dialog__description">{{ description }}</p>
        </div>
        <div v-if="$slots.meta" class="app-dialog__meta">
          <slot name="meta" />
        </div>
      </div>
    </template>

    <slot />

    <template v-if="showFooter && ($slots.footer || defaultFooter)" #footer>
      <slot name="footer" :close="() => emit('update:modelValue', false)">
        <div class="app-dialog__footer" :class="`app-dialog__footer--${footerAlign}`">
          <el-button @click="emit('update:modelValue', false); emit('cancel')">{{ cancelText }}</el-button>
          <el-button
            type="primary"
            :loading="confirmLoading"
            :disabled="confirmDisabled"
            @click="emit('confirm')"
          >
            {{ confirmText }}
          </el-button>
        </div>
      </slot>
    </template>
  </el-dialog>
</template>
