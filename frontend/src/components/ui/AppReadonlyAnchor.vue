<template>
  <div class="app-action-cell app-action-cell--tight">
    <slot />
  </div>
</template>

<script setup lang="ts">
/** 只读锚点组：复用 L1 的 app-action-cell--tight 骨架（4px gap / margin-left 0），
 *  供只读详情页的操作锚点复用，不引入第二套间距规则。 */
</script>
