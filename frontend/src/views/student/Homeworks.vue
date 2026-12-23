<template>
  <div class="student-homeworks-page workbench-page">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header student-homeworks-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>作业任务</h1>
          </div>
          <div class="workbench-meta student-homeworks-header__stats">
            <span class="workbench-meta__item"><strong>{{ p.total.value }}</strong><span>任务总数</span></span>
            <span class="workbench-meta__item workbench-meta__item--accent"><strong>{{ activeCount }}</strong><span>进行中</span></span>
          </div>
        </div>
      </section>

      <AppFilterToolbar
        :model-value="filterText('keyword')"
        search-placeholder="搜索作业标题或班级"
        @search="onKeywordInput"
        @clear="resetFilters"
      >
        <el-select class="app-filter-field" :model-value="filterText('status')" placeholder="全部作业状态" clearable @change="onStatusChange">
          <el-option label="全部作业状态" value="" />
          <el-option label="进行中" :value="ACTIVITY_STATUS.PUBLISHED" />
        </el-select>
        <el-select class="app-filter-field" :model-value="filterText('submissionFilter')" placeholder="全部提交状态" clearable @change="onSubmissionChange">
          <el-option label="全部提交状态" value="" />
          <el-option label="未开始" value="NONE" />
          <el-option label="已保存" :value="SUBMISSION_STATUS.SAVED" />
          <el-option label="已提交" :value="SUBMISSION_STATUS.SUBMITTED" />
          <el-option label="已批改" :value="SUBMISSION_STATUS.GRADED" />
        </el-select>
        <el-select class="app-filter-field" :model-value="p.sortBy.value" placeholder="排序字段" @change="onSortByChange">
          <el-option label="编号" value="id" />
          <el-option label="标题" value="title" />
          <el-option label="截止时间" value="deadline" />
        </el-select>
      </AppFilterToolbar>
    </div>

    <section class="student-homework-list" v-loading="loading">
      <div v-if="loadError" class="state-card">
        <AppErrorState :description="loadError" @retry="fetchData" />
      </div>
      <AppTableCard v-else>
        <template #header><h2>作业清单</h2></template>
        <el-table :data="p.rows.value" :empty-text="emptyDescription('noData', '匹配作业')">
          <el-table-column type="index" label="序号" width="48" align="left" fixed :index="indexWithPage(p.page.value, p.pageSize.value)" />
          <el-table-column label="作业任务" min-width="280" fixed>
            <template #default="{ row }">
              <span class="app-table-title-cell" :title="row.title">{{ row.title }}</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" min-width="140">
            <template #default="{ row }">
              <AppStatusTag :tone="statusTone(row.submissionStatus)" :label="submissionStatusLabel(row.submissionStatus)" />
            </template>
          </el-table-column>
          <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.studentHomeworkList" align="left" fixed="right">
            <template #default="{ row }">
              <AppActionCell>
                <el-button link type="primary" @click="goDetail(row.id)">查看详情</el-button>
              </AppActionCell>
            </template>
          </el-table-column>
        </el-table>
        <AppListPagination
          :page="p.page.value"
          :page-size="p.pageSize.value"
          :total="p.total.value"
          @update:page="value => { p.page.value = value; void p.load() }"
          @size-change="value => p.onPageSizeChange(value)"
        />
      </AppTableCard>
    </section>
  </div>
</template>

<script setup lang="ts">
import AppErrorState from '@/components/ui/AppErrorState.vue';
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { ACTIVITY_STATUS, SUBMISSION_STATUS } from '@/types/enums';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { listStudentHomeworks } from '@/api/homeworks';
import type { HomeworkListItem, HomeworkSubmissionStatus } from '@/types/homework';
import { resolveStatusPresentation } from '@/components/ui/statusPresentation';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import AppFilterToolbar from '@/components/ui/AppFilterToolbar.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { usePagedList } from '@/composables/usePagedList';
import { indexWithPage } from '@/utils/tableIndex';
import { ACTION_COLUMN_WIDTHS } from '@/utils/actionColumnWidth';

