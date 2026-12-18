<template>
  <div class="app-pager-row" :class="{ 'app-pager-row--compact': compact }">
    <el-pagination
      :current-page="page"
      :page-size="pageSize"
      :total="total"
      :page-sizes="[10, 20, 50, 100]"
      :layout="compact ? 'prev, pager, next' : 'total, sizes, prev, pager, next, jumper'"
      :pager-count="compact ? 5 : undefined"
      @current-change="$emit('update:page', $event)"
      @size-change="$emit('size-change', $event)"
    />
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    page: number;
    pageSize: number;
    total: number;
    compact?: boolean;
  }>(),
  { compact: false },
);

defineEmits<{
  'update:page': [page: number];
  'size-change': [size: number];
}>();
</script>
