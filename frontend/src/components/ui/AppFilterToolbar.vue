<template>
  <AppToolbarCard>
    <div class="toolbar-row">
      <div v-if="searchPlaceholder" class="toolbar-search app-search-field">
        <span class="material-symbols-outlined">search</span>
        <el-input
          :model-value="keyword"
          :placeholder="searchPlaceholder"
          clearable
          @input="onSearch"
          @clear="onSearch('')"
        />
      </div>
      <slot />
      <el-button link type="primary" @click="onClear">清空筛选</el-button>
    </div>
  </AppToolbarCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import AppToolbarCard from './AppToolbarCard.vue';

const props = withDefaults(
  defineProps<{
    modelValue?: string;
    searchPlaceholder?: string;
  }>(),
  { modelValue: undefined, searchPlaceholder: undefined },
);

const emit = defineEmits<{
  'update:modelValue': [value: string];
  search: [value: string];
  clear: [];
}>();

const internalKeyword = ref('');
const keyword = computed(() => props.modelValue ?? internalKeyword.value);

const onSearch = (value: string): void => {
  internalKeyword.value = value;
  emit('update:modelValue', value);
  emit('search', value);
};

const onClear = (): void => {
  internalKeyword.value = '';
  emit('update:modelValue', '');
  emit('clear');
};
</script>
