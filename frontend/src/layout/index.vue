<template>
  <div class="app-layout" :class="[themeClass, { 'app-layout--sidebar-collapsed': collapsed }]">
    <div class="layout-body">
      <!-- SideNavBar -->
      <aside class="sidebar">
        <div class="sidebar-brand">
          <div class="sidebar-brand__icon">
            <span class="material-symbols-outlined">school</span>
          </div>
          <div class="sidebar-brand__meta">
            <div class="sidebar-brand__title">{{ brandText }}</div>
            <div class="sidebar-brand__meta-line" :title="`${schoolName} · ${orgTerm}`">{{ schoolName }}</div>
          </div>
        </div>

        <button
          type="button"
          class="sidebar-toggle"
          :aria-label="collapsed ? '展开侧栏' : '收起侧栏'"
          @click="toggleSidebar"
        >
          <span class="material-symbols-outlined">{{ collapsed ? 'chevron_right' : 'chevron_left' }}</span>
          <span v-if="!collapsed">收起侧栏</span>
        </button>

        <nav class="sidebar-nav" :aria-label="sidebarNavLabel">
          <router-link
            v-for="item in SIDEBAR_NAV[currentRole]"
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
          <el-button type="danger" text class="sidebar-logout" aria-label="退出登录" title="退出登录" @click="logout">
            <span class="material-symbols-outlined app-icon--sm app-icon--leading">logout</span><span class="sidebar-logout__label">退出登录</span>
          </el-button>
        </div>
      </aside>

      <!-- Main Content -->
      <main class="main-content" id="main-content" tabindex="-1">
        <AppBreadcrumb />
        <div class="main-content__shell">
          <router-view />
        </div>
      </main>
    </div>

    <nav class="mobile-nav" aria-label="移动端主导航">
      <router-link
        v-for="item in mobileNavItems"
        :key="item.to"
        :to="item.to"
        class="mobile-nav__item"
        active-class="mobile-nav__item--active"
      >
        <span class="material-symbols-outlined">{{ item.icon }}</span>
        <span>{{ item.label }}</span>
      </router-link>
      <button type="button" class="mobile-nav__item mobile-nav__item--button" @click="logout">
        <span class="material-symbols-outlined">logout</span>
        <span>退出</span>
      </button>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useRouter } from 'vue-router';
import { logoutRequest } from '@/api/auth';
import { useAuthStore } from '@/stores/auth';
import { MOBILE_NAV, PROFILE_NAV_ITEM, SIDEBAR_NAV } from '@/layout/navigation';
import { resolveRoleView } from '@/layout/roleView';
import AppBreadcrumb from './AppBreadcrumb.vue';

const authStore = useAuthStore();
const router = useRouter();
const { user } = storeToRefs(authStore);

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

const roleView = computed(() => resolveRoleView(user.value?.role));
const currentRole = computed(() => roleView.value.currentRole);
const brandText = computed(() => roleView.value.brandText);
const orgTerm = computed(() => roleView.value.orgTerm);
const schoolName = computed(() => user.value?.schoolName || '教学一体化平台');
const spaceLabel = computed(() => roleView.value.spaceLabel);
const sidebarNavLabel = computed(() => roleView.value.sidebarNavLabel);
const themeClass = computed(() => roleView.value.themeClass);
const mobileNavItems = computed(() => MOBILE_NAV[currentRole.value]);

const logout = async () => {
  try {
    await logoutRequest();
  } catch {
    // ignore logout request failure and still clear local session
  } finally {
    authStore.logout();
    router.push('/login');
  }
};
</script>

<style scoped>
.app-layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  font-family: 'Inter', 'Plus Jakarta Sans', sans-serif;
  background-color: #f8fafc;
}

@media (min-width: 900px) {
  .app-layout:has(.workbench-page--locked) {
    height: 100vh;
    overflow: hidden;
  }
}

