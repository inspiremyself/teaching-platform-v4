<template>
  <div class="answers-wall-page">
    <section class="answers-wall-header">
      <div class="answers-wall-header__top">
        <div>
          <h1>{{ wall?.title || '子题答案墙' }}</h1>
          <p>
            {{ wall?.labTitle || '' }}
            <template v-if="wall"> · 第{{ wall.stepNo }}题</template>
          </p>
        </div>
        <el-button type="primary" :loading="loading" @click="fetchWall">刷新</el-button>
      </div>
      <p v-if="wall?.content" class="answers-wall-prompt">{{ wall.content }}</p>
    </section>

    <section v-loading="loading" class="answers-wall-list">
      <template v-if="wall?.answers.length">
        <article v-for="entry in wall.answers" :key="entry.studentId" class="answers-wall-card">
          <header class="answers-wall-card__header">
            <div>
              <strong>{{ entry.studentName }}</strong>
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
      <AppEmptyState v-else-if="!loading" description="暂无学生答案" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { SUBMISSION_STATUS } from '@/types/enums';
import { onMounted, ref } from 'vue';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import { useRoute } from 'vue-router';
import { getTeacherLabItemAnswers } from '@/api/labs';
import LabAnswerImageGallery from '@/components/lab/LabAnswerImageGallery.vue';
import type { LabItemAnswerWall, LabReportStatus } from '@/types/lab';
import { resolveStatusPresentation } from '@/components/ui/statusPresentation';

const route = useRoute();
const loading = ref(false);
const wall = ref<LabItemAnswerWall | null>(null);

const labId = () => Number(route.params.labId);
const itemId = () => Number(route.params.itemId);

const fetchWall = async () => {
  loading.value = true;
  try {
    wall.value = await getTeacherLabItemAnswers(labId(), itemId());
  } finally {
    loading.value = false;
  }
};

const statusOf = (status: string) => resolveStatusPresentation({ module: 'lab', kind: 'submission', scene: 'teacher', status });

const statusLabel = (status?: LabReportStatus | null) => (status ? statusOf(status).label : '未知');

const statusTone = (status?: LabReportStatus | null) => (status ? statusOf(status).tone : 'neutral');

onMounted(() => {
  void fetchWall();
});
</script>

<style scoped>
.answers-wall-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.answers-wall-header__top {
  display: flex;
  justify-content: space-between;
  gap: var(--space-4);
  align-items: flex-start;
}

.answers-wall-header h1 {
  margin: 0 0 var(--space-2); }

.answers-wall-header p {
  margin: 0;
  color: var(--color-text-muted);
}

.answers-wall-prompt {
  margin: 0;
  padding: var(--space-3) var(--space-4);
  background: var(--color-bg-app);
  border-radius: var(--radius-lg);
  color: #334155;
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

.answers-wall-card__header strong {
  display: block;
  margin-bottom: var(--space-1);
}

.answers-wall-card__header span {
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
}

.answers-wall-card__meta {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  align-items: flex-end;
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
}

.answers-wall-text {
  white-space: pre-wrap;
  line-height: var(--line-height-body);
  color: #1e293b;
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
