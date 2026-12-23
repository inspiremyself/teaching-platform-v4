<template>
  <div class="student-homework-detail" v-loading="loading">
    <AppEmptyState v-if="!loading && !detail" :description="emptyDescription('noData', '作业详情')" />

    <template v-else-if="detail">
      <section ref="heroRef" class="detail-hero sticky-page-header">
        <div class="detail-hero__body">
          <div class="detail-hero__title-block">
            <h1>{{ detail.title }}</h1>

            <div class="detail-hero__chips">
              <span class="detail-chip">
                <span class="material-symbols-outlined">school</span>
                {{ detail.className || '-' }}
              </span>
              <span class="detail-chip">
                <span class="material-symbols-outlined">play_circle</span>
                开始：{{ formatDateTime(detail.startAt) }}
              </span>
              <span class="detail-chip">
                <span class="material-symbols-outlined">event</span>
                截止：{{ formatDateTime(detail.dueAt) }}
              </span>
              <span class="detail-chip detail-chip--status">
                <span class="material-symbols-outlined">task_alt</span>
                {{ submissionStatusLabel(detail.submissionStatus) }}
              </span>
              <span v-if="autoSaveStatus !== 'idle'" class="detail-chip detail-chip--status">
                <span class="material-symbols-outlined">{{ autoSaveStatus === 'failed' ? 'error' : autoSaveStatus === 'saving' ? 'sync' : 'cloud_done' }}</span>
                {{ autoSaveStatus === 'saving' ? '保存中…' : autoSaveStatus === 'saved' ? '已保存草稿' : '草稿保存失败' }}
              </span>
            </div>
          </div>

          <div class="detail-hero__summary" aria-label="任务状态摘要">
            <span class="detail-chip">
              <span class="material-symbols-outlined">schedule</span>
              {{ countdownLabel }}
            </span>
            <span class="detail-chip detail-chip--status">
              <span class="material-symbols-outlined">task_alt</span>
              {{ submissionStatusLabel(detail.submissionStatus) }}
            </span>
          </div>

          <div class="detail-hero__actions">
            <el-button
              round
              :disabled="readonly || (detail?.submissionStatus !== SUBMISSION_STATUS.SAVED && !lastSavedDraft)"
              @click="restoreSavedDraft"
            >
              重置为已保存内容
            </el-button>
            <el-button type="primary" round :loading="submitting" :disabled="readonly" @click="submitForm">提交作业</el-button>
          </div>
        </div>
      </section>

      <section class="detail-workspace" :class="{ 'detail-workspace--with-nav': hasQuestionItems }">
        <div v-if="hasQuestionItems" class="detail-nav-column">
          <article class="detail-card detail-card--nav" :style="navStickyStyle">
            <div class="detail-card__header">
              <div>
                <h2 class="question-map-title">作业题目导航</h2>
              </div>
            </div>

            <div class="progress-panel">
              <div class="progress-panel__header">
                <span>已完成进度</span>
                <span>{{ homeworkProgressPercent }}%</span>
              </div>
              <div class="progress-track">
                <span class="progress-fill" :style="{ width: `${homeworkProgressPercent}%` }"></span><!-- 动态值：按作业作答进度计算宽度 -->
              </div>
            </div>

            <div class="homework-question-wheel">
              <el-button
                v-for="(question, index) in detail.questions"
                :key="question.id"
                class="app-custom-button homework-question-wheel__item"
                :class="{
                  'is-active': currentQuestionIndex === index,
                  'is-done': isQuestionAnswered(question),
                }"
                @click="currentQuestionIndex = index"
              >
                <span class="homework-question-wheel__badge">{{ question.sortOrder }}</span>
                <span class="homework-question-wheel__body">
                  <span class="homework-question-wheel__state">
                    {{ isQuestionAnswered(question) ? '已填写' : '待作答' }}
                  </span>
                  <strong>第{{ question.sortOrder }}题</strong>
                  <small>{{ questionTypeLabel(question.type) }} · {{ question.score }} 分</small>
                </span>
              </el-button>
            </div>
          </article>
        </div>

        <div class="detail-main-column">
          <article class="detail-card">
            <div class="detail-card__header">
              <div>
                <span class="detail-card__eyebrow">作业说明</span>
                <h2>作业说明</h2>
              </div>
            </div>

            <p class="detail-card__paragraph">{{ detail.description || '当前作业暂无额外说明。' }}</p>

            <div v-if="detail.attachmentPath" class="attachment-note">
              <span class="material-symbols-outlined">attach_file</span>
              <div>
                <strong>教师提供的附件信息</strong>
                <p>{{ detail.attachmentPath }}</p>
              </div>
            </div>

            <div class="attachment-entry">
              <span class="attachment-entry__label">提交附件</span>
              <el-input
                v-model="form.attachmentPath"
                :disabled="readonly"
                aria-label="提交附件"
                placeholder="如需补充附件，请填写附件位置或说明后再提交"
              />
              <p class="detail-card__muted">可选：需要附件时再补充附件位置或说明，提交后随作业一并提交。</p>
            </div>
          </article>

          <article class="detail-card">
            <div class="detail-card__header">
              <div>
                <span class="detail-card__eyebrow">作答区</span>
                <h2>{{ hasQuestionItems ? '逐题作答' : '在线作答' }}</h2>
              </div>
              <span class="detail-card__tip">{{ hasQuestionItems ? '填写后统一提交' : '完成作答后提交' }}</span>
            </div>

            <QuestionAnswerShell
              v-if="!hasQuestionItems"
              title="作业答案"
              hint="完成整份在线作答内容后统一提交。"
              chip="文本作答"
            >
              <TextAnswerEditor
                :model-value="textHomeworkDraft"
                :rows="16"
                :maxlength="20000"
                :disabled="readonly"
                placeholder="请输入整份文本作业内容"
                @update:model-value="updateTextHomeworkDraft"
              />
            </QuestionAnswerShell>

            <div v-else class="homework-question-list">
              <article v-if="currentQuestion" class="result-question-card">
                <div class="result-question-card__header">
                  <div>
                    <span class="result-question-card__badge">第{{ currentQuestion.sortOrder }}题</span>
                    <h2>{{ currentQuestion.stem }}</h2>
                  </div>
                  <span class="result-question-card__score">{{ currentQuestion.score }} 分</span>
                </div>

                <section
                  v-if="currentQuestionType === 'FILL_BLANK'"
                  class="homework-question-prompt"
                >
                  <div class="homework-question-prompt__label">题目内容</div>
                  <FillBlankInlineEditor
                    :model-value="currentQuestionDraft"
                    :prompt="currentQuestion.stem"
                    :disabled="readonly"
                    @update:model-value="updateCurrentQuestionDraft"
                  />
                </section>

                <QuestionAnswerShell
                  v-if="currentQuestion && currentQuestionType !== 'FILL_BLANK'"
                  title="作答区"
                  :hint="answerHint(currentQuestion.type)"
                  :chip="questionTypeLabel(currentQuestion.type)"
                >
                  <template #callout>
                    <div v-if="currentQuestionType === 'CODE'" class="code-callout">
                      <div class="code-callout__title">代码作答</div>
                      <p>请按照实验答题模式输入代码内容，提交时会同时保存兼容文本和结构化答案。</p>
                    </div>
                  </template>

                  <ChoiceAnswerEditor
                    v-if="currentQuestionType === 'SINGLE_CHOICE'"
                    :model-value="currentQuestionDraft"
                    :options="currentQuestionOptions"
                    mode="single"
                    :disabled="readonly"
                    @update:model-value="updateCurrentQuestionDraft"
                  />

                  <ChoiceAnswerEditor
                    v-else-if="currentQuestionType === 'MULTIPLE_CHOICE'"
                    :model-value="currentQuestionDraft"
                    :options="currentQuestionOptions"
                    mode="multiple"
                    :disabled="readonly"
                    @update:model-value="updateCurrentQuestionDraft"
                  />

                  <ChoiceAnswerEditor
                    v-else-if="currentQuestionType === 'TRUE_FALSE'"
                    :model-value="currentQuestionDraft"
                    :options="currentQuestionOptions"
                    mode="judge"
                    :disabled="readonly"
                    @update:model-value="updateCurrentQuestionDraft"
                  />

                  <CodeLabAnswerEditor
                    v-else-if="currentQuestionType === 'CODE'"
                    :model-value="currentQuestionDraft"
                    language="CODE"
                    :rows="14"
                    :maxlength="20000"
                    :disabled="readonly"
                    placeholder="// 请输入该题代码答案"
                    @update:model-value="updateCurrentQuestionDraft"
                  />

                  <TextAnswerEditor
                    v-else-if="currentQuestionType === 'SHORT_ANSWER'"
                    :model-value="currentQuestionDraft"
                    :rows="8"
                    :maxlength="5000"
                    :disabled="readonly"
                    placeholder="请输入该题答案"
                    @update:model-value="updateCurrentQuestionDraft"
                  />

                  <TextAnswerEditor
                    v-else
                    :model-value="currentQuestionDraft"
                    :rows="10"
                    :maxlength="5000"
                    :disabled="readonly"
                    placeholder="请输入该题答案"
                    @update:model-value="updateCurrentQuestionDraft"
                  />
                </QuestionAnswerShell>

                <div
                  v-if="showQuestionFeedback(currentQuestion)"
                  class="homework-question-feedback"
                >
                  <div class="homework-question-feedback__meta">
                    <span v-if="currentQuestion.answer?.score !== null && currentQuestion.answer?.score !== undefined">
                      得分 {{ currentQuestion.answer?.score }}/{{ currentQuestion.score }}
                    </span>
                    <span v-if="currentQuestion.answer?.teacherComment">教师已给出评语</span>
                  </div>
                  <p>{{ currentQuestion.answer?.teacherComment || '当前题目暂无教师评语。' }}</p>
                </div>
              </article>
            </div>
          </article>

          <article v-if="showHomeworkResult" class="detail-card">
            <div class="detail-card__header">
              <div>
                <span class="detail-card__eyebrow">反馈回看</span>
                <h2>反馈回看</h2>
              </div>
            </div>

            <div class="feedback-stack">
              <div class="feedback-pill">
                <span>总分</span>
                <strong>{{ detail.totalScore ?? '-' }}<template v-if="typeof detail.totalScore === 'number' && planTotalScore > 0"> / 计划满分 {{ planTotalScore }}</template></strong>
              </div>
            </div>

            <p class="detail-card__paragraph detail-card__paragraph--compact">{{ detail.teacherComment || '当前尚无教师评语。' }}</p>
          </article>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { computed, inject, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { clearBreadcrumbLabel, setBreadcrumbLabel } from '@/router/breadcrumb';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import { HomeworkDetailKey } from '@/composables/useHomeworkDetail';
import { formatDateTime } from '@/utils/format';
const { SUBMISSION_STATUS, QuestionAnswerShell, ChoiceAnswerEditor, FillBlankInlineEditor, TextAnswerEditor, CodeLabAnswerEditor, loading, submitting, detail, currentQuestionIndex, form, autoSaveStatus, lastSavedDraft, isOverdue, isNotStarted, readonly, hasQuestionItems, currentQuestion, currentQuestionDraft, currentQuestionType, currentQuestionOptions, textHomeworkDraft, homeworkProgressPercent, showHomeworkResult, planTotalScore, countdownLabel, submitForm, restoreSavedDraft, submissionStatusLabel, isQuestionAnswered, updateCurrentQuestionDraft, updateTextHomeworkDraft, showQuestionFeedback, answerHint, questionTypeLabel } = inject(HomeworkDetailKey)!;

const route = useRoute();
watch(detail, value => setBreadcrumbLabel(route, value?.title ?? '作业详情'), { immediate: true });

// 页头吸顶后高度会变（多行/窄屏换行），题目导航卡需要实时避让，否则会被页头遮住
const heroRef = ref<HTMLElement | null>(null);
const heroHeight = ref(0);
let heroObserver: ResizeObserver | null = null;

watch(
  heroRef,
  el => {
    heroObserver?.disconnect();
    heroObserver = null;
    heroHeight.value = el?.offsetHeight ?? 0;
    if (!el) return;
    heroObserver = new ResizeObserver(() => {
      heroHeight.value = el.offsetHeight;
    });
    heroObserver.observe(el);
  },
  { flush: 'post' }
);

onUnmounted(() => {
  heroObserver?.disconnect();
  clearBreadcrumbLabel(route);
});

const navStickyStyle = computed(() =>
  heroHeight.value > 0 ? { top: `calc(var(--space-3) + ${heroHeight.value}px + var(--space-3))` } : {}
);
</script>

<style scoped>
.student-homework-detail {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.detail-hero {
  padding: var(--space-4xl) var(--space-4);
  border-radius: var(--radius-xl);
  background: radial-gradient(circle at top right, rgba(191, 219, 254, 0.28), transparent 24%),
    linear-gradient(135deg, rgba(255,255,255,0.96), rgba(248,250,252,0.96));
  /* 吸顶时卡片下方内容会滚动经过，渐变本身半透明，补一层不透明底色避免透字 */
  background-color: var(--color-surface);
  border: 1px solid rgba(191, 219, 254, 0.72);
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.05);
}

.detail-hero__actions {
  display: flex;
  gap: var(--space-md);
}

.detail-hero__summary {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.detail-hero__actions :deep(.el-button) {
  min-height: var(--control-height-xs);
  padding-inline: var(--space-3);
}

.detail-hero__body {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  align-items: flex-start;
  flex-wrap: wrap;
}

.detail-hero__title-block {
  min-width: 0;
  flex: 1 1 320px;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.detail-hero__desc {
  margin: 0;
  max-width: var(--size-680);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-heading);
}

.detail-hero__chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-md);
  justify-content: flex-start;
}