/* Theme Colors */
.theme-teacher {
  --primary-color: var(--color-brand-teacher);
  --primary-light: var(--color-brand-teacher-soft);
  --primary-border: var(--color-brand-teacher-border);
}
.theme-admin {
  --primary-color: var(--color-brand-admin);
  --primary-light: var(--color-brand-admin-soft);
  --primary-border: var(--color-brand-admin-border);
}
.theme-student {
  --primary-color: var(--color-brand-student);
  --primary-light: var(--color-brand-student-soft);
  --primary-border: var(--color-brand-student-border);
}

/* Body Layout */
.layout-body {
  display: flex;
  flex: 1;
  min-width: 0;
}

/* Sidebar */
.sidebar {
  display: none;
}
@media (min-width: 900px) {
  .layout-body:has(.workbench-page--locked) {
    height: 100vh;
    min-height: 0;
  }

  .sidebar {
    display: flex;
    flex-direction: column;
    width: 15rem;
    position: fixed;
    top: 0;
    bottom: 0;
    left: 0;
    background-color: #f8fafc;
    border-right: 1px solid #e2e8f0;
    padding: 1.25rem 0;
    overflow-y: auto;
    z-index: 40;
  }

  .main-content {
    margin-left: 15rem;
    padding: 1.5rem 1.75rem 2rem;
  }

  .app-layout--sidebar-collapsed .sidebar {
    width: 4rem;
  }

  .app-layout--sidebar-collapsed .main-content {
    margin-left: 4rem;
  }

  .app-layout--sidebar-collapsed .sidebar-brand,
  .app-layout--sidebar-collapsed .sidebar-account {
    padding-left: 0.5rem;
    padding-right: 0.5rem;
    justify-content: center;
  }

  .app-layout--sidebar-collapsed .sidebar-toggle {
    width: calc(100% - 1rem);
    margin-left: 0.5rem;
    margin-right: 0.5rem;
    padding-left: 0;
    padding-right: 0;
    justify-content: center;
  }

  .app-layout--sidebar-collapsed .sidebar-nav {
    padding: 0 0.5rem;
  }

  .app-layout--sidebar-collapsed .nav-item {
    justify-content: center;
    padding: 0.5rem;
  }

  .app-layout--sidebar-collapsed .nav-item:hover {
    transform: none;
  }

  .app-layout--sidebar-collapsed .sidebar-footer {
    padding-left: 0.5rem;
    padding-right: 0.5rem;
  }

  .app-layout--sidebar-collapsed .sidebar-brand__meta,
  .app-layout--sidebar-collapsed .sidebar-logout__label,
  .app-layout--sidebar-collapsed .sidebar-account__meta,
  .app-layout--sidebar-collapsed .sidebar-account__arrow,
  .app-layout--sidebar-collapsed .nav-item > span:not(.material-symbols-outlined) {
    display: none;
  }
}

.sidebar-brand {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0 1.5rem;
  margin-bottom: 1.5rem;
}

.sidebar-brand__icon {
  width: 2.5rem;
  height: 2.5rem;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-md);
  background-color: var(--primary-color);
  color: var(--color-text-inverse);
}

.sidebar-brand__icon .material-symbols-outlined {
  font-size: var(--font-size-lg);
}

.sidebar-brand__meta {
  min-width: 0;
}

