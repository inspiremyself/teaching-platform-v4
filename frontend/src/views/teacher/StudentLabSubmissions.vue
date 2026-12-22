<template>
  <div class="student-submissions-page">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>{{ pageTitle }}</h1>
          </div>
          <div class="workbench-header__actions">
            <el-select :model-value="p.sortBy.value" placeholder="排序字段" @change="onSortByChange">
              <el-option label="编号" value="id" />
              <el-option label="提交时间" value="createdAt" />
            </el-select>
            <el-button link type="primary" :loading="loading" @click="fetchData">刷新</el-button>
          </div>
        </div>
      </section>
    </div>

    <section v-loading="loading" class="student-submissions-list">
      <div v-if="p.rows.value.length" class="app-list-table">
        <div class="app-list-head" role="row">
          <span class="app-list-index" role="columnheader">序号</span>
          <span role="columnheader">提交摘要</span>
          <span role="columnheader">操作</span>
        </div>
        <article v-for="(row, index) in p.rows.value" :key="row.submissionId" class="submission-row app-list-row">
          <span class="app-list-index">{{ indexWithPage(p.page.value, p.pageSize.value)(index) }}</span>
          <div class="submission-row__main">
            <div class="submission-row__head">
              <h3 class="submission-row__title app-table-title-cell" :title="row.labTitle">{{ row.labTitle }}</h3>
              <span class="submission-row__class">{{ row.className || '未标注班级' }}</span>
              <AppStatusTag :tone="statusTone(row.submitStatus)" :label="statusLabel(row.submitStatus)" />
              <span class="submission-row__score">总分 {{ row.totalScore ?? '-' }}</span>
            </div>
            <div class="submission-row__sub">
              <span>{{ formatDateTime(row.submitStatus, row.submittedAt) }}</span>
            </div>
          </div>
          <div class="submission-row__actions app-action-cell">
            <el-button type="primary" plain @click="goReportDetail(row.submissionId)">查看报告</el-button>
          </div>
        </article>
      </div>
      <AppEmptyState v-else-if="!loading" :description="emptyDescription('noData', '实验提交记录')" />
      <AppListPagination
        :page="p.page.value"
        :page-size="p.pageSize.value"
        :total="p.total.value"
        @update:page="value => { p.page.value = value; void p.load() }"
        @size-change="value => p.onPageSizeChange(value)"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { SUBMISSION_STATUS } from '@/types/enums';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { usePagedList } from '@/composables/usePagedList';
import { indexWithPage } from '@/utils/tableIndex';
import { useRoute, useRouter } from 'vue-router';
import { clearBreadcrumbLabel, setBreadcrumbLabel } from '@/router/breadcrumb';
import { listTeacherStudentLabSubmissions } from '@/api/labs';
import type { LabReportStatus, StudentLabSubmissionItem } from '@/types/lab';
import { resolveStatusPresentation } from '@/components/ui/statusPresentation';

const route = useRoute();
const router = useRouter();
const loading = ref(false);
const rows = ref<StudentLabSubmissionItem[]>([]);

const studentId = () => Number(route.params.studentId);
const p = usePagedList<StudentLabSubmissionItem>({
  fetch: async query => {
    const result = await listTeacherStudentLabSubmissions(studentId(), query);
    rows.value = result.list;
    return result;
  },
  defaultSortBy: 'id',
});
const pageTitle = computed(() => {
  const studentName = typeof route.query.studentName === 'string' ? route.query.studentName.trim() : '';
  const studentNo = typeof route.query.studentNo === 'string' ? route.query.studentNo.trim() : '';
  if (studentName && studentNo) {
    return `${studentName}（${studentNo}）历次实验提交`;
  }
  if (studentName) {
    return `${studentName} 历次实验提交`;
  }
  return '学生历次实验提交';
});

watch(pageTitle, title => setBreadcrumbLabel(route, title), { immediate: true });
onUnmounted(() => clearBreadcrumbLabel(route));

const fetchData = async () => {
  loading.value = true;
  try {
    await p.load();
    rows.value = p.rows.value;
  } finally {
    loading.value = false;
  }
};

const onSortByChange = (value: unknown) => {
  if (typeof value !== 'string') return;
  void p.onSortChange({ prop: value, order: p.sortDir.value === 'asc' ? 'ascending' : 'descending' });
};

const goReportDetail = (submissionId: number) => {
  router.push(`/teacher/lab-reports/${submissionId}`);
};

const statusOf = (status: string) => resolveStatusPresentation({ module: 'lab', kind: 'submission', scene: 'teacher', status });

const statusLabel = (status?: LabReportStatus) => (status ? statusOf(status).label : '未知');

const statusTone = (status?: LabReportStatus) => (status ? statusOf(status).tone : 'neutral');

const formatDateTime = (status?: LabReportStatus, value?: string | null) => {
  if (status === SUBMISSION_STATUS.SAVED) {
    return '已保存，尚未正式提交';
  }
  if (!value) {
    return '尚未提交';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString('zh-CN');
};

onMounted(() => {
  void fetchData();
});
</script>

<style scoped>
.student-submissions-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.student-submissions-list {
  --app-list-columns: var(--list-columns-submission);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.submission-row__main {
  min-width: 0;
}

.submission-row__head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-3);
}

.submission-row__title {
  margin: 0;
}

.submission-row__class,
.submission-row__score {
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
}

.submission-row__sub {
  margin-top: var(--space-1);
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
}

.submission-row__actions {
  display: flex;
  align-items: center;
}
</style>