.detail-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-md) var(--space-xl);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-slate-600);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.detail-chip--status {
  background: var(--el-color-primary-light-9);
  color: var(--color-brand-student);
}

.info-card__label,
.detail-card__eyebrow {
  display: block;
  margin-bottom: var(--space-md);
  font-size: var(--font-size-xs);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
  color: var(--color-text-placeholder);
}

.detail-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-4);
}

.detail-workspace--with-nav {
  grid-template-columns: var(--size-280) minmax(0, 1fr);
}

.detail-nav-column,
.detail-main-column {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.detail-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xl);
  padding: var(--space-4);
  border-radius: var(--radius-lg);
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid rgba(226, 232, 240, 0.9);
  box-shadow: 0 10px 26px rgba(15, 23, 42, 0.04);
}

.detail-card--nav {
  position: sticky;
  top: 12px;
}

.detail-card__header {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  align-items: flex-start;
}

.detail-card__tip {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  line-height: var(--line-height-heading);
  max-width: var(--size-140);
  text-align: right;
}

.detail-card__paragraph,
.detail-card__muted {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  line-height: var(--line-height-heading);
}

.detail-card__paragraph--compact {
  line-height: var(--line-height-caption);
}

.attachment-note {
  display: flex;
  gap: var(--space-3);
  padding: var(--space-2xl) var(--space-3);
  border-radius: var(--radius-lg);
  background: var(--color-brand-student-soft);
  color: var(--color-brand-student);
}