.sidebar-brand__title {
  font-size: var(--font-size-xl);
  font-weight: 800;
  line-height: 1.2;
  color: var(--color-text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sidebar-brand__meta-line {
  font-size: var(--font-size-sm);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-wide);
  color: var(--color-text-muted);
  line-height: var(--line-height-caption);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sidebar-toggle {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: calc(100% - 1.5rem);
  margin: 0 0.75rem 1rem;
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text-primary);
  font-size: var(--font-size-sm);
  font-weight: 600;
  cursor: pointer;
}
.sidebar-toggle:hover {
  border-color: var(--primary-border);
  color: var(--primary-color);
}
.sidebar-toggle:focus-visible {
  outline: 2px solid var(--primary-color);
  outline-offset: 2px;
}

.sidebar-nav {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0 0.75rem;
  flex: 1;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 0.75rem;
  min-height: 3.75rem;
  color: #475569;
  text-decoration: none;
  font-size: var(--font-size-xl);
  font-weight: 500;
  border-radius: 0.5rem;
  transition: all 0.2s;
}
.nav-item:hover {
  background-color: #f1f5f9;
  transform: translateX(4px);
}
.nav-item .material-symbols-outlined {
  color: #94a3b8;
  font-size: var(--font-size-xl);
  transition: color 0.2s;
}

.nav-active {
  background-color: var(--primary-light) !important;
  color: var(--primary-color) !important;
  border-right: 4px solid var(--primary-color);
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}
.nav-active .material-symbols-outlined {
  color: var(--primary-color);
}

.sidebar-footer {
  margin-top: auto;
  padding: 1rem 0.75rem 0;
  border-top: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.sidebar-account {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-width: 0;
  padding: 0.5rem 0.625rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  color: inherit;
  text-decoration: none;
  transition: border-color var(--duration-base) var(--ease-standard), box-shadow var(--duration-base) var(--ease-standard);
}

.sidebar-account:hover {
  border-color: var(--primary-border);
  box-shadow: var(--shadow-sm);
}

.sidebar-account:focus-visible {
  outline: 2px solid var(--primary-color);
  outline-offset: 2px;
}

.sidebar-account__meta {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.sidebar-account__meta strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.sidebar-account__meta span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  font-weight: 600;
}

.sidebar-account__arrow {
  margin-left: auto;
  font-size: var(--font-size-sm);
  color: var(--color-text-placeholder);
}

.sidebar-logout {
  width: 100%;
}

.avatar {
  flex: none;
  width: 2rem;
  height: 2rem;
  border-radius: 9999px;
  background-color: var(--primary-light);
  color: var(--primary-color);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  border: 1px solid var(--primary-border);
}

/* Main Content */
.main-content {
  flex: 1;
  padding: 1.5rem 1.75rem 2rem;
  padding-bottom: 6.5rem;
  min-height: 0;
  min-width: 0;
}

.main-content__shell {
  width: 100%;
  max-width: var(--app-shell-max-width);
  margin: 0 auto;
  min-width: 0;
}

.main-content__shell :deep(.workbench-page--locked) {
  height: 100%;
  min-height: 0;
  /* 锁定页在 ≥900px 时是本壳层的 flex 子项，width:auto 会按 max-content 收缩，右侧因此留白；显式撑满 */
  width: 100%;
}

@media (min-width: 900px) {
  .main-content:has(.workbench-page--locked) {
    display: flex;
    flex-direction: column;
    height: 100vh;
    min-height: 0;
    box-sizing: border-box;
    padding-bottom: 2rem;
  }

  .layout-body,
  .main-content,
  .main-content__shell {
    min-height: 0;
  }

  .layout-body:has(.workbench-page--locked),
  .main-content:has(.workbench-page--locked) {
    overflow: hidden;
  }

  .main-content__shell:has(.workbench-page--locked) {
    display: flex;
    flex: 1;
    min-height: 0;
    height: auto;
    overflow: hidden;
  }
}

.mobile-nav {
  position: sticky;
  bottom: 0;
  z-index: 45;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.25rem;
  padding: 0.6rem 0.75rem calc(0.6rem + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid #e2e8f0;
  background: rgba(248, 250, 252, 0.96);
  backdrop-filter: blur(12px);
}

.mobile-nav__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.2rem;
  min-height: 3.5rem;
  border-radius: 0.9rem;
  color: #64748b;
  text-decoration: none;
  font-size: var(--font-size-sm);
  font-weight: 600;
}

.mobile-nav__item .material-symbols-outlined {
  font-size: var(--font-size-lg);
}

.mobile-nav__item--active {
  background: var(--primary-light);
  color: var(--primary-color);
}

.mobile-nav__item--button {
  border: 0;
  padding: 0;
  background: transparent;
  font-family: inherit;
  cursor: pointer;
}

@media (min-width: 900px) {
  .main-content {
    padding-bottom: 2rem;
  }

  .mobile-nav {
    display: none;
  }
}

@media (min-width: 1440px) {
  .main-content__shell {
    max-width: var(--app-shell-max-width-1440);
  }
}

@media (min-width: 1680px) {
  .main-content__shell {
    max-width: var(--app-shell-max-width-1680);
  }
}
</style>
