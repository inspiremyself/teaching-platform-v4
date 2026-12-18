<template>
  <div class="student-labs-page">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header labs-header-card">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>实验任务</h1>
          </div>
          <div class="labs-header-card__stats">
            <AppMetaChip :value="String(p.total.value)" label="任务总数" />
            <AppMetaChip :value="String(activeCount)" label="进行中" tone="accent" />
          </div>
        </div>
      </section>

      <AppToolbarCard>
        <div class="toolbar-row labs-toolbar-row">
          <div class="toolbar-search app-search-field">
            <span class="material-symbols-outlined">search</span>
            <el-input :model-value="filterText('keyword')" placeholder="搜索实验名称、说明或班级" clearable @input="onKeywordInput" />
          </div>
          <div class="toolbar-filters">
            <el-select class="app-filter-field" :model-value="filterText('status')" placeholder="全部任务" clearable @change="onStatusChange">
              <el-option label="全部任务" value="" />
              <el-option label="待开始" value="NOT_STARTED" />
              <el-option label="进行中" :value="SUBMISSION_STATUS.SAVED" />
              <el-option label="已提交" :value="SUBMISSION_STATUS.SUBMITTED" />
              <el-option label="已批改" :value="SUBMISSION_STATUS.GRADED" />
            </el-select>
            <el-select class="app-filter-field" :model-value="p.sortBy.value" placeholder="排序字段" @change="onSortByChange">
              <el-option label="创建时间" value="createdAt" />
              <el-option label="编号" value="id" />
              <el-option label="标题" value="title" />
            </el-select>
          </div>
          <el-button link type="primary" @click="resetFilters">清空筛选</el-button>
        </div>
      </AppToolbarCard>
    </div>

    <section class="lab-list-shell" v-loading="loading">
      <div v-if="loadError" class="state-card">
        <AppEmptyState tone="error" title="实验任务加载失败" :description="loadError">
          <template #actions>
            <el-button type="primary" @click="fetchData">重新加载</el-button>
          </template>
        </AppEmptyState>
      </div>
      <AppTableCard v-else>
        <template #header><h2>实验台账</h2></template>
        <el-table :data="p.rows.value" empty-text="暂无匹配实验任务">
          <el-table-column type="index" label="序号" width="48" align="left" fixed :index="indexWithPage(p.page.value, p.pageSize.value)" />
          <el-table-column label="实验任务" min-width="280" fixed>
            <template #default="{ row }">
              <span class="app-table-title-cell" :title="row.title">{{ row.title }}</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" min-width="140">
            <template #default="{ row }">
              <AppStatusTag v-bind="labStatusOf(row)" />
            </template>
          </el-table-column>
          <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.studentLabList" align="left" fixed="right">
            <template #default="{ row }">
              <AppActionCell>
                <el-button link type="primary" @click="goDetail(row.id)">{{ actionLabel(row) }}</el-button>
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
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { resolveStatusPresentation } from '@/components/ui/statusPresentation';
import { usePagedList } from '@/composables/usePagedList';
import { indexWithPage } from '@/utils/tableIndex';
import { ACTION_COLUMN_WIDTHS } from '@/utils/actionColumnWidth';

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

const resetFilters = () => {
  p.setFilter('keyword', '');
  p.setFilter('status', undefined);
  void p.onFilterChange();
};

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

const actionLabel = (row: StudentLabListItem) => {
  if (row.submissionStatus === SUBMISSION_STATUS.GRADED) return '查看结果';
  if (row.submissionStatus === SUBMISSION_STATUS.SUBMITTED) return '查看详情';
  if (row.submissionStatus === SUBMISSION_STATUS.SAVED) return '继续实验';
  return '开始实验';
};

onMounted(fetchData);
</script>

<style scoped>
.student-labs-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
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
.student-lab-card small {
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

.toolbar-search .material-symbols-outlined {
  color: var(--color-text-muted);
}

.toolbar-search :deep(.el-input__wrapper) {
  padding: 0;
}

.toolbar-filters {
  display: flex;
  flex: 0 1 auto;
  gap: var(--space-3);
  align-items: center;
  flex-wrap: nowrap;
}


.student-lab-card__row {
  display: contents;
}

.student-lab-card__identity {
  min-width: 0;
}

.student-lab-card__identity h3 {
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

@media (max-width: 768px) {
  .labs-toolbar-row {
    flex-wrap: wrap;
  }

  .toolbar-filters {
    flex-wrap: wrap;
  }

  .labs-header-card__stats {
    justify-content: flex-start;
    max-width: none;
  }

}
</style>
