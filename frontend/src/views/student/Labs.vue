<template>
  <div class="student-labs-page">
    <section class="workbench-header labs-header-card">
      <div class="workbench-header__top">
        <div class="workbench-header__main">
          <h1>实验任务</h1>
          <p>查看实验状态、题项数量、截止时间和实验小结要求后，直接进入作答。</p>
        </div>
        <div class="labs-header-card__stats">
          <AppMetaChip :value="String(p.total.value)" label="全部实验" />
          <AppMetaChip :value="String(activeCount)" label="进行中" tone="accent" />
          <AppMetaChip :label="`${activeFilterLabel} · ${p.total.value} 项`" />
        </div>
      </div>
    </section>

    <AppToolbarCard>
      <div class="toolbar-row">
        <div class="toolbar-search">
          <span class="material-symbols-outlined">search</span>
          <el-input :model-value="filterText('keyword')" placeholder="搜索实验名称、说明或班级" clearable @input="onKeywordInput" />
        </div>
        <div class="toolbar-filters">
          <el-select :model-value="filterText('status')" placeholder="全部任务" clearable @change="onStatusChange">
            <el-option label="全部任务" value="" />
            <el-option label="待开始" value="NOT_STARTED" />
            <el-option label="进行中" :value="SUBMISSION_STATUS.SAVED" />
            <el-option label="已提交" :value="SUBMISSION_STATUS.SUBMITTED" />
            <el-option label="已批改" :value="SUBMISSION_STATUS.GRADED" />
          </el-select>
          <el-select :model-value="p.sortBy.value" placeholder="排序字段" @change="onSortByChange">
            <el-option label="创建时间" value="createdAt" />
            <el-option label="编号" value="id" />
            <el-option label="标题" value="title" />
          </el-select>
        </div>
      </div>
      <div class="labs-toolbar-meta">
        <span>{{ keywordLabel }}</span>
        <span>当前聚焦：{{ activeFilterDescription }}</span>
        <span>共 {{ p.total.value }} 条</span>
        <span>当前排序：{{ p.sortBy.value }}（{{ p.sortDir.value === 'asc' ? '升序' : '降序' }}）</span>
      </div>
    </AppToolbarCard>

    <section class="lab-list-shell" v-loading="loading">
      <div v-if="loadError" class="state-card">
        <AppEmptyState tone="error" title="实验任务加载失败" :description="loadError">
          <template #actions>
            <el-button type="primary" @click="fetchData">重新加载</el-button>
          </template>
        </AppEmptyState>
      </div>
      <template v-else-if="p.rows.value.length">
        <article v-for="row in p.rows.value" :key="row.id" class="app-task-card student-lab-card">
          <div class="student-lab-card__main">
            <div class="student-lab-card__title-line">
              <div>
                <h3>{{ row.title }}</h3>
                <p>{{ row.description || '进入实验后按题项逐个保存作答，并在确认实验小结后统一提交。' }}</p>
              </div>
              <AppStatusTag v-bind="labStatusOf(row)" />
            </div>

            <div class="app-task-meta-grid student-lab-card__meta-grid">
              <div>
                <span class="meta-label">班级</span>
                <strong>{{ row.className }}</strong>
              </div>
              <div>
                <span class="meta-label">题项</span>
                <strong>{{ itemCountLabel(row) }}</strong>
              </div>
              <div>
                <span class="meta-label">截止</span>
                <strong>{{ formatDateTime(row.dueAt) }}</strong>
                <AppStatusTag v-if="labTimeState(row) === 'NOT_STARTED'" size="small" v-bind="resolveStatusOf('labTimeGate', 'NOT_STARTED')" />
                <AppStatusTag v-else-if="labTimeState(row) === 'OVERDUE'" size="small" v-bind="resolveStatusOf('labTimeGate', 'OVERDUE')" />
              </div>
              <div>
                <span class="meta-label">结果</span>
                <strong>{{ typeof row.totalScore === 'number' ? `${row.totalScore} 分` : '待反馈' }}</strong>
              </div>
            </div>

            <div class="student-lab-card__footer-line">
              <div class="student-lab-card__chips">
                <span class="lab-meta-chip" :class="row.summaryRequired ? 'lab-meta-chip--violet' : 'lab-meta-chip--muted'">
                  {{ row.summaryRequired ? '提交时需写实验小结' : '实验小结选填' }}
                </span>
              </div>
              <span class="lab-progress-text">{{ progressText(row) }}</span>
            </div>
          </div>

          <div class="student-lab-card__side">
            <el-button type="primary" @click="goDetail(row.id)">
              {{ actionLabel(row) }}
            </el-button>
          </div>
        </article>
      </template>
      <AppEmptyState v-else description="暂无匹配实验任务" />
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
import { SUBMISSION_STATUS } from '@/types/enums';
import type { SubmissionStatus } from '@/types/enums';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { listStudentLabs } from '@/api/labs';
import type { StudentLabListItem } from '@/types/lab';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import AppMetaChip from '@/components/ui/AppMetaChip.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { resolveStatusPresentation, resolveStatusOf } from '@/components/ui/statusPresentation';
import { formatDateTime } from '@/utils/format';
import { usePagedList } from '@/composables/usePagedList';