.attachment-note strong {
  display: block;
  font-size: var(--font-size-md);
}

.attachment-note p {
  margin: var(--space-1) 0 0;
  color: var(--color-slate-600);
  font-size: var(--font-size-sm);
}

.attachment-entry {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding-top: var(--space-3);
  border-top: 1px solid var(--color-border);
}

.attachment-entry__label {
  font-size: var(--font-size-xs);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
  color: var(--color-text-placeholder);
}

.answer-form :deep(.el-form-item) {
  margin-bottom: 0;
}

.answer-form :deep(.el-textarea__inner),
.result-question-card :deep(.el-textarea__inner) {
  border-radius: var(--radius-lg);
  padding: var(--space-3) var(--space-4xl);
}

.homework-question-wheel {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.question-map-title {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-semibold);
}

.question-map-title::before {
  content: '';
  width: var(--space-1);
  align-self: stretch;
  border-radius: var(--radius-pill);
  background: var(--color-action-primary);
}

.homework-question-wheel__item {
  display: grid;
  grid-template-columns: var(--size-40) minmax(0, 1fr);
  gap: var(--space-2);
  align-items: center;
  width: 100%;
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;
}

.homework-question-wheel__item:hover {
  border-color: var(--color-brand-student-accent);
  box-shadow: var(--shadow-sm);
}

