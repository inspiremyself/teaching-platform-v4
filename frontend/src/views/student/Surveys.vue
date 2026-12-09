<template>
  <div class="student-surveys-page workbench-page survey-compact-sticky" v-loading="loading">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header student-surveys-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>调研问卷</h1>
            <p>按填写状态查看已发布给自己的问卷。</p>
          </div>
          <div class="workbench-header__actions">
            <el-button type="primary" @click="fetchData">刷新</el-button>
          </div>
        </div>
      </section>
      <AppToolbarCard>
        <div class="student-surveys-toolbar">共 {{ total }} 份问卷</div>
      </AppToolbarCard>
    </div>

    <div v-if="loadError" class="student-surveys__error">
      <AppEmptyState tone="error" title="问卷加载失败" :description="loadError">
        <template #actions><el-button type="primary" @click="fetchData">重新加载</el-button></template>
      </AppEmptyState>
    </div>

    <template v-else>
      <AppSectionCard v-for="group in groups" :key="group.key">
        <template #header><h2>{{ group.label }}</h2></template>
        <div v-if="group.items.value.length" class="student-surveys__list">
          <article v-for="item in group.items.value" :key="item.id" class="student-surveys__item">
            <div class="student-surveys__item-main">
              <h3>{{ item.title }}</h3>
              <p v-if="item.description">{{ item.description }}</p>
              <span v-if="item.startAt || item.endAt">有效期：{{ formatDateTime(item.startAt, { fallback: '不限' }) }} 至 {{ formatDateTime(item.endAt, { fallback: '不限' }) }}</span>
            </div>
            <AppStatusTag :tone="group.tone" :label="group.label" />
            <el-button link type="primary" @click="router.push(`/student/surveys/${item.id}`)">
              {{ group.key === 'ongoing' ? '填写' : '查看' }}
            </el-button>
          </article>
        </div>
        <AppEmptyState v-else :description="`暂无${group.label}问卷`" />
      </AppSectionCard>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppSectionCard from '@/components/ui/AppSectionCard.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';
import { listStudentSurveys } from '@/api/surveys';
import { formatDateTime } from '@/utils/format';
import type { SurveyGroupedView } from '@/types/survey';

const router = useRouter();
const grouped = ref<SurveyGroupedView>({ todo: [], ongoing: [], submitted: [], closed: [] });
const loading = ref(false);
const loadError = ref('');

const groups = computed(() => [
  { key: 'todo', label: '待填写', tone: 'warning' as const, items: computed(() => grouped.value.todo) },
  { key: 'ongoing', label: '进行中', tone: 'success' as const, items: computed(() => grouped.value.ongoing) },
  { key: 'submitted', label: '已提交', tone: 'info' as const, items: computed(() => grouped.value.submitted) },
  { key: 'closed', label: '已结束', tone: 'neutral' as const, items: computed(() => grouped.value.closed) },
]);

const total = computed(() =>
  groups.value.reduce((sum, group) => sum + group.items.value.length, 0),
);

const fetchData = async () => {
  loading.value = true;
  loadError.value = '';
  try {
    grouped.value = await listStudentSurveys();
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '问卷加载失败';
  } finally {
    loading.value = false;
  }
};

onMounted(fetchData);
</script>

<style scoped>
.student-surveys-toolbar {
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
}

.student-surveys__error {
  padding: var(--space-5);
}

.student-surveys__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.student-surveys__item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface-muted);
}

.student-surveys__item-main {
  display: flex;
  flex: 1 1 var(--survey-max-option);
  flex-direction: column;
  gap: var(--space-1);
}

.student-surveys__item-main span {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}
</style>