const router = useRouter();
const loading = ref(false);
const loadError = ref('');
const p = usePagedList<HomeworkListItem>({
  fetch: listStudentHomeworks,
  defaultSortBy: 'id',
  defaultSortDir: 'desc',
});
const filterText = (key: string): string => {
  const value = p.filters.value[key];
  return typeof value === 'string' ? value : '';
};

const activeCount = computed(() => p.rows.value.filter(row => row.status === ACTIVITY_STATUS.PUBLISHED).length);

const onFilterInput = (key: string, value: unknown) => {
  p.setFilter(key, typeof value === 'string' && value ? value : undefined);
  void p.onFilterChange();
};
const onKeywordInput = (value: string) => onFilterInput('keyword', value);
const onStatusChange = (value: unknown) => onFilterInput('status', value);
const onSubmissionChange = (value: unknown) => onFilterInput('submissionFilter', value);
const onSortByChange = (value: unknown) => {
  if (typeof value !== 'string') return;
  void p.onSortChange({ prop: value, order: p.sortDir.value === 'asc' ? 'ascending' : 'descending' });
};

const fetchData = async () => {
  loading.value = true;
  loadError.value = '';
  try {
    await p.load();
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '作业任务加载失败';
  } finally {
    loading.value = false;
  }
};

const goDetail = (id: number) => {
  router.push(`/student/homeworks/${id}`);
};

const resetFilters = () => {
  p.setFilter('keyword', '');
  p.setFilter('status', undefined);
  p.setFilter('submissionFilter', undefined);
  void p.onFilterChange();
};

const submissionStatusOf = (status: string) => resolveStatusPresentation({ module: 'homework', kind: 'submission', scene: 'student', status, unknownLabel: '未开始' });

const submissionStatusLabel = (status?: HomeworkSubmissionStatus | null) => (status ? submissionStatusOf(status).label : '未开始');

const statusTone = (status?: HomeworkSubmissionStatus | null) => (status ? submissionStatusOf(status).tone : 'neutral');

onMounted(fetchData);
</script>

<style scoped>
.student-homeworks-hero {
  display: flex;
  justify-content: space-between;
  gap: var(--space-5);
  align-items: stretch;
  padding: var(--space-9xl) var(--space-7);
  border-radius: var(--radius-xl);
  background: radial-gradient(circle at top right, rgba(191, 219, 254, 0.4), transparent 28%),
    linear-gradient(135deg, rgba(255,255,255,0.95), rgba(219,234,254,0.9));
  border: 1px solid rgba(191, 219, 254, 0.7);
  box-shadow: 0 20px 44px rgba(30, 41, 59, 0.08);
}

.student-homeworks-hero__eyebrow {
  font-size: var(--font-size-sm);
  font-weight: 700;
  color: var(--color-brand-student-border);
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
}

.student-homeworks-hero p {
  margin: var(--space-2xl) 0 0;
  max-width: var(--size-720);
  color: var(--color-text-secondary);
  font-size: var(--font-size-lg);
  line-height: var(--line-height-body);
}

.student-homeworks-hero__badge {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: var(--size-150);
  padding: var(--space-5xl);
  border-radius: var(--radius-xl);
  background: var(--color-text-primary);
  color: var(--color-text-inverse);
}

.student-homeworks-hero__badge .material-symbols-outlined {
  font-size: var(--font-size-3xl);
}

.student-homeworks-hero__badge strong {
  margin-top: var(--space-2);
  font-size: var(--font-size-4xl);
}

.student-homeworks-hero__badge small {
  margin-top: var(--space-1);
  color: rgba(255, 255, 255, 0.72);
}

.student-summary-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-5xl);
}

.student-summary-card {
  display: flex;
  gap: var(--space-4);
  padding: var(--space-6);
  border-radius: var(--radius-xl);
  background: rgba(255, 255, 255, 0.88);
  border: 1px solid rgba(226, 232, 240, 0.9);
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.05);
}

