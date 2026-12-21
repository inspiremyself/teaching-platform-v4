<template>
  <AppShell :theme-class="themeClass">
    <template #sidebar="{ collapsed, toggle }">
      <AppSidebar v-bind="sidebarProps" :collapsed="collapsed" @toggle="toggle" @logout="logout" />
    </template>
    <template #breadcrumb>
      <AppBreadcrumb />
    </template>
    <router-view />
    <template #mobile-nav>
      <AppMobileNav :items="mobileNavItems" @logout="logout" />
    </template>
  </AppShell>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useRouter } from 'vue-router';
import { logoutRequest } from '@/api/auth';
import { useAuthStore } from '@/stores/auth';
import AppBreadcrumb from '@/layout/AppBreadcrumb.vue';
import AppMobileNav from '@/layout/AppMobileNav.vue';
import AppShell from '@/layout/AppShell.vue';
import AppSidebar from '@/layout/AppSidebar.vue';
import { MOBILE_NAV, SIDEBAR_NAV } from '@/layout/navigation';
import { resolveRoleView } from '@/layout/roleView';

const authStore = useAuthStore();
const router = useRouter();
const { user } = storeToRefs(authStore);

const roleView = computed(() => resolveRoleView(user.value?.role));
const currentRole = computed(() => roleView.value.currentRole);
const brandText = computed(() => roleView.value.brandText);
const orgTerm = computed(() => roleView.value.orgTerm);
const schoolName = computed(() => user.value?.schoolName || '教学一体化平台');
const spaceLabel = computed(() => roleView.value.spaceLabel);
const sidebarNavLabel = computed(() => roleView.value.sidebarNavLabel);
const themeClass = computed(() => roleView.value.themeClass);
const mobileNavItems = computed(() => MOBILE_NAV[currentRole.value]);
const sidebarProps = computed(() => ({
  currentRole: currentRole.value,
  brandText: brandText.value,
  schoolName: schoolName.value,
  orgTerm: orgTerm.value,
  spaceLabel: spaceLabel.value,
  sidebarNavLabel: sidebarNavLabel.value,
  navItems: SIDEBAR_NAV[currentRole.value],
  user: user.value,
}));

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
