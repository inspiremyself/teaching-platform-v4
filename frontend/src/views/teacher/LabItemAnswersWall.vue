<template>
  <div class="answers-wall-page">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>{{ wall?.title || '子题答案墙' }}</h1>
            <p>
              {{ wall?.labTitle || '' }}
              <template v-if="wall"> · 第{{ wall.stepNo }}题</template>
            </p>
          </div>
          <div class="workbench-header__actions">
            <el-select :model-value="p.sortBy.value" placeholder="排序字段" @change="onSortByChange">
              <el-option label="学生姓名" value="studentName" />
              <el-option label="学号" value="studentNo" />
            </el-select>
            <el-button link type="primary" :loading="loading" @click="fetchWall">刷新</el-button>
          </div>
        </div>
        <p v-if="wall?.content" class="answers-wall-prompt">{{ wall.content }}</p>
      </section>
    </div>

    <section v-loading="loading" class="answers-wall-list">
      <template v-if="p.rows.value.length">
        <article v-for="entry in p.rows.value" :key="entry.studentId" class="answers-wall-card">
          <header class="answers-wall-card__header">
            <div class="answers-wall-card__identity">
              <strong class="app-table-title-cell" :title="entry.studentName">{{ entry.studentName }}</strong>
              <span>{{ entry.studentNo }}</span>
            </div>
            <div class="answers-wall-card__meta">
              <AppStatusTag v-if="entry.submitStatus" :tone="statusTone(entry.submitStatus)" :label="statusLabel(entry.submitStatus)" />
              <span v-else class="answers-wall-muted">未提交</span>
              <span v-if="entry.score != null">得分 {{ entry.score }}</span>
            </div>
          </header>

          <div v-if="entry.answerText" class="answers-wall-text">{{ entry.answerText }}</div>
          <p v-else-if="!entry.images?.length" class="answers-wall-muted">暂无作答</p>

          <LabAnswerImageGallery :images="entry.images" />

          <p v-if="entry.teacherComment" class="answers-wall-comment">教师评语：{{ entry.teacherComment }}</p>
        </article>
      </template>
      <AppEmptyState v-else-if="!loading" :description="emptyDescription('noData', '学生答案')" />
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
import { onMounted, onUnmounted, ref } from 'vue';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { usePagedList } from '@/composables/usePagedList';
import { useRoute } from 'vue-router';
import { clearBreadcrumbLabel, setBreadcrumbLabel } from '@/router/breadcrumb';
import { getTeacherLabItemAnswers } from '@/api/labs';
import LabAnswerImageGallery from '@/components/lab/LabAnswerImageGallery.vue';
import type { LabItemAnswerWall, LabItemAnswerWallEntry, LabReportStatus } from '@/types/lab';
import { resolveStatusPresentation } from '@/components/ui/statusPresentation';

const route = useRoute();
const loading = ref(false);
const wall = ref<LabItemAnswerWall | null>(null);

const labId = () => Number(route.params.labId);
const itemId = () => Number(route.params.itemId);
const p = usePagedList<LabItemAnswerWallEntry>({
  fetch: async query => {
    const data = await getTeacherLabItemAnswers(labId(), itemId());
    wall.value = data;
    setBreadcrumbLabel(route, data.title || '子题答案墙');
    const field = query.sortBy === 'studentNo' ? 'studentNo' : 'studentName';
    const direction = query.sortDir === 'asc' ? 1 : -1;
    const sorted = [...data.answers].sort((left, right) =>
      direction * String(left[field] ?? '').localeCompare(String(right[field] ?? ''), 'zh-CN'),
    );
    const start = (query.page - 1) * query.pageSize;
    return { list: sorted.slice(start, start + query.pageSize), total: sorted.length };
  },
  defaultSortBy: 'studentName',
  defaultSortDir: 'asc',
});

const fetchWall = async () => {
  loading.value = true;
  try {
    await p.load();
  } finally {
    loading.value = false;
  }
};

const onSortByChange = (value: unknown) => {
  if (typeof value !== 'string') return;
  void p.onSortChange({ prop: value, order: p.sortDir.value === 'asc' ? 'ascending' : 'descending' });
};

const statusOf = (status: string) => resolveStatusPresentation({ module: 'lab', kind: 'submission', scene: 'teacher', status });

const statusLabel = (status?: LabReportStatus | null) => (status ? statusOf(status).label : '未知');

const statusTone = (status?: LabReportStatus | null) => (status ? statusOf(status).tone : 'neutral');

onMounted(() => {
  void fetchWall();
});
onUnmounted(() => clearBreadcrumbLabel(route));
</script>

<style scoped>
.answers-wall-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.answers-wall-prompt {
  margin: 0;
  padding: var(--space-3) var(--space-4);
  background: var(--color-bg-app);
  border-radius: var(--radius-lg);
  color: var(--color-slate-600);
  line-height: var(--line-height-body);
}

.answers-wall-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.answers-wall-card {
  padding: var(--space-5) var(--space-5);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
}

.answers-wall-card__header {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  align-items: flex-start;
  margin-bottom: var(--space-3);
}

.answers-wall-card__identity {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.answers-wall-card__header strong {
  margin: 0;
}

.answers-wall-card__header span {
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
}

.answers-wall-card__meta {
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
}

.answers-wall-text {
  white-space: pre-wrap;
  line-height: var(--line-height-body);
  color: var(--color-slate-700);
}

.answers-wall-comment {
  margin: var(--space-3) 0 0;
  color: var(--color-text-secondary);
  font-size: var(--font-size-base);
}

.answers-wall-muted {
  color: var(--color-text-placeholder);
}
</style>