type TaskFilter = '' | 'ACTIVE' | SubmissionStatus;

const router = useRouter();
const loading = ref(false);
const loadError = ref('');
const p = usePagedList<StudentLabListItem>({
  fetch: listStudentLabs,
  defaultSortBy: 'createdAt',
  defaultSortDir: 'desc',
});
const filterText = (key: string): string => {
  const value = p.filters.value[key];
  return typeof value === 'string' ? value : '';
};

const activeCount = computed(() => p.rows.value.filter((row) => taskFilterOf(row) === 'ACTIVE').length);
const activeFilterLabel = computed(() => statusFilterLabel(filterText('status')));
const activeFilterDescription = computed(() => (filterText('status') ? statusFilterLabel(filterText('status')) : '全部实验任务'));
const keywordLabel = computed(() => (filterText('keyword').trim() ? `关键词“${filterText('keyword').trim()}”` : '未使用关键词'));

const onFilterInput = (key: string, value: unknown) => {
  p.setFilter(key, typeof value === 'string' && value ? value : undefined);
  void p.onFilterChange();
};
const onKeywordInput = (value: string) => onFilterInput('keyword', value);
const onStatusChange = (value: unknown) => onFilterInput('status', value);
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
    loadError.value = error instanceof Error ? error.message : '实验任务加载失败';
  } finally {
    loading.value = false;
  }
};

const goDetail = (id: number) => {
  router.push(`/student/labs/${id}/steps`);
};

const taskFilterOf = (row: StudentLabListItem): TaskFilter => {
  if (row.submissionStatus === SUBMISSION_STATUS.GRADED) return SUBMISSION_STATUS.GRADED;
  if (row.submissionStatus === SUBMISSION_STATUS.SUBMITTED) return SUBMISSION_STATUS.SUBMITTED;
  if (row.submissionStatus === SUBMISSION_STATUS.SAVED) return 'ACTIVE';
  if (typeof row.totalScore === 'number' || !!row.teacherComment) return SUBMISSION_STATUS.GRADED;
  return '';
};

const statusFilterLabel = (value: string) => {
  if (value === 'ACTIVE' || value === SUBMISSION_STATUS.SAVED) return '进行中';
  if (value === SUBMISSION_STATUS.SUBMITTED) return '已提交';
  if (value === SUBMISSION_STATUS.GRADED) return '已批改';
  return '全部任务';
};

const labStatusOf = (row: StudentLabListItem) => {
  const filter = taskFilterOf(row);
  const status = filter === '' ? '' : filter === 'ACTIVE' ? SUBMISSION_STATUS.SAVED : filter;
  return resolveStatusPresentation({ module: 'lab', kind: 'submission', scene: 'student', status, unknownLabel: '待开始' });
};

const progressText = (row: StudentLabListItem) => {
  if (row.submissionStatus === SUBMISSION_STATUS.GRADED) return '已批改，可查看题项反馈与实验小结';
  if (row.submissionStatus === SUBMISSION_STATUS.SUBMITTED) return '已提交，等待教师评分';
  if (row.submissionStatus === SUBMISSION_STATUS.SAVED) return '题项草稿已保存，可继续完善';
  return '尚未开始作答';
};

