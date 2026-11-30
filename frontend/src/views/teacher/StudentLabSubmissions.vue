<template>
  <div class="student-submissions-page">
    <section class="student-submissions-header">
      <div class="student-submissions-header__top">
        <div>
          <h1>{{ pageTitle }}</h1>
          <p>查看该学生在可见实验中的提交记录，点击进入报告详情。</p>
        </div>
        <el-select :model-value="p.sortBy.value" placeholder="排序字段" @change="onSortByChange">
          <el-option label="编号" value="id" />
          <el-option label="提交时间" value="createdAt" />
        </el-select>
        <el-button type="primary" :loading="loading" @click="fetchData">刷新</el-button>
      </div>
    </section>

    <section v-loading="loading" class="student-submissions-list">
      <template v-if="p.rows.value.length">
        <article v-for="row in p.rows.value" :key="row.submissionId" class="submission-row">
          <div>
            <h3>{{ row.labTitle }}</h3>
            <p>{{ row.className || '未标注班级' }}</p>
          </div>
          <div class="submission-row__meta">
            <AppStatusTag :tone="statusTone(row.submitStatus)" :label="statusLabel(row.submitStatus)" />
            <span>总分 {{ row.totalScore ?? '-' }}</span>
            <span>{{ formatDateTime(row.submitStatus, row.submittedAt) }}</span>
          </div>
          <el-button type="primary" plain @click="goReportDetail(row.submissionId)">查看报告</el-button>
        </article>
      </template>
      <AppEmptyState v-else-if="!loading" description="该学生暂无实验提交记录" />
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
import { SUBMISSION_STATUS } from '@/types/enums';
import { computed, onMounted, ref } from 'vue';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { usePagedList } from '@/composables/usePagedList';
import { useRoute, useRouter } from 'vue-router';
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

.student-submissions-header__top {
  display: flex;
  justify-content: space-between;
  gap: var(--space-4);
  align-items: flex-start;
}

.student-submissions-header h1 {
  margin: 0 0 var(--space-2); }

.student-submissions-header p {
  margin: 0;
  color: var(--color-text-muted);
}

.student-submissions-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.submission-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: var(--space-4);
  align-items: center;
  padding: var(--space-4) var(--space-5);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
}

.submission-row h3 {
  margin: 0 0 var(--space-1);
}

.submission-row p {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
}

.submission-row__meta {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
  align-items: flex-start;
}
</style>