.student-summary-card--primary {
  background: linear-gradient(135deg, var(--color-brand-student), var(--color-brand-student-accent));
  color: var(--color-text-inverse);
}

.student-summary-card__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--size-54);
  height: var(--size-54);
  border-radius: var(--radius-xl);
  background: rgba(37, 99, 235, 0.12);
  color: var(--color-brand-student-border);
  flex-shrink: 0;
}

.student-summary-card--primary .student-summary-card__icon {
  background: rgba(255,255,255,0.16);
  color: var(--color-text-inverse);
}

.student-summary-card__icon--amber {
  background: rgba(254, 243, 199, 0.9);
  color: var(--color-amber-700);
}

.student-summary-card__icon--green {
  background: rgba(220, 252, 231, 0.9);
  color: var(--color-green-700);
}

.student-summary-card__label {
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--color-text-muted);
}

.student-summary-card--primary .student-summary-card__label,
.student-summary-card--primary .student-summary-card__desc,
.student-summary-card--primary .student-summary-card__value {
  color: var(--color-text-inverse);
}

.student-summary-card__value {
  margin-top: var(--space-2);
  font-size: var(--font-size-3xl);
  font-weight: var(--font-weight-bold);
  color: var(--color-slate-950);
}

.student-summary-card__desc {
  margin-top: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.student-homework-card__header {
  display: flex;
  justify-content: space-between;
  gap: var(--space-4xl);
  align-items: flex-start;
}

.student-homework-card__eyebrow {
  font-size: var(--font-size-sm);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
  color: var(--color-text-placeholder);
}

.student-homework-card__header h2 {
  margin: var(--space-2) 0 0;
  color: var(--color-slate-950);
}

.student-homework-card__meta-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-3);
}

.student-homework-card__meta-grid > div {
  padding: var(--space-4xl) var(--space-4);
  border-radius: var(--radius-xl);
  background: var(--color-bg-app);
  border: 1px solid var(--color-border);
}

.student-homework-card__label {
  display: block;
  margin-bottom: var(--space-md);
  font-size: var(--font-size-base);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
  color: var(--color-text-placeholder);
}

.student-homework-card__meta-grid strong {
  color: var(--color-slate-950);
  font-size: var(--font-size-md);
}

.student-homework-card__footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-4xl);
}

.student-homework-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-pill);
  background: var(--color-brand-student-soft);
  color: var(--color-brand-student);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

@media (max-width: 1024px) {
  .student-summary-grid {
    grid-template-columns: 1fr;
  }

}

@media (max-width: 900px) {
  .student-homeworks-hero,
  .student-summary-card {
    padding: var(--space-5);
    border-radius: var(--radius-xl);
  }

  .student-homeworks-hero,
  .student-homework-card__header,
  .student-homework-card__footer,
  .student-homework-card__meta-grid {
    display: flex;
    flex-direction: column;
    align-items: stretch;
  }
}

/* Student homework refactor overrides */
.student-homeworks-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.student-homeworks-header__title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2xl);
}

.student-homeworks-header__summary {
  display: inline-flex;
  align-items: center;
  min-height: var(--size-24);
  padding: 0 var(--space-2);
  border-radius: var(--radius-pill);
  background: var(--color-bg-app);
  border: 1px solid var(--color-border-soft);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  font-weight: 700;
  white-space: nowrap;
}

.student-homeworks-page p {
  margin: var(--space-2xs) 0 0;
  font-size: var(--font-size-sm);
  line-height: var(--line-height-heading);
}

.student-homework-card__head {
  display: contents;
}

.student-homework-card__title-wrap {
  min-width: 0;
  flex: 1;
}

.student-homework-card__topline {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-md);
  align-items: center;
  margin-bottom: var(--space-1);
}

.student-homework-card__title-wrap h2 {
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.student-homework-chip {
  padding: var(--space-sm) var(--space-2);
  font-size: var(--font-size-sm);
}

</style>
