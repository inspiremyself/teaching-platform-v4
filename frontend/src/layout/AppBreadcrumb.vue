<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { resolveBreadcrumbTrail } from '@/router/breadcrumb'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const authStore = useAuthStore()
const items = computed(() =>
  resolveBreadcrumbTrail(route, authStore.user?.role, authStore.homePath),
)
</script>

<template>
  <nav v-if="items.length" class="app-breadcrumb" aria-label="面包屑导航">
    <template v-for="(item, index) in items" :key="`${index}-${item.label}`">
      <span v-if="index > 0" class="app-breadcrumb__separator" aria-hidden="true">/</span>
      <router-link
        v-if="item.to && index < items.length - 1"
        class="app-breadcrumb__link"
        :to="item.to"
      >
        {{ item.label }}
      </router-link>
      <span
        v-else
        class="app-breadcrumb__text"
        :aria-current="index === items.length - 1 ? 'page' : undefined"
      >
        {{ item.label }}
      </span>
    </template>
  </nav>
</template>

<style scoped>
.app-breadcrumb {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-md);
  /* 与 .main-content__shell 共用 token，避免宽屏下面包屑与内容列错位 */
  width: 100%;
  max-width: var(--app-shell-max-width);
  margin: 0 auto;
  height: var(--size-42);
  line-height: var(--line-height-heading);
  font-size: var(--font-size-lg);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-caps);
  margin-bottom: var(--space-2);
  color: var(--primary-color, var(--color-brand-teacher));
}

.app-breadcrumb__link {
  color: var(--primary-color, var(--color-brand-teacher));
  text-decoration: none;
}

.app-breadcrumb__link:hover {
  text-decoration: underline;
}

.app-breadcrumb__link:focus-visible {
  outline: 2px solid var(--primary-color, var(--color-brand-teacher));
  outline-offset: 2px;
}

.app-breadcrumb__separator,
.app-breadcrumb__text {
  color: var(--color-text-muted);
}

.app-breadcrumb__text[aria-current='page'] {
  color: var(--color-text-primary);
}

@media (min-width: 1440px) {
  .app-breadcrumb {
    max-width: var(--app-shell-max-width-1440);
  }
}

@media (min-width: 1680px) {
  .app-breadcrumb {
    max-width: var(--app-shell-max-width-1680);
  }
}

@media (max-width: 899px) {
  .app-breadcrumb {
    height: auto;
    min-height: var(--size-34);
    flex-wrap: wrap;
    padding: var(--space-1) 0;
    font-size: var(--font-size-sm);
    letter-spacing: var(--letter-spacing-wide);
  }
}
</style>
