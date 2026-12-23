<template>
  <nav class="mobile-nav" aria-label="移动端主导航">
    <router-link
      v-for="item in items"
      :key="item.to"
      :to="item.to"
      class="mobile-nav__item"
      active-class="mobile-nav__item--active"
    >
      <span class="material-symbols-outlined">{{ item.icon }}</span>
      <span>{{ item.label }}</span>
    </router-link>
    <el-button class="app-custom-button mobile-nav__item mobile-nav__item--button" @click="emit('logout')">
      <span class="material-symbols-outlined">logout</span>
      <span>退出</span>
    </el-button>
  </nav>
</template>

<script setup lang="ts">
import type { NavItem } from '@/layout/navigation';

defineProps<{ items: NavItem[] }>();
const emit = defineEmits<{ logout: [] }>();
</script>
