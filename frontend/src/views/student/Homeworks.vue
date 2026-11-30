<template>
  <div class="student-homeworks-page workbench-page">
    <section class="workbench-header student-homeworks-header">
      <div class="workbench-header__top">
        <div class="workbench-header__main">
          <div class="student-homeworks-header__title-row">
            <h1>我的作业</h1>
            <span class="student-homeworks-header__summary">{{ p.total.value }} 条任务</span>
          </div>
        </div>
      </div>

      <div class="workbench-meta student-homeworks-meta">
        <AppMetaChip :value="String(p.total.value)" label="当前可见" />
        <AppMetaChip :value="String(activeCount)" label="进行中" />
        <AppMetaChip :value="String(upcomingCount)" label="即将截止" />
        <AppMetaChip :value="String(completedCount)" label="已提交/批改" tone="accent" />
      </div>
    </section>

    <AppToolbarCard class="student-toolbar-card">
      <div class="student-toolbar-card__main">
        <div class="student-toolbar-search">
          <span class="material-symbols-outlined">search</span>
          <el-input :model-value="filterText('keyword')" placeholder="搜索作业标题或班级" clearable @input="onKeywordInput" />
        </div>
        <div class="student-toolbar-filters">
          <el-select :model-value="filterText('status')" placeholder="全部作业状态" clearable @change="onStatusChange">
            <el-option label="全部作业状态" value="" />
            <el-option label="进行中" :value="ACTIVITY_STATUS.PUBLISHED" />
          </el-select>
          <el-select :model-value="filterText('submissionFilter')" placeholder="全部提交状态" clearable @change="onSubmissionChange">
            <el-option label="全部提交状态" value="" />
            <el-option label="未开始" value="NONE" />
            <el-option label="已保存" :value="SUBMISSION_STATUS.SAVED" />
            <el-option label="已提交" :value="SUBMISSION_STATUS.SUBMITTED" />
            <el-option label="已批改" :value="SUBMISSION_STATUS.GRADED" />
          </el-select>
          <el-select :model-value="p.sortBy.value" placeholder="排序字段" @change="onSortByChange">
            <el-option label="编号" value="id" />
            <el-option label="标题" value="title" />
            <el-option label="截止时间" value="deadline" />
          </el-select>
        </div>
      </div>
      <div class="student-toolbar-card__meta">
        <span>共 {{ p.total.value }} 条作业</span>
        <span class="student-toolbar-divider"></span>
        <span>当前页 {{ p.rows.value.length }} 条</span>
        <span class="student-toolbar-divider"></span>
        <span>当前排序：{{ p.sortBy.value }}（{{ p.sortDir.value === 'asc' ? '升序' : '降序' }}）</span>
        <el-button link type="primary" @click="resetFilters">清空筛选</el-button>
      </div>
    </AppToolbarCard>

    <section class="student-homework-list" v-loading="loading">
      <div v-if="loadError" class="state-card">
        <AppEmptyState tone="error" title="作业任务加载失败" :description="loadError">
          <template #actions>
            <el-button type="primary" @click="fetchData">重新加载</el-button>
          </template>
        </AppEmptyState>
      </div>
      <template v-else-if="p.rows.value.length">
          <article v-for="row in p.rows.value" :key="row.id" class="app-task-card student-homework-card student-homework-card--compact">
            <div class="student-homework-card__head">
              <div class="student-homework-card__title-wrap">
                <div class="student-homework-card__topline">
                  <span class="student-homework-card__eyebrow">{{ row.className || '当前班级作业' }}</span>
                  <span class="student-homework-chip">{{ dueHint(row.dueAt) }}</span>
              </div>
              <div class="student-homework-card__title-row">
                <h2>{{ row.title }}</h2>
                <AppStatusTag :tone="statusTone(row.submissionStatus)" :label="submissionStatusLabel(row.submissionStatus)" />
              </div>
                <p class="student-homework-card__desc">
                  {{ row.description || '暂无补充说明，进入详情页查看完整作答区与反馈信息。' }}
                </p>
              </div>
              <div class="student-homework-card__cta">
                <el-button type="primary" @click="goDetail(row.id)">进入详情页</el-button>
              </div>
            </div>

          <div class="app-task-meta-grid student-homework-card__info-row">
            <div class="homework-info-chip">
              <span class="student-homework-card__label">作业状态</span>
              <strong>{{ taskStageLabel(row) }}</strong>
            </div>
            <div class="homework-info-chip">
              <span class="student-homework-card__label">截止时间</span>
              <strong>{{ formatDateTime(row.dueAt) }}</strong>
            </div>
            <div class="homework-info-chip">
              <span class="student-homework-card__label">当前结果</span>
              <strong>{{ typeof row.totalScore === 'number' ? `${row.totalScore} 分` : '待反馈' }}</strong>
            </div>
            <div class="homework-info-chip homework-info-chip--status">
              <span class="student-homework-card__label">提交状态</span>
              <strong>{{ submissionStatusLabel(row.submissionStatus) }}</strong>
            </div>
          </div>
        </article>
      </template>

      <AppEmptyState v-else description="暂无匹配作业" />
    </section>

    <AppListPagination
      :page="p.page.value"
      :page-size="p.pageSize.value"
      :total="p.total.value"
      @update:page="value => { p.page.value = value; void p.load() }"
      @size-change="value => p.onPageSizeChange(value)"
    />
  </div>
