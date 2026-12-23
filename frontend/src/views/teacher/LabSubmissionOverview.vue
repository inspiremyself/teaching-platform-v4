<template>
  <WorkbenchShell
    sticky-header
    title="实验结果"
    description="班级全员 × 子题矩阵。点击学生名查看历次提交，点击题列查看全班答案。"
  >
    <template #actions>
      <ActionButton label="刷新" tone="ghost" :disabled="loading" @click="fetchOverview" />
      <ActionButton label="批量重判" tone="ghost" @click="goBlankRegrade" />
    </template>
    <template #meta>
      <span class="workbench-meta__item"><strong>{{ overview?.students.length ?? 0 }}</strong> 学生</span>
      <span class="workbench-meta__item"><strong>{{ overview?.items.length ?? 0 }}</strong> 题项</span>
      <span class="workbench-meta__item workbench-meta__item--accent">{{ overview?.labTitle || '暂无实验' }}</span>
    </template>
    <AppTableCard v-loading="loading">
      <el-table :data="p.rows.value" :empty-text="emptyDescription('noData', '总览数据')" @sort-change="p.onSortChange">
        <el-table-column type="index" label="序号" width="48" align="left" fixed :index="indexWithPage(p.page.value, p.pageSize.value)" />
        <el-table-column prop="studentName" label="学生" min-width="280" fixed sortable="custom">
          <template #default="{ row: student }">
            <el-button class="app-custom-button overview-student-link" @click="goStudentSubmissions(student.studentId, student.studentName, student.studentNo)">
              <strong class="app-table-title-cell" :title="student.studentName">{{ student.studentName }}</strong>
              <span>{{ student.studentNo }}</span>
            </el-button>
          </template>
        </el-table-column>
        <el-table-column
          v-for="item in overview?.items ?? []"
          :key="item.stepId"
          :label="`第${item.stepNo}题`"
          min-width="160"
        >
          <template #header>
            <el-button class="app-custom-button overview-item-link" @click="goItemWall(item.stepId)">{{ item.title }}</el-button>
          </template>
          <template #default="{ row: student }">
            <div class="overview-cell">
              <span class="overview-cell__badge">{{ cellOf(student, item.stepId)?.answered ? '已答' : '未答' }}</span>
              <span v-if="cellOf(student, item.stepId)?.hasText" class="overview-cell__meta">文字</span>
              <span v-if="(cellOf(student, item.stepId)?.imageCount ?? 0) > 0" class="overview-cell__meta">
                图 {{ cellOf(student, item.stepId)?.imageCount }}
              </span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="提交状态" min-width="140">
          <template #default="{ row: student }">
            <AppStatusTag
              v-if="student.submitStatus"
              :tone="statusTone(student.submitStatus)"
              :label="statusLabel(student.submitStatus)"
            />
            <AppStatusTag v-else tone="neutral" label="未提交" />
          </template>
        </el-table-column>
        <el-table-column label="批改操作" :width="ACTION_COLUMN_WIDTHS.labSubmissionOverview" align="left" fixed="right">
          <template #default="{ row: student }">
            <AppActionCell>
              <el-button
                v-if="student.submissionId != null"
                link
                type="primary"
                @click="router.push({ name: 'teacher-lab-submission-overview', params: { labId: labId() }, query: { submissionId: student.submissionId } })"
              >批改报告</el-button>
              <el-button
                v-if="student.submissionId != null"
                link
                type="primary"
                @click="openReportView(student)"
              >实验报告</el-button>
            </AppActionCell>
          </template>
        </el-table-column>
        <el-table-column label="作答行为" width="200">
          <template #default="{ row: student }">
            <div class="overview-behavior">
              <strong v-if="student.behavior">{{ formatTotalDuration(student.behavior) }}</strong>
              <span v-else>-</span>
              <span v-if="student.behavior" class="overview-behavior__paste">粘贴 {{ student.behavior.pasteCount }}次 · {{ student.behavior.pastedChars }}字符</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="风险" min-width="140">
          <template #default="{ row: student }">
            <AppStatusTag v-bind="resolveStatusOf('behaviorRisk', riskKeyOf(student.behavior))" size="small" />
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
  </WorkbenchShell>
</template>

<script setup lang="ts">
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { ACTION_COLUMN_WIDTHS } from '@/utils/actionColumnWidth';
import { SUBMISSION_STATUS } from '@/types/enums';
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { getTeacherLabSubmissionOverview } from '@/api/labs';
import WorkbenchShell from './components/workbench/WorkbenchShell.vue';
import ActionButton from './components/workbench/ActionButton.vue';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { usePagedList } from '@/composables/usePagedList';
import { indexWithPage } from '@/utils/tableIndex';
import type { LabReportStatus, LabSubmissionOverview, LabSubmissionOverviewCell, LabSubmissionOverviewStudent } from '@/types/lab';
import { resolveStatusPresentation, resolveStatusOf } from '@/components/ui/statusPresentation';
import {
  formatActiveDuration,
  formatTotalDuration,
  hasNoBehaviorData,
  riskKeyOf,
  riskTagTooltip,
} from './components/behaviorDisplay';

const route = useRoute();
const router = useRouter();
const loading = ref(false);
const overview = ref<LabSubmissionOverview | null>(null);

