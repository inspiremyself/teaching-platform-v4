<script setup lang="ts">
import AppDialog from '@/components/ui/AppDialog.vue'

defineProps<{ modelValue: boolean; title: string; description?: string }>()
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()
</script>

<template>
  <AppDialog
    :model-value="modelValue"
    :title="title"
    :description="description"
    size="xl"
    @update:model-value="emit('update:modelValue', Boolean($event))"
  >
    <template v-if="$slots.meta" #meta><slot name="meta" /></template>
    <slot />
    <template v-if="$slots.footer" #footer><slot name="footer" /></template>
  </AppDialog>
</template>