.homework-question-wheel__item.is-active {
  border-color: var(--color-brand-student-border);
  background: var(--color-brand-student-soft);
}

.homework-question-wheel__item.is-done:not(.is-active) {
  border-color: var(--color-brand-teacher-border);
  background: var(--color-brand-teacher-soft);
  color: var(--color-brand-teacher);
}

.homework-question-wheel__badge {
  display: grid;
  place-items: center;
  width: var(--size-40);
  height: var(--size-40);
  border-radius: var(--radius-md);
  background: var(--color-border);
  color: var(--color-text-primary);
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-bold);
}

.homework-question-wheel__item.is-active .homework-question-wheel__badge {
  background: var(--color-brand-student-border);
  color: var(--color-text-inverse);
}

.homework-question-wheel__item.is-done:not(.is-active) .homework-question-wheel__badge {
  background: var(--color-success-strong);
  color: var(--color-text-inverse);
}

.homework-question-wheel__body {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
}

.homework-question-wheel__state {
  color: var(--color-brand-student-border);
  font-size: var(--font-size-xs);
  font-weight: 700;
}

.homework-question-wheel__body strong {
  color: var(--color-slate-950);
  font-size: var(--font-size-base);
}

.homework-question-wheel__body small {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}

.homework-question-prompt {
  margin-bottom: var(--space-3);
  padding: var(--space-3) var(--space-4xl);
  border-radius: var(--radius-lg);
  background: var(--color-bg-app);
}

