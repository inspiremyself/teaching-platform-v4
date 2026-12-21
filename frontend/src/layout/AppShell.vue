<template>
  <div class="app-layout" :class="[themeClass, { 'app-layout--sidebar-collapsed': collapsed }]">
    <div class="layout-body">
      <slot name="sidebar" :collapsed="collapsed" :toggle="toggleSidebar" />
      <main class="main-content" id="main-content" tabindex="-1">
        <slot name="breadcrumb" />
        <div class="main-content__shell">
          <slot />
        </div>
      </main>
    </div>
    <slot name="mobile-nav" />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';

defineProps<{ themeClass: string }>();

defineSlots<{
  sidebar(props: { collapsed: boolean; toggle: () => void }): any;
  breadcrumb(): any;
  default(): any;
  'mobile-nav'(): any;
}>();

const SIDEBAR_COLLAPSED_KEY = 'teaching-sidebar-collapsed';
const readCollapsed = (): boolean => {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
};

const collapsed = ref(readCollapsed());
const toggleSidebar = () => {
  collapsed.value = !collapsed.value;
  try {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(collapsed.value));
  } catch {
    // 本地存储不可用时仍允许本次会话内切换
  }
};
</script>
