<template>
  <div class="lab-report-view" v-loading="loading">
    <AppBreadcrumb />
    <AppEmptyState v-if="!loading && !detail" :description="emptyDescription('noData', '实验报告')" />

    <template v-else-if="detail">
      <div class="sticky-page-head sticky-page-header">
        <section class="workbench-header">
          <div class="workbench-header__top">
            <div class="workbench-header__main lab-report-header">
              <h1>{{ detail.reportTitle }}</h1>
              <p>{{ detail.reportDate }}</p>
            </div>
          </div>

          <section class="lab-report-meta" aria-label="报告基本信息">
            <div class="workbench-meta lab-report-meta__chips">
              <span class="workbench-meta__item"><strong>课程</strong>{{ detail.courseName }}</span>
              <span class="workbench-meta__item"><strong>班级</strong>{{ detail.className || '—' }}</span>
              <span class="workbench-meta__item"><strong>实验</strong>{{ detail.labTitle }}</span>
              <span class="workbench-meta__item"><strong>学号</strong>{{ detail.studentNo || '—' }}</span>
              <span class="workbench-meta__item"><strong>姓名</strong>{{ detail.studentName || '—' }}</span>
              <span class="workbench-meta__item"><strong>同组人</strong>—</span>
              <span class="workbench-meta__item"><strong>签名</strong>—</span>
              <span
                v-if="displayScore"
                class="workbench-meta__item workbench-meta__item--accent"
              >
                <strong>指导教师评定</strong>{{ displayScore }}
              </span>
              <span v-else class="workbench-meta__item"><strong>指导教师评定</strong>—</span>
            </div>
          </section>
        </section>
      </div>

      <article class="lab-report-sheet workbench-panel">
        <div class="lab-report-sheet__body">
          <section class="lab-report-section">
            <h2>一、实验目的</h2>
            <div class="lab-report-block">{{ detail.purpose || '' }}</div>
          </section>

          <section class="lab-report-section">
            <h2>二、实验内容</h2>
            <div class="lab-report-block">{{ detail.experimentContent || '' }}</div>
          </section>

          <section class="lab-report-section">
            <h2>三、实验步骤</h2>
            <article v-for="step in detail.steps" :key="step.stepId" class="lab-report-step">
              <h3><span class="lab-report-step__badge">第{{ step.stepNo }}步</span>{{ step.stepTitle }}</h3>
              <p class="lab-report-prompt">{{ step.content }}</p>
              <p class="lab-report-label">解答</p>
              <div class="lab-report-answer-pane">{{ step.answerText || '' }}</div>
              <LabAnswerImageGallery
                v-if="step.images?.length"
                :images="step.images"
              />
            </article>
          </section>

          <section class="lab-report-section">
            <h2>四、实验小结</h2>
            <div class="lab-report-block lab-report-block--summary">{{ detail.summaryText || '' }}</div>
          </section>
        </div>
      </article>
    </template>
  </div>
</template>

<script setup lang="ts">
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { computed, onMounted, onUnmounted, ref } from 'vue';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import { useRoute } from 'vue-router';
import { clearBreadcrumbLabel, setBreadcrumbLabel } from '@/router/breadcrumb';
import { getTeacherLabReportView } from '@/api/labs';
import LabAnswerImageGallery from '@/components/lab/LabAnswerImageGallery.vue';
import AppBreadcrumb from '@/layout/AppBreadcrumb.vue';
import type { TeacherLabReportView } from '@/types/lab';

const route = useRoute();
const loading = ref(false);
const detail = ref<TeacherLabReportView | null>(null);

const labId = computed(() => Number(route.params.labId));
const studentId = computed(() => Number(route.params.studentId));
const displayScore = computed(() => detail.value?.totalScore == null ? '' : String(detail.value.totalScore));

const fetchDetail = async () => {
  if (!Number.isFinite(labId.value) || !Number.isFinite(studentId.value)) {
    detail.value = null;
    return;
  }

  loading.value = true;
  try {
    detail.value = await getTeacherLabReportView(labId.value, studentId.value);
    setBreadcrumbLabel(route, detail.value.reportTitle);
  } finally {
    loading.value = false;
  }
};