const labId = () => Number(route.params.labId);
const p = usePagedList<LabSubmissionOverviewStudent>({
  fetch: async query => {
    const data = await getTeacherLabSubmissionOverview(labId());
    overview.value = data;
    const field = query.sortBy === 'studentNo' ? 'studentNo' : 'studentName';
    const direction = query.sortDir === 'asc' ? 1 : -1;
    const sorted = [...data.students].sort((left, right) =>
      direction * String(left[field] ?? '').localeCompare(String(right[field] ?? ''), 'zh-CN'),
    );
    const start = (query.page - 1) * query.pageSize;
    return { list: sorted.slice(start, start + query.pageSize), total: sorted.length };
  },
  defaultSortBy: 'studentName',
  defaultSortDir: 'asc',
});

const fetchOverview = async () => {
  loading.value = true;
  try {
    await p.load();
  } finally {
    loading.value = false;
  }
};

const goStudentSubmissions = (studentId: number, studentName?: string, studentNo?: string) => {
  router.push({
    name: 'teacher-student-lab-submissions',
    params: { studentId },
    query: {
      studentName: studentName || undefined,
      studentNo: studentNo || undefined,
    },
  });
};

const goItemWall = (itemId: number) => {
  router.push({ name: 'teacher-lab-item-answers', params: { labId: labId(), itemId } });
};

const openReportView = (student: LabSubmissionOverviewStudent) => {
  if (student.submissionId == null) return;
  const href = router.resolve({
    name: 'teacher-lab-report-view',
    params: { labId: labId(), studentId: student.studentId },
  }).href;
  window.open(href, '_blank', 'noopener,noreferrer');
};

const statusOf = (status: string) => resolveStatusPresentation({ module: 'lab', kind: 'submission', scene: 'teacher', status });

const statusLabel = (status?: LabReportStatus | null) => (status ? statusOf(status).label : '未知');

const statusTone = (status?: LabReportStatus | null) => (status ? statusOf(status).tone : 'neutral');

const cellOf = (row: LabSubmissionOverviewStudent, stepId: number): LabSubmissionOverviewCell | undefined =>
  row.cells.find(cell => cell.stepId === stepId);
const goBlankRegrade = () => router.push(`/teacher/labs/${labId()}/blank-regrade/batch`);

onMounted(() => {
  void fetchOverview();
});
</script>

<style scoped>
.overview-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.overview-header {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.overview-back {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  border: none;
  background: transparent;
  color: var(--color-text-secondary);
  cursor: pointer;
  padding: 0;
}

.overview-header__top {
  display: flex;
  justify-content: space-between;
  gap: var(--space-4);
  align-items: flex-start;
}

.overview-eyebrow {
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
  margin-bottom: var(--space-2);
}

.overview-header p {
  margin: 0;
  color: var(--color-text-muted);
}

.overview-matrix-shell {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: var(--space-4);
}

.overview-matrix-wrap {
  overflow: auto;
}

.overview-matrix {
  width: 100%;
  border-collapse: collapse;
  min-width: var(--size-720);
}

.overview-matrix th,
.overview-matrix td {
  border: 1px solid var(--color-border);
  padding: var(--space-3);
  vertical-align: middle;
}

.overview-matrix__corner,
.overview-matrix__student {
  position: sticky;
  left: 0;
  background: var(--color-bg-app);
  z-index: 1;
  min-width: var(--size-180);
  text-align: left;
}

.overview-matrix__item-head {
  min-width: var(--size-140);
  background: var(--color-bg-app);
}

.overview-item-link,
.overview-student-link {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-1);
  border: none;
  background: transparent;
  cursor: pointer;
  padding: 0;
  color: inherit;
  text-align: left;
}

.overview-item-link strong,
.overview-student-link strong {
  color: var(--color-brand-teacher);
}

.overview-matrix__cell.is-answered {
  background: var(--color-status-active-soft);
}

.overview-cell {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  align-items: center;
}

.overview-cell__badge {
  font-size: var(--font-size-sm);
  font-weight: 600;
  color: var(--color-slate-600);
}

.overview-cell__meta {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
  background: var(--color-bg-subtle);
  border-radius: var(--radius-pill);
  padding: var(--space-1) var(--space-2);
}

.overview-behavior {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.overview-behavior__paste {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}

.overview-matrix__status {
  min-width: var(--size-110);
}

.overview-matrix__action-head,
.overview-matrix__action {
  min-width: var(--size-150);
  background: var(--color-white-muted);
}

.overview-matrix__action-head {
  background: var(--color-bg-app);
}

.overview-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  align-items: center;
}

.overview-matrix__behavior-head,
.overview-matrix__behavior {
  min-width: var(--size-130);
  background: var(--color-white-muted);
}

.overview-matrix__behavior-head {
  background: var(--color-bg-app);
}

.overview-matrix__behavior strong {
  font-size: var(--font-size-sm);
  color: var(--color-text-primary);
  white-space: nowrap;
}

.overview-matrix__behavior {
  font-size: var(--font-size-sm);
}

.risk-tag--muted {
  opacity: 0.65;
}

.overview-matrix__muted {
  color: var(--color-text-placeholder);
  font-size: var(--font-size-base);
}
</style>
