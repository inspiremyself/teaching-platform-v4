<template>
  <aside class="sidebar" :data-role="currentRole">
    <div class="sidebar-brand">
      <div class="sidebar-brand__icon">
        <span class="material-symbols-outlined">school</span>
      </div>
      <div class="sidebar-brand__meta">
        <div class="sidebar-brand__title">{{ brandText }}</div>
        <div class="sidebar-brand__meta-line" :title="`${schoolName} · ${orgTerm}`">{{ schoolName }}</div>
      </div>
    </div>

    <el-button
      class="app-custom-button sidebar-toggle"
      :aria-label="collapsed ? '展开侧栏' : '收起侧栏'"
      @click="emit('toggle')"
    >
      <span class="material-symbols-outlined">{{ collapsed ? 'chevron_right' : 'chevron_left' }}</span>
      <span v-if="!collapsed">收起侧栏</span>
    </el-button>

    <nav class="sidebar-nav" :aria-label="sidebarNavLabel">
      <router-link
        v-for="item in navItems"
        :key="item.to"
        :to="item.to"
        class="nav-item"
        active-class="nav-active"
        :title="collapsed ? item.label : undefined"
      >
        <span class="material-symbols-outlined">{{ item.icon }}</span><span>{{ item.label }}</span>
      </router-link>
    </nav>

    <div class="sidebar-footer">
      <router-link
        :to="PROFILE_NAV_ITEM.to"
        class="sidebar-account"
        aria-label="进入个人设置页面"
        :title="`${spaceLabel} · ${PROFILE_NAV_ITEM.label}`"
      >
        <div class="avatar">{{ user?.displayName?.charAt(0) || '?' }}</div>
        <div class="sidebar-account__meta">
          <strong>{{ user?.displayName || '未登录用户' }}</strong>
        </div>
        <span class="material-symbols-outlined sidebar-account__arrow">chevron_right</span>
      </router-link>
      <el-button type="danger" text class="sidebar-logout" aria-label="退出登录" title="退出登录" @click="emit('logout')">
        <span class="material-symbols-outlined app-icon--sm app-icon--leading">logout</span><span class="sidebar-logout__label">退出登录</span>
      </el-button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { PROFILE_NAV_ITEM, type AppRole, type NavItem } from '@/layout/navigation';

defineProps<{
  collapsed: boolean;
  currentRole: AppRole;
  brandText: string;
  schoolName: string;
  orgTerm: string;
  spaceLabel: string;
  sidebarNavLabel: string;
  navItems: NavItem[];
  user: { displayName?: string } | null;
}>();

const emit = defineEmits<{ toggle: []; logout: [] }>();
</script>