onMounted(fetchDetail);
onUnmounted(() => clearBreadcrumbLabel(route));
</script>

<style scoped>
.lab-report-view {
  min-height: calc(100vh - var(--size-42));
  background: var(--color-fill-light);
  padding: var(--space-6) var(--space-5) var(--space-10xl);
}

.lab-report-view :deep(.app-breadcrumb) {
  max-width: var(--size-880);
}

.lab-report-view .sticky-page-head,
.lab-report-view .workbench-header,
.lab-report-sheet {
  max-width: var(--size-880);
  margin: 0 auto;
}

.lab-report-view .lab-report-meta {
  margin-bottom: 0;
}

.lab-report-sheet__body {
  padding: var(--space-8xl) var(--space-8xl) var(--space-7);
}

.lab-report-header {
  text-align: center;
  margin-bottom: var(--space-6);
  padding-bottom: var(--space-5);
  border-bottom: 1px solid var(--color-border);
}

.lab-report-header p {
  margin: var(--space-2) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-md);
}

.lab-report-meta {
  margin-bottom: var(--space-8xl);
}

.lab-report-meta__chips {
  gap: var(--space-2xl);
}

.lab-report-section {
  margin-bottom: var(--space-8xl);
}

.lab-report-section:last-child {
  margin-bottom: 0;
}

.lab-report-section h2 {
  margin: 0 0 var(--space-3);
  color: var(--color-text-primary);
  font-family: 'DM Sans', 'Inter', sans-serif;
}

.lab-report-block {
  white-space: pre-wrap;
  word-break: break-word;
  padding: var(--space-4xl) var(--space-4);
  border-radius: var(--radius-lg);
  background: var(--color-bg-app);
  border: 1px solid var(--color-border);
  color: var(--color-slate-600);
  line-height: var(--line-height-body);
  font-size: var(--font-size-md);
  min-height: var(--size-24);
}

.lab-report-block--summary {
  min-height: var(--size-48);
}

.lab-report-step {
  padding: var(--space-4) var(--space-5xl);
  margin-bottom: var(--space-4xl);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
}

.lab-report-step:last-child {
  margin-bottom: 0;
}

.lab-report-step h3 {
  margin: 0 0 var(--space-3);
  color: var(--color-text-primary);}

.lab-report-step__badge {
  display: inline-block;
  margin-right: var(--space-md);
  padding: var(--space-2xs) var(--space-2);
  border-radius: var(--radius-sm);
  background: var(--color-teal-50);
  color: var(--color-brand-teacher);
  font-size: var(--font-size-sm);
  font-weight: 700;
  vertical-align: middle;
}

.lab-report-prompt {
  margin: 0 0 var(--space-3);
  padding: var(--space-3) var(--space-4xl);
  border-radius: var(--radius-lg);
  background: var(--color-bg-app);
  border: 1px solid var(--color-border);
  color: var(--color-slate-600);
  white-space: pre-wrap;
  word-break: break-word;
  line-height: var(--line-height-body);
  font-size: var(--font-size-md);
}

.lab-report-label {
  margin: 0 0 var(--space-md);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-wide);
}

.lab-report-answer-pane {
  min-height: var(--size-48);
  padding: var(--space-3) var(--space-4xl);
  border-radius: var(--radius-lg);
  background: var(--color-bg-app);
  border: 1px solid var(--color-border-soft);
  color: var(--color-text-primary);
  white-space: pre-wrap;
  word-break: break-word;
  line-height: var(--line-height-body);
  font-size: var(--font-size-md);
}

@media (max-width: 900px) {
  .lab-report-view {
    padding: var(--space-4) var(--space-3) var(--space-7);
  }

  .lab-report-sheet__body {
    padding: var(--space-5) var(--space-4) var(--space-6);
  }
}

@media print {
  .lab-report-view {
    background: var(--color-surface);
    padding: 0;
  }

  .lab-report-view .lab-report-sheet {
    box-shadow: none;
    border: 0;
  }

  .lab-report-step {
    break-inside: avoid;
  }
}
</style>
