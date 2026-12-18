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
      <AppToolbarCard class="student-surveys-toolbar-card">
        <div class="toolbar-search app-search-field">
          <span class="material-symbols-outlined">search</span>
          <el-input :model-value="keyword" placeholder="搜索问卷标题" clearable @input="onKeywordInput" />
        </div>
        <div class="toolbar-filters">
          <el-select class="app-filter-field" :model-value="statusFilter" clearable placeholder="全部状态" @change="onStatusChange">
            <el-option label="全部状态" value="" />
            <el-option v-for="option in statusOptions" :key="option.value" :label="option.label" :value="option.value" />
          </el-select>
        </div>
        <el-button link type="primary" @click="resetFilters">清空筛选</el-button>
      </AppToolbarCard>
    </div>

    <div v-if="loadError" class="student-surveys__error">
      <AppEmptyState tone="error" title="问卷加载失败" :description="loadError">
        <template #actions><el-button type="primary" @click="fetchData">重新加载</el-button></template>
      </AppEmptyState>
    </div>

    <AppTableCard v-else>
      <template #header><h2>问卷清单</h2></template>
      <el-table :data="pagedItems" :empty-text="activeEmptyText">
        <el-table-column type="index" label="序号" width="48" align="left" fixed :index="indexWithPage(surveyPage, surveyPageSize)" />
        <el-table-column label="问卷名称" min-width="280" fixed>
          <template #default="{ row }">
            <div class="app-table-title-cell" :title="row.title">{{ row.title }}</div>
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="140">
          <template #default="{ row }">
            <AppStatusTag :tone="row.tone" :label="row.groupLabel" />
          </template>
        </el-table-column>
        <el-table-column label="截止时间" min-width="180">
          <template #default="{ row }">{{ formatDateTime(row.endAt, { fallback: '不限' }) }}</template>
        </el-table-column>
        <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.studentSurveys" align="left" fixed="right">
          <template #default="{ row }">
            <AppActionCell>
              <el-button link type="primary" @click="router.push(`/student/surveys/${row.id}`)">{{ row.actionLabel }}</el-button>
            </AppActionCell>
          </template>
        </el-table-column>
      </el-table>
      <AppListPagination
        :page="surveyPage"
        :page-size="surveyPageSize"
        :total="activeItems.length"
        @update:page="value => surveyPage = value"
        @size-change="value => { surveyPageSize = value; surveyPage = 1 }"
      />
    </AppTableCard>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { listStudentSurveys } from '@/api/surveys';
import { formatDateTime } from '@/utils/format';
import { indexWithPage } from '@/utils/tableIndex';
import { ACTION_COLUMN_WIDTHS } from '@/utils/actionColumnWidth';
import type { StudentSurveyItem, SurveyGroupedView } from '@/types/survey';

interface StudentSurveyItemView extends StudentSurveyItem {
  groupKey: string;
  groupLabel: string;
  tone: 'warning' | 'success' | 'info' | 'neutral';
  actionLabel: string;
}

const router = useRouter();
const grouped = ref<SurveyGroupedView>({ todo: [], ongoing: [], submitted: [], closed: [] });
const loading = ref(false);
const loadError = ref('');
const keyword = ref('');
const statusFilter = ref('');

const groups = computed(() => [
  { key: 'todo', label: '待填写', tone: 'warning' as const, items: computed(() => grouped.value.todo) },
  { key: 'ongoing', label: '进行中', tone: 'success' as const, items: computed(() => grouped.value.ongoing) },
  { key: 'submitted', label: '已提交', tone: 'info' as const, items: computed(() => grouped.value.submitted) },
  { key: 'closed', label: '已结束', tone: 'neutral' as const, items: computed(() => grouped.value.closed) },
]);

const statusOptions = computed(() => groups.value.map(group => ({ value: group.key, label: group.label })));
const surveyItems = computed<StudentSurveyItemView[]>(() =>
  groups.value.flatMap(group =>
    group.items.value.map(item => ({
      ...item,
      groupKey: group.key,
      groupLabel: group.label,
      tone: group.tone,
      actionLabel: group.key === 'ongoing' ? '填写' : '查看',
    })),
  ),
);
const normalizedKeyword = computed(() => keyword.value.trim().toLowerCase());
const activeItems = computed(() =>
  surveyItems.value.filter(item =>
    (statusFilter.value === '' || item.groupKey === statusFilter.value)
    && (!normalizedKeyword.value || item.title.toLowerCase().includes(normalizedKeyword.value)),
  ),
);
const activeStatusLabel = computed(() =>
  groups.value.find(group => group.key === statusFilter.value)?.label ?? '',
);
const activeEmptyText = computed(() => {
  if (normalizedKeyword.value) return '暂无匹配问卷';
  if (statusFilter.value === '') return '暂无问卷';
  return `暂无${activeStatusLabel.value}问卷`;
});
const surveyPage = ref(1);
const surveyPageSize = ref(10);
const pagedItems = computed(() =>
  activeItems.value.slice((surveyPage.value - 1) * surveyPageSize.value, surveyPage.value * surveyPageSize.value),
);

const onKeywordInput = (value: string) => {
  keyword.value = value;
  surveyPage.value = 1;
};

const onStatusChange = (value: unknown) => {
  statusFilter.value = typeof value === 'string' ? value : '';
  surveyPage.value = 1;
};

const resetFilters = () => {
  keyword.value = '';
  statusFilter.value = '';
  surveyPage.value = 1;
};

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
.student-surveys-toolbar-card {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
}

.toolbar-search {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface-muted);
}

.toolbar-search :deep(.el-input__wrapper) {
  background: transparent;
}

.toolbar-filters {
  display: flex;
  flex: 0 1 auto;
  flex-wrap: nowrap;
  gap: var(--space-3);
}

.student-surveys__error {
  padding: var(--space-5);
}

@media (max-width: 768px) {
  .student-surveys-toolbar-card,
  .toolbar-filters {
    flex-wrap: wrap;
  }
}
</style>