.homework-question-prompt__label {
  margin-bottom: var(--space-2);
  color: var(--color-slate-600);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.code-callout {
  margin-bottom: var(--space-3);
  padding: var(--space-2xl) var(--space-3);
  border-radius: var(--radius-lg);
  background: var(--color-brand-student-soft);
  color: var(--color-brand-student);
}

.code-callout__title {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-bold);
}

.code-callout p {
  margin: var(--space-1) 0 0;
  color: var(--color-slate-600);
  font-size: var(--font-size-sm);
}

.homework-question-feedback {
  margin-top: var(--space-3);
  padding: var(--space-2xl) var(--space-3);
  border-radius: var(--radius-lg);
  background: var(--color-bg-app);
  border: 1px solid var(--color-border);
}

.homework-question-feedback__meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-bottom: var(--space-md);
  color: var(--color-brand-student);
  font-size: var(--font-size-xs);
  font-weight: 700;
}

.homework-question-feedback p {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-caption);
  white-space: pre-wrap;
}

.feedback-stack {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-md);
}

.feedback-pill {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-2) var(--space-2xl);
  border-radius: var(--radius-lg);
  background: var(--color-bg-app);
  border: 1px solid var(--color-border);
}

.feedback-pill span {
  color: var(--color-text-placeholder);
  font-size: var(--font-size-sm);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
}

.feedback-pill strong {
  color: var(--color-slate-950);
  font-size: var(--font-size-lg);
}

.feedback-pill--blue {
  background: var(--color-brand-student-soft);
}

.homework-question-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xl);
}

.progress-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-2xl) var(--space-3);
  border-radius: var(--radius-lg);
  background: var(--color-bg-app);
  border: 1px solid var(--color-border);
}

.progress-panel__header {
  display: flex;
  justify-content: space-between;
  gap: var(--space-2);
  color: var(--color-slate-600);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.progress-track {
  width: 100%;
  height: var(--size-8);
  overflow: hidden;
  border-radius: var(--radius-pill);
  background: var(--el-color-primary-light-9);
}

.progress-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(135deg, var(--color-brand-student-border), var(--color-sky-400));
}

.result-question-card {
  padding: var(--space-2xl);
  border-radius: var(--radius-lg);
  background: var(--color-bg-app);
  border: 1px solid var(--color-border);
}

.result-question-card__header {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  align-items: flex-start;
  margin-bottom: var(--space-2xl);
}

.result-question-card__badge {
  display: inline-flex;
  align-items: center;
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-pill);
  background: var(--color-brand-student-soft);
  color: var(--color-brand-student);
  font-size: var(--font-size-xs);
  font-weight: 700;
}

.result-question-card h2 {
  margin: var(--space-2) 0 0;
  color: var(--color-slate-950);
}

.result-question-card__score {
  color: var(--color-brand-student);
  font-size: var(--font-size-xs);
  font-weight: 700;
}

@media (max-width: 1280px) {
  .detail-workspace--with-nav {
    grid-template-columns: 1fr;
  }

  .detail-card--nav {
    position: static;
  }
}

@media (max-width: 900px) {
  .detail-hero,
  .detail-card,
  .info-card {
    padding: var(--space-4xl);
    border-radius: var(--radius-xl);
  }

  .detail-hero__body,
  .detail-hero__actions,
  .detail-card__header,
  .feedback-stack {
    display: flex;
    flex-direction: column;
    align-items: stretch;
  }

  .detail-card__tip {
    max-width: none;
    text-align: left;
  }
}

@media (max-width: 640px) {
  .result-question-card__header {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