</template>

<script setup lang="ts">
import { ACTIVITY_STATUS, SUBMISSION_STATUS } from '@/types/enums';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { listStudentHomeworks } from '@/api/homeworks';
import type { HomeworkListItem, HomeworkStatus, HomeworkSubmissionStatus } from '@/types/homework';
import { resolveStatusPresentation } from '@/components/ui/statusPresentation';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import AppMetaChip from '@/components/ui/AppMetaChip.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { usePagedList } from '@/composables/usePagedList';
import { formatDateTime } from '@/utils/format';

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
const completedCount = computed(() => p.rows.value.filter(row => row.submissionStatus === SUBMISSION_STATUS.SUBMITTED || row.submissionStatus === SUBMISSION_STATUS.GRADED).length);
const upcomingCount = computed(() => {
  const now = Date.now();
  const nextDay = now + 24 * 60 * 60 * 1000;
  return p.rows.value.filter(row => {
    if (!row.dueAt) return false;
    const dueTime = new Date(row.dueAt).getTime();
    return !Number.isNaN(dueTime) && dueTime >= now && dueTime <= nextDay;
  }).length;
});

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

const activityStatusOf = (status: HomeworkStatus) => resolveStatusPresentation({ module: 'homework', kind: 'activity', scene: 'student', status });

const statusLabel = (status: HomeworkStatus) => (status ? activityStatusOf(status).label : '未知');

const taskStageLabel = (row: HomeworkListItem) => {
  if (row.submissionStatus === SUBMISSION_STATUS.GRADED) return '已批改';
  if (row.submissionStatus === SUBMISSION_STATUS.SUBMITTED) return '已提交';
  if (row.submissionStatus === SUBMISSION_STATUS.SAVED) return '进行中';
  return statusLabel(row.status);
};

const submissionStatusOf = (status: string) => resolveStatusPresentation({ module: 'homework', kind: 'submission', scene: 'student', status, unknownLabel: '未开始' });

const submissionStatusLabel = (status?: HomeworkSubmissionStatus | null) => (status ? submissionStatusOf(status).label : '未开始');

const statusTone = (status?: HomeworkSubmissionStatus | null) => (status ? submissionStatusOf(status).tone : 'neutral');

const dueHint = (value?: string | null) => {
  if (!value) return '时间待定';
  const dueTime = new Date(value).getTime();
  if (Number.isNaN(dueTime)) return '截止时间待确认';

  const diff = dueTime - Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const days = Math.ceil(Math.abs(diff) / dayMs);

  if (diff < 0) return `已截止 ${days} 天`;
  if (days <= 1) return '24 小时内截止';
  return `${days} 天后截止`;
};

onMounted(fetchData);
</script>