const itemCountLabel = (row: StudentLabListItem) => `${row.stepCount ?? 0} 个题项`;

const actionLabel = (row: StudentLabListItem) => {
  if (row.submissionStatus === SUBMISSION_STATUS.GRADED) return '查看结果';
  if (row.submissionStatus === SUBMISSION_STATUS.SUBMITTED) return '查看详情';
  if (row.submissionStatus === SUBMISSION_STATUS.SAVED) return '继续实验';
  return '开始实验';
};

const labTimeState = (row: StudentLabListItem) => {
  const now = Date.now();
  if (row.startAt && now < new Date(row.startAt).getTime()) return 'NOT_STARTED';
  if (row.dueAt && now >= new Date(row.dueAt).getTime()) return 'OVERDUE';
  return 'OPEN';
};

onMounted(fetchData);
</script>

<style scoped>
.student-labs-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.student-lab-card {
  border: 1px solid var(--color-border-soft);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.04);
}

.labs-header-card {
  background: linear-gradient(180deg, rgba(239, 246, 255, 0.92), rgba(255, 255, 255, 1));
}

.meta-label {
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
}

.student-labs-page h1,
.student-lab-card h3 {
  margin: 0;
  font-family: var(--font-family-display);
}

.student-labs-page h1 {color: var(--color-text-primary);
}

.student-lab-card p,
.student-lab-card small,
.labs-toolbar-meta {
  color: var(--color-text-muted);
  line-height: var(--line-height-body);
}

.labs-header-card p {
  max-width: 720px;
}

.labs-header-card__stats {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  max-width: 460px;
}

.labs-toolbar-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin-top: 10px;
  font-size: var(--font-size-sm);
}

.toolbar-search {
  flex: 1;
  min-width: 280px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface-muted);
}

.toolbar-search .material-symbols-outlined {
  color: var(--color-text-muted);
}

.toolbar-search :deep(.el-input__wrapper) {
  box-shadow: none;
  padding: 0;
}

.toolbar-filters {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}

.lab-list-shell {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.student-lab-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 188px;
  gap: 16px;
  padding: 16px 18px;
}

.student-lab-card__title-line {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
}
.student-lab-card__title-line p {
  margin: 4px 0 0;
  font-size: var(--font-size-base);
}

.student-lab-card__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.lab-meta-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 0 10px;
  border-radius: var(--radius-pill);
  background: var(--color-surface-muted);
  color: var(--color-text-primary);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
}

.lab-meta-chip--violet {
  background: var(--color-brand-admin-soft);
  color: var(--color-brand-admin);
}

.lab-meta-chip--muted {
  background: var(--color-bg-subtle);
  color: var(--color-text-muted);
}

.student-lab-card__meta-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-top: 12px;
}

.student-lab-card__meta-grid > div {
  padding: 10px 12px;
  border-radius: var(--radius-lg);
  background: var(--color-surface-muted);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.student-lab-card__meta-grid strong {
  color: var(--color-text-primary);
  font-size: var(--font-size-base);
}

.student-lab-card__footer-line {
  display: flex;
  justify-content: space-between;
  gap: 14px;
  align-items: flex-end;
  margin-top: 12px;
}

.lab-progress-text {
  margin-left: auto;
  text-align: right;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.student-lab-card__side {
  display: flex;
  align-items: center;
  padding-left: 14px;
  border-left: 1px dashed rgba(148, 163, 184, 0.35);
}

.student-lab-card__side .el-button {
  width: 100%;
}

@media (max-width: 1280px) {
  .student-lab-card__meta-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .student-lab-card {
    grid-template-columns: 1fr;
  }

  .student-lab-card__side {
    padding-left: 0;
    border-left: none;
    border-top: 1px dashed rgba(148, 163, 184, 0.35);
    padding-top: 12px;
  }

  .student-lab-card__footer-line {
    flex-direction: column;
    align-items: stretch;
  }
}

@media (max-width: 900px) {
  .workbench-header__top {
    flex-direction: column;
  }

  .student-lab-card__meta-grid {
    grid-template-columns: 1fr;
  }

  .labs-header-card__stats {
    justify-content: flex-start;
    max-width: none;
  }
}
</style>
