<script setup lang="ts">
import './workbench.css'

withDefaults(
  defineProps<{ title: string; description: string; stickyHeader?: boolean }>(),
  { stickyHeader: false },
)
defineSlots<{
  actions(): any
  meta(): any
  toolbar(): any
  default(): any
}>()
</script>

<template>
  <div class="workbench-page workbench-shell">
    <div class="sticky-page-head" :class="{ 'sticky-page-header': stickyHeader }">
      <header class="workbench-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>{{ title }}</h1>
            <p>{{ description }}</p>
          </div>
          <div class="workbench-header__actions">
            <slot name="actions" />
          </div>
        </div>
        <div class="workbench-meta">
          <slot name="meta" />
        </div>
      </header>
      <section v-if="$slots.toolbar" class="workbench-toolbar">
        <slot name="toolbar" />
      </section>
    </div>
    <section class="workbench-panel workbench-shell__content">
      <slot />
    </section>
  </div>
</template>