<style scoped>
.student-homeworks-page {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.student-homeworks-hero {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  align-items: stretch;
  padding: 30px 32px;
  border-radius: 16px;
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

.student-homeworks-hero h1 {
  margin: 10px 0 0;
  color: #191c22;
}

.student-homeworks-hero p {
  margin: 10px 0 0;
  max-width: 720px;
  color: var(--color-text-secondary);
  font-size: var(--font-size-lg);
  line-height: var(--line-height-body);
}

.student-homeworks-hero__badge {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 150px;
  padding: 18px;
  border-radius: 16px;
  background: var(--color-text-primary);
  color: var(--color-text-inverse);
}

.student-homeworks-hero__badge .material-symbols-outlined {
  font-size: var(--font-size-3xl);
}

.student-homeworks-hero__badge strong {
  margin-top: 8px;
  font-size: var(--font-size-4xl);
}

.student-homeworks-hero__badge small {
  margin-top: 4px;
  color: rgba(255, 255, 255, 0.72);
}

.student-summary-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.student-summary-card {
  display: flex;
  gap: 16px;
  padding: 24px;
  border-radius: 16px;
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
  width: 54px;
  height: 54px;
  border-radius: 16px;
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
  color: #b45309;
}

.student-summary-card__icon--green {
  background: rgba(220, 252, 231, 0.9);
  color: #15803d;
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
  margin-top: 8px;
  font-size: var(--font-size-3xl);
  font-weight: var(--font-weight-bold);
  color: #191c22;
}

.student-summary-card__desc {
  margin-top: 8px;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.student-toolbar-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 22px 24px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.82);
  border: 1px solid rgba(226, 232, 240, 0.9);
  box-shadow: 0 18px 32px rgba(15, 23, 42, 0.05);
}

.student-toolbar-card__main {
  display: flex;
  gap: 16px;
  justify-content: space-between;
  align-items: center;
}

.student-toolbar-search {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  padding: 0 16px;
  min-height: 52px;
  border-radius: 16px;
  background: var(--color-bg-app);
  border: 1px solid var(--color-border);
}

.student-toolbar-search :deep(.el-input__wrapper) {
  box-shadow: none;
  background: transparent;
}

.student-toolbar-filters {
  display: flex;
  gap: 12px;
}

.student-toolbar-filters :deep(.el-select) {
  width: 180px;
}

.student-toolbar-card__meta {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
}

.student-toolbar-divider {
  width: 1px;
  height: 14px;
  background: var(--color-border-strong);
}

.student-homework-list {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
}

.student-homework-card {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 24px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(226, 232, 240, 0.9);
  box-shadow: 0 18px 38px rgba(15, 23, 42, 0.05);
}

.student-homework-card__header {
  display: flex;
  justify-content: space-between;
  gap: 14px;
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
  margin: 8px 0 0;
  color: #191c22;
}

.student-homework-card__desc {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: var(--font-size-md);
  line-height: var(--line-height-body);
}

.student-homework-card__meta-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.student-homework-card__meta-grid > div {
  padding: 14px 16px;
  border-radius: 16px;
  background: var(--color-bg-app);
  border: 1px solid var(--color-border);
}

.student-homework-card__label {
  display: block;
  margin-bottom: 6px;
  font-size: var(--font-size-base);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
  color: var(--color-text-placeholder);
}

.student-homework-card__meta-grid strong {
  color: #191c22;
  font-size: var(--font-size-md);
}

.student-homework-card__footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
}

.student-homework-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 999px;
  background: var(--color-brand-student-soft);
  color: var(--color-brand-student);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

@media (max-width: 1024px) {
  .student-homework-list,
  .student-summary-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 900px) {
  .student-homeworks-hero,
  .student-toolbar-card,
  .student-homework-card,
  .student-summary-card {
    padding: 20px;
    border-radius: 16px;
  }

  .student-homeworks-hero,
  .student-toolbar-card__main,
  .student-toolbar-filters,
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
  gap: 16px;
}

.student-homeworks-header {
  padding: 10px 12px 6px;
}

.student-homeworks-header__title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.student-homeworks-header__summary {
  display: inline-flex;
  align-items: center;
  min-height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  background: var(--color-bg-app);
  border: 1px solid var(--color-border-soft);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  font-weight: 700;
  white-space: nowrap;
}

.student-homeworks-page h1 {
  margin: 0;}

.student-homeworks-page p {
  margin: 2px 0 0;
  font-size: var(--font-size-sm);
  line-height: var(--line-height-heading);
}

.student-toolbar-card {
  gap: 8px;
  padding: 8px 10px;
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.04);
}

.student-toolbar-card__main {
  gap: 12px;
}

.student-toolbar-search {
  min-height: 36px;
  border-radius: 12px;
  padding: 0 9px;
}

.student-toolbar-filters {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.student-toolbar-filters :deep(.el-select) {
  width: 148px;
}

.student-toolbar-card__meta {
  font-size: var(--font-size-sm);
  gap: 8px;
}

.student-homework-list {
  gap: 10px;
}

.student-homework-card {
  gap: 6px;
  padding: 10px 12px;
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.04);
}

.student-homework-card__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.student-homework-card__title-wrap {
  min-width: 0;
  flex: 1;
}

.student-homework-card__topline {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-bottom: 4px;
}

.student-homework-card__title-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.student-homework-card__title-row h2 {
  margin: 0;}

.student-homework-card__desc {
  margin-top: 2px;
  font-size: var(--font-size-sm);
  line-height: var(--line-height-heading);
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.student-homework-card__info-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.homework-info-chip {
  padding: 7px 9px;
  border-radius: 8px;
  background: var(--color-bg-app);
  border: 1px solid var(--color-border);
}

.homework-info-chip strong {
  color: #191c22;
  font-size: var(--font-size-md);
}

.homework-info-chip--status {
  background: linear-gradient(135deg, rgba(248, 250, 252, 0.96), rgba(239, 246, 255, 0.9));
}

.student-homework-card__cta {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.student-homework-card__cta :deep(.el-button) {
  padding: 6px 10px;
  min-height: 28px;
}

.student-homework-chip {
  padding: 5px 8px;
  font-size: var(--font-size-sm);
}

@media (max-width: 1024px) {
  .student-homework-card__info-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .student-homeworks-header__title-row,
  .student-homework-card__head,
  .student-homework-card__title-row,
  .student-homework-card__cta {
    flex-direction: column;
    align-items: stretch;
  }

  .student-homework-card__cta {
    width: 100%;
  }

  .student-homework-card__info-row {
    grid-template-columns: 1fr;
  }
}
</style>
