<template>
  <section class="app-section-card">
    <header v-if="$slots.header" class="app-section-card__header"><slot name="header" /></header>
    <div class="app-section-card__body"><slot /></div>
  </section>
</template>
