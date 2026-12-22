<template>
  <AppEmptyState tone="error" :title="EMPTY_COPY.loadFailed.title" :description="resolvedDescription">
    <template #actions>
      <el-button type="primary" @click="emit('retry')">重新加载</el-button>
    </template>
  </AppEmptyState>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import AppEmptyState from './AppEmptyState.vue';
import { EMPTY_COPY, emptyDescription } from './emptyStateCopy';

const props = withDefaults(
  defineProps<{
    label?: string;
    description?: string;
  }>(),
  { label: undefined, description: undefined },
);

const emit = defineEmits<{ retry: [] }>();

const resolvedDescription = computed(() => props.description ?? emptyDescription('loadFailed', props.label));
</script>
