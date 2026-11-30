<template>
  <div class="app-pager-row">
    <el-pagination
      :current-page="page"
      :page-size="pageSize"
      :total="total"
      :page-sizes="[10, 20, 50, 100]"
      layout="total, sizes, prev, pager, next, jumper"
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
  }>(),
  {},
);

defineEmits<{
  'update:page': [page: number];
  'size-change': [size: number];
}>();
</script>
