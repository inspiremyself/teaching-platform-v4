<template>
  <div class="exam-detail-page">
    <div v-if="lockdown.active && lockdown.showWatermark" class="exam-watermark" aria-hidden="true">
      <span>{{ lockdown.watermarkText }}</span>
      <span>{{ lockdown.watermarkText }}</span>
      <span>{{ lockdown.watermarkText }}</span>
    </div>
    <div v-if="lockdown.maskVisible" class="exam-lockdown-mask" role="dialog" aria-modal="true" aria-labelledby="fullscreen-mask-title">
      <div class="exam-lockdown-mask__card">
        <span class="material-symbols-outlined">fullscreen</span>
        <h2 id="fullscreen-mask-title">请返回全屏继续作答</h2>
        <p>{{ lockdown.fullscreenFailureReason || '强制全屏期间不能作答，返回全屏成功后才会恢复答题区。' }}</p>
        <p>{{ integritySummary }}</p>
        <div class="exam-lockdown-mask__actions">
          <el-button class="app-custom-button primary-action" :disabled="lockdown.fullscreenPending" @click="lockdown.continueExam" link type="primary">返回全屏</el-button>
          <el-button class="app-custom-button secondary-action" @click="safeLeave" link type="primary">安全离开本页</el-button>
        </div>
      </div>
    </div>

    <div
      v-if="isLegacyNoEndAt && (state === 'A' || state === 'B')"
      class="intro-notice intro-notice--info legacy-notice"
    >
      <span class="material-symbols-outlined">info</span>
      <span>本场未设置统一截止时间，按个人限时收卷；如教师需要统一截止时间，需新建考试。</span>
    </div>

    <section v-if="state === 'A' && detail">
      <article class="intro-card intro-card--hero">
        <div class="sticky-page-header intro-sticky-head">
          <div class="intro-card__topline">
            <div>
              <div class="intro-card__eyebrow">考试概览</div>
              <h1>{{ detail.title }}</h1>
              <p>{{ detail.description || '确认时间与规则后即可开始。' }}</p>
            </div>
            <div class="intro-actions">
              <el-button class="app-custom-button primary-action" :loading="false" :disabled="starting || notStarted" @click="doStart" type="primary">
                <span class="material-symbols-outlined">play_circle</span>
                {{ starting ? '正在开始考试' : '开始考试' }}
              </el-button>
            </div>
          </div>

          <div v-if="notStarted" class="intro-notice">
            <span class="material-symbols-outlined">schedule</span>
            <span>考试尚未开始，开始时间 {{ formatShortDateTime(detail.startAt, { fallback: '未设置' }) }}</span>
          </div>

          <div class="intro-metrics">
            <div class="intro-metric intro-metric--wide">
              <span>考试窗口</span>
              <strong>{{ formatWindow(detail.startAt, detail.endAt) }}</strong>
            </div>
            <div class="intro-metric">
              <span>时长</span>
              <strong>{{ detail.durationMinutes }} 分钟</strong>
            </div>
            <div class="intro-metric">
              <span>题目数</span>
              <strong>{{ notStarted ? '待开始' : `${questions.length} 题` }}</strong>
            </div>
          </div>
        </div>

        <div class="intro-rules">
          <div class="intro-rules__title">作答须知</div>
          <ul class="bullet-list">
            <li>开始后连续计时 {{ detail.durationMinutes }} 分钟；若考试窗口先结束，则按窗口结束时间收卷。</li>
            <li>交卷后不可修改答案。</li>
            <li>主观题结果可能稍后更新。</li>
          </ul>
        </div>
      </article>
    </section>

    <section
      v-else-if="state === 'B'"
      class="taking-layout"
      :inert="lockdown.maskVisible || undefined"
      :aria-hidden="lockdown.maskVisible ? 'true' : undefined"
      @copy="lockdown.onCopy"
      @cut="lockdown.onCut"
      @paste="lockdown.onPaste"
      @contextmenu="lockdown.onContextMenu"
      @dragstart="lockdown.onDragStart"
    >
      <header class="taking-header sticky-page-header">
        <div>
          <div class="taking-header__eyebrow">进行中</div>
          <h1>{{ detail?.title }}</h1>
        </div>
        <div class="taking-header__actions">
          <div class="timer-shell" :class="{ 'timer-shell--urgent': isTimerUrgent }">
            <span class="material-symbols-outlined">timer</span>
            <div class="timer-shell__body">
              <strong>{{ formatTime(remainingSeconds) }}</strong>
              <small>{{ deadlineText }}</small>
              <small>{{ limitText }} · 到点自动交卷</small>
            </div>
          </div>
          <el-button class="app-custom-button primary-action primary-action--danger" :disabled="submitting || deadlineReached" @click="confirmSubmit" type="primary">
            交卷
          </el-button>
        </div>
      </header>

      <div
        v-if="lockdown.active"
        :class="['integrity-notice-bar', lockdown.integrityAlert ? `integrity-notice-bar--${lockdown.integrityAlert.tone}` : '']"
        role="status"
        aria-live="assertive"
      >
        <span class="material-symbols-outlined">{{ lockdown.integrityAlert?.tone === 'danger' ? 'dangerous' : 'visibility_off' }}</span>
        <div class="integrity-notice-bar__body">
          <div v-if="lockdown.integrityAlert" class="integrity-notice-bar__alert">
            <strong>{{ lockdown.integrityAlert.title }}</strong>
            <span>{{ lockdown.integrityAlert.message }}</span>
          </div>
          <span class="integrity-notice-bar__summary">{{ integritySummary }}</span>
        </div>
      </div>

      <div v-if="deadlineSubmitFailed" class="submit-failure-bar">
        <span class="material-symbols-outlined">error</span>
        <p>考试已结束，自动交卷失败，请立即重试或联系教师</p>
        <el-button class="app-custom-button primary-action primary-action--danger" :disabled="submitting" @click="doSubmit({ manual: true })" type="primary">
          重新交卷
        </el-button>
      </div>

      <div class="taking-grid">
        <main class="question-column">
          <article v-if="currentQuestion" class="question-card">
            <div class="question-card__header">
              <div>
                <span class="question-card__badge">第 {{ currentIndex + 1 }} 题 / 共 {{ questions.length }} 题</span>
                <h2>{{ currentQuestion.stem }}</h2>
              </div>
              <span class="question-card__score">{{ currentQuestion.questionScore ?? currentQuestion.score ?? 0 }} 分</span>
            </div>

            <div class="question-card__body">
              <section v-if="currentQuestionType === 'FILL_BLANK'" class="exam-question-prompt">
                <div class="exam-question-prompt__label">题目内容</div>
                <FillBlankInlineEditor
                  :model-value="currentQuestionDraft"
                  :prompt="currentQuestion.stem"
                  :disabled="submitting || deadlineReached"
                  @update:model-value="updateCurrentQuestionDraft"
                />
              </section>

              <QuestionAnswerShell
                v-if="currentQuestionType !== 'FILL_BLANK'"
                title="作答区"
                :hint="answerHint(currentQuestion)"
                :chip="questionTypeLabel(currentQuestion)"
              >
                <template #callout>
                  <div v-if="currentQuestionType === 'CODE'" class="exam-code-callout">
                    <div class="exam-code-callout__title">代码题作答</div>
                    <p>复用实验题的代码作答交互，交卷时同步提交兼容文本与结构化答案。</p>
                  </div>
                </template>

                <ChoiceAnswerEditor
                  v-if="currentQuestionType === 'SINGLE_CHOICE'"
                  :model-value="currentQuestionDraft"
                  :options="currentQuestionOptions"
                  mode="single"
                  :disabled="submitting || deadlineReached"
                  @update:model-value="updateCurrentQuestionDraft"
                />

                <ChoiceAnswerEditor
                  v-else-if="currentQuestionType === 'MULTIPLE_CHOICE'"
                  :model-value="currentQuestionDraft"
                  :options="currentQuestionOptions"
                  mode="multiple"
                  :disabled="submitting || deadlineReached"
                  @update:model-value="updateCurrentQuestionDraft"
                />

                <ChoiceAnswerEditor
                  v-else-if="currentQuestionType === 'TRUE_FALSE'"
                  :model-value="currentQuestionDraft"
                  :options="currentQuestionOptions"
                  mode="judge"
                  :disabled="submitting || deadlineReached"
                  @update:model-value="updateCurrentQuestionDraft"
                />

                <CodeLabAnswerEditor
                  v-else-if="currentQuestionType === 'CODE'"
                  :model-value="currentQuestionDraft"
                  language="CODE"
                  :rows="14"
                  :maxlength="20000"
                  :disabled="submitting || deadlineReached"
                  placeholder="// 请输入代码答案"
                  @update:model-value="updateCurrentQuestionDraft"
                />

                <TextAnswerEditor
                  v-else-if="currentQuestionType === 'SHORT_ANSWER'"
                  :model-value="currentQuestionDraft"
                  :rows="8"
                  :maxlength="5000"
                  :disabled="submitting || deadlineReached"
                  placeholder="请输入简答内容"
                  @update:model-value="updateCurrentQuestionDraft"
                />

                <TextAnswerEditor
                  v-else
                  :model-value="currentQuestionDraft"
                  :rows="12"
                  :maxlength="5000"
                  :disabled="submitting || deadlineReached"
                  placeholder="请输入答案"
                  @update:model-value="updateCurrentQuestionDraft"
                />
              </QuestionAnswerShell>
            </div>

            <div class="question-card__footer">
              <el-button class="app-custom-button secondary-action" :disabled="currentIndex === 0" @click="currentIndex -= 1" link type="primary">上一题</el-button>
              <div class="question-card__footer-actions">
                <el-button class="app-custom-button secondary-action" :disabled="currentIndex >= questions.length - 1" @click="currentIndex += 1" link type="primary">下一题</el-button>
              </div>
            </div>
          </article>
        </main>

      </div>

      <el-button
        class="app-custom-button taking-map-fab"
        :aria-expanded="takingMapOpen ? 'true' : 'false'"
        @click="takingMapOpen = !takingMapOpen"
      >
        <span class="material-symbols-outlined">grid_view</span>题号导航
      </el-button>
      <section v-if="takingMapOpen" class="taking-map-drawer" aria-label="题号导航">
        <header class="taking-map-drawer__header">
          <h3 class="question-map-title">题号导航</h3>
          <div class="taking-map-drawer__tools">
            <span>{{ progressPercent }}%</span>
            <el-button class="app-custom-button taking-map-drawer__close" @click="takingMapOpen = false">取消</el-button>
          </div>
          <div class="progress-track">
            <div class="progress-track__fill" :style="{ width: `${progressPercent}%` }"></div><!-- 动态值：按作答进度计算宽度 -->
          </div>
        </header>
        <div class="question-map-grid">
          <el-button
            v-for="(question, index) in questions"
            :key="question.questionId"
            :class="['app-custom-button', 'question-map-item', questionMapTone(question.questionId, index), { 'is-current': index === currentIndex }]"
            @click="currentIndex = index; takingMapOpen = false"
          >
            {{ index + 1 }}
          </el-button>
        </div>
        <div class="map-legend">
          <span><i class="dot dot--done"></i>已作答</span>
          <span><i class="dot dot--current"></i>当前题</span>
        </div>
        <div class="map-stats">
          <div><span>总题数</span><strong>{{ questions.length }}</strong></div>
          <div><span>未作答</span><strong>{{ unansweredCount }}</strong></div>
          <div><span>已作答</span><strong>{{ answeredCount }}</strong></div>
        </div>
      </section>
    </section>

    <section v-else-if="state === 'C' && detail" class="result-layout">
      <div class="sticky-page-header result-sticky-head">
        <header class="result-header">
          <div>
            <div class="result-header__eyebrow">结果</div>
            <h1>{{ detail.title }}</h1>
            <p>{{ resultStatusDescription }}</p>
          </div>
        </header>

        <section class="result-summary-strip">
          <div class="result-summary-strip__item result-summary-card--status">
            <span class="result-summary-strip__label">状态</span>
            <strong class="result-summary-strip__value">{{ statusLabel(detail.submissionStatus) }}</strong>
          </div>
          <template v-if="resultMode === 'result'">
            <div class="result-summary-strip__item">
              <span class="result-summary-strip__label">自动评分</span>
              <strong class="result-summary-strip__value">{{ canShowResult ? displayScore(detail.autoScore) : '-' }}</strong>
            </div>
            <div class="result-summary-strip__item">
              <span class="result-summary-strip__label">教师评分</span>
              <strong class="result-summary-strip__value">{{ canShowResult ? displayScore(detail.manualScore) : '-' }}</strong>
            </div>
            <div class="result-summary-strip__item result-summary-card--accent">
              <span class="result-summary-strip__label">总分</span>
              <strong class="result-summary-strip__value">{{ totalScoreText }}<template v-if="canShowResult && planTotalScore > 0"> / 计划满分 {{ planTotalScore }}</template></strong>
            </div>
            <div v-if="questions.length" class="result-summary-strip__item">
              <span class="result-summary-strip__label">答题情况</span>
              <strong class="result-summary-strip__value">答对 {{ correctCount }} / 共 {{ questions.length }} 题</strong>
            </div>
          </template>
        </section>
      </div>

      <el-alert
        v-if="resultMode !== 'result'"
        :title="resultStatusTitle"
        type="info"
        :closable="false"
        class="result-alert"
      />

      <div v-if="resultMode === 'result'" class="result-grid">
        <main class="result-main">
          <article
            v-for="(question, index) in questions"
            :key="question.questionId"
            :id="`result-question-${question.questionId}`"
            :class="['result-question-card', toneOf(question) !== 'none' ? `result-question-card--${toneOf(question)}` : '']"
          >
            <div class="result-question-card__header">
              <div>
                <span class="result-question-card__badge">第{{ index + 1 }}题</span>
                <span v-if="toneOf(question) !== 'none'" :class="['result-status-badge', `result-status-badge--${toneOf(question)}`]">
                  <span class="material-symbols-outlined">{{ toneBadge[toneOf(question)].icon }}</span>
                  {{ toneBadge[toneOf(question)].text }}
                </span>
                <h2>{{ question.stem }}</h2>
              </div>
              <span :class="['result-question-card__score', toneOf(question) !== 'none' ? `result-question-card__score--${toneOf(question)}` : '']">
                {{ questionScoreText(question.questionId, question) }}
              </span>
            </div>

            <ExamOptionReview
              :options-json="question.optionsJson"
              :question-type="qType(question)"
              :student-answer="question.studentAnswer ?? question.answer"
              :standard-answer="canShowResult ? question.answerJson : null"
            />

            <div :class="['result-answer-block', toneOf(question) === 'correct' || toneOf(question) === 'wrong' ? `result-answer-block--${toneOf(question)}` : '']">
              <div class="result-answer-block__label">
                <span v-if="toneOf(question) !== 'none'" class="material-symbols-outlined result-answer-block__icon">{{ toneBadge[toneOf(question)].icon }}</span>
                你的答案
              </div>
              <div class="result-answer-block__value">{{ formatDisplayAnswer(question.studentAnswer ?? question.answer) }}</div>
            </div>

            <div class="result-answer-grid">
              <div class="result-answer-block result-answer-block--light">
                <div class="result-answer-block__label">参考答案</div>
              <div class="result-answer-block__value">{{ canShowResult ? referenceAnswerText(question.questionId, question) : '暂未公开参考答案' }}</div>
              </div>
              <div class="result-answer-block result-answer-block--light">
                <div class="result-answer-block__label">评分信息</div>
                <div class="result-answer-block__value">{{ canShowResult ? resultMetaText(question.questionId) : '成绩暂未开放' }}</div>
              </div>
              <div class="result-answer-block result-answer-block--light result-answer-block--full">
                <div class="result-answer-block__label">题目解析</div>
                <div class="result-answer-block__value">
                  {{ canShowResult ? analysisTextOf(question.questionId, question) : '成绩暂未开放' }}
                </div>
              </div>
            </div>

            <div v-if="canShowResult && resultAnswerMap[question.questionId]?.teacherComment" class="teacher-comment-box">
              <div class="teacher-comment-box__label">教师评语</div>
              <div>{{ resultAnswerMap[question.questionId].teacherComment }}</div>
            </div>
          </article>
        </main>

      </div>

      <template v-if="resultMode === 'result' && questions.length">
        <el-button
          class="app-custom-button result-map-fab"
          :aria-expanded="resultMapOpen ? 'true' : 'false'"
          @click="resultMapOpen = !resultMapOpen"
        >
          <span class="material-symbols-outlined">grid_view</span>对错速览
        </el-button>
        <section v-if="resultMapOpen" class="result-map-drawer" aria-label="对错速览">
          <header class="result-map-drawer__header">
            <h3 class="question-map-title">对错速览</h3>
            <el-button class="app-custom-button result-map-drawer__close" @click="resultMapOpen = false">取消</el-button>
          </header>
          <div class="question-map-grid">
            <el-button
              v-for="(question, index) in questions"
              :key="question.questionId"
              :class="['app-custom-button', 'question-map-item', resultMapItemClass(question)]"
              @click="scrollToResultQuestion(question.questionId); resultMapOpen = false"
            >
              {{ index + 1 }}
            </el-button>
          </div>
          <div class="map-legend">
            <span><i class="dot dot--correct"></i>答对</span>
            <span><i class="dot dot--wrong"></i>答错</span>
            <span><i class="dot dot--manual"></i>教师评分题</span>
          </div>
          <ul class="bullet-list">
            <li>自动题立即展示结果。</li>
            <li>主观题批改后更新。</li>
            <li>若仍为“已提交”，请稍后再查看。</li>
          </ul>
        </section>
      </template>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { clearBreadcrumbLabel, setBreadcrumbLabel } from '@/router/breadcrumb';
import { ExamDetailKey } from '@/composables/useExamDetail';
import ExamOptionReview from '@/components/exam/ExamOptionReview.vue';
import { formatShortDateTime } from '@/utils/format';
const { QuestionAnswerShell, ChoiceAnswerEditor, FillBlankInlineEditor, TextAnswerEditor, CodeLabAnswerEditor, state, detail, lockdown, questions, currentIndex, remainingSeconds, starting, submitting, resultAnswerMap, timer, deadlineReached, deadlineSubmitFailed, isTimerUrgent, deadlineText, limitText, isLegacyNoEndAt, currentQuestion, notStarted, currentQuestionDraft, currentQuestionType, currentQuestionOptions, answeredCount, unansweredCount, progressPercent, canShowResult, resultMode, resultStatusTitle, totalScoreText, planTotalScore, resultStatusDescription, updateCurrentQuestionDraft, questionTypeLabel, answerHint, formatTime, statusLabel, formatDisplayAnswer, formatWindow, questionMapTone, displayScore, questionScoreText, referenceAnswerText, resultMetaText, analysisTextOf, resultTone, correctCount, scrollToResultQuestion, qType, doStart, doSubmit, confirmSubmit } = inject(ExamDetailKey)!;

/** 结果态三态展示映射：tone 由 composable 判定，此处只做图标/文案/导航类名的呈现转换 */
type ResultTone = 'correct' | 'wrong' | 'manual' | 'none';
const router = useRouter();
const route = useRoute();
watch(detail, value => setBreadcrumbLabel(route, value?.title ?? '考试详情'), { immediate: true });
const resultMapOpen = ref(false);
const takingMapOpen = ref(false);
const integritySummary = computed(() => {
  if (lockdown.violationCount === null) {
    return `服务端次数同步中；本页面已观测退出全屏 ${lockdown.fullscreenExitCount} 次。`;
  }
  const base = `当前违规 ${lockdown.violationCount} 次（服务端） · 切标签 ${lockdown.leaveCount} 次（服务端） · 退出全屏 ${lockdown.fullscreenExitCount} 次（本页面观测） · `;
  return lockdown.remainingViolationCount === null
    ? `${base}剩余次数不限。`
    : `${base}剩余 ${lockdown.remainingViolationCount} 次。`;
});
const safeLeave = () => {
  void router.push('/student/exams');
};
const toneOf = (question: { questionId: number }): ResultTone => resultTone(question.questionId);
const toneBadge: Record<ResultTone, { icon: string; text: string }> = {
  correct: { icon: 'check_circle', text: '回答正确' },
  wrong: { icon: 'cancel', text: '回答错误' },
  manual: { icon: 'hourglass_top', text: '教师评分题' },
  none: { icon: '', text: '' },
};
function resultMapItemClass(question: { questionId: number }): string {
  const tone = toneOf(question);
  return tone === 'none' ? '' : `is-${tone}`;
}
function closeMapOnEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape') return;
  resultMapOpen.value = false;
  takingMapOpen.value = false;
}
watch(resultMode, (mode) => {
  if (mode !== 'result') resultMapOpen.value = false;
});
watch(state, (next) => {
  if (next !== 'B') takingMapOpen.value = false;
});
function syncMapKeydown() {
  if (resultMapOpen.value || takingMapOpen.value) {
    document.addEventListener('keydown', closeMapOnEscape);
  } else {
    document.removeEventListener('keydown', closeMapOnEscape);
  }
}
watch(resultMapOpen, syncMapKeydown);
watch(takingMapOpen, syncMapKeydown);
onUnmounted(() => {
  document.removeEventListener('keydown', closeMapOnEscape);
  clearBreadcrumbLabel(route);
});
</script>

<style scoped>
.exam-detail-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.exam-watermark {
  position: fixed;
  inset: 0;
  z-index: 5;
  pointer-events: none;
  user-select: none;
  color: var(--color-text-muted);
  opacity: 0.12;
  display: grid;
  place-items: center;
  gap: 25vh;
  font-size: var(--font-size-2xl);
}

.exam-lockdown-mask {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: var(--color-text-primary);
  color: var(--color-text-inverse);
  display: grid;
  place-items: center;
}

.exam-lockdown-mask__card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  text-align: center;
  padding: var(--space-6);
}

.exam-lockdown-mask__card p {
  margin: 0;
  color: var(--color-text-inverse);
}

.exam-lockdown-mask__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-3);
}

:global(.exam-integrity-notification) {
  border: 2px solid var(--color-warning);
  background: var(--color-warning-soft);
}

:global(.exam-integrity-notification--danger) {
  border-color: var(--color-danger);
  background: var(--color-danger-soft);
}

.integrity-notice-bar {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  background: var(--color-warning-soft);
  color: var(--color-warning-strong);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-bold);
}

.integrity-notice-bar--warning {
  border: 2px solid var(--color-warning);
}

.integrity-notice-bar--danger {
  border: 2px solid var(--color-danger);
  background: var(--color-danger-soft);
  color: var(--color-danger-strong);
}

.integrity-notice-bar__body {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.integrity-notice-bar__alert {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.integrity-notice-bar__summary {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-regular);
}

.taking-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-3);
}

/* 结果态：页头 / 摘要带 / 题目列表按统一区块间距（16px）纵向排列 */
.result-layout {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.intro-sticky-head,
.result-sticky-head {
  display: flex;
  flex-direction: column;
}
.result-sticky-head {
  gap: var(--space-4);
}

.result-grid {
  display: block;
}

.intro-card,
.side-card,
.taking-header,
.question-card,
.result-question-card,
.result-map-drawer {
  border-radius: var(--radius-lg);
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(193, 198, 214, 0.45);
  box-shadow: 0 10px 26px rgba(25, 28, 34, 0.05);
}

.intro-card,
.side-card,
.taking-header,
.question-card,
.result-question-card {
  padding: var(--space-4);
}

.side-card--mini {
  padding: var(--space-2xl) var(--space-3);
}

.intro-card--hero {
  background: linear-gradient(135deg, var(--color-surface), var(--color-brand-teacher-soft) 50%, var(--color-bg-app));
}

.intro-card__topline {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  align-items: flex-start;
}

.intro-card__eyebrow,
.taking-header__eyebrow,
.result-header__eyebrow {
  font-size: var(--font-size-sm);
  text-transform: uppercase;
  letter-spacing: var(--letter-spacing-caps);
  color: var(--color-brand-teacher);
  font-weight: 700;
}

.intro-card p,
.taking-header p,
.result-header p,
.side-card p {
  margin: var(--space-1) 0 0;
  color: var(--color-slate-600);
  line-height: var(--line-height-heading);
  font-size: var(--font-size-sm);
}

/* 考试未开始提示：与概览指标保持一致的轻量提示条 */
.intro-notice {
  margin-top: var(--space-2xl);
  display: flex;
  align-items: center;
  gap: var(--space-md);
  padding: var(--space-lg) var(--space-2xl);
  border-radius: var(--radius-lg);
  background: var(--color-warning-soft);
  border: 1px solid var(--color-orange-200);
  color: var(--color-orange-800);
  font-size: var(--font-size-sm);
  font-weight: 600;
}

.intro-notice--info {
  background: var(--color-brand-student-soft);
  border-color: var(--el-color-primary-light-8);
  color: var(--color-brand-student);
}

.legacy-notice {
  margin: 0 0 var(--space-3);
}

.intro-metrics {
  margin-top: var(--space-2xl);
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-md);
}

.result-summary-strip {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4);
  padding: var(--space-4);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}
.result-summary-strip__item {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: var(--size-120);
  flex: 1 1 120px;
}
.result-summary-strip__label {
  color: var(--color-slate-500);
  font-size: var(--font-size-sm);
  text-transform: uppercase;
  letter-spacing: var(--letter-spacing-caps);
}
.result-summary-strip__value {
  color: var(--color-slate-950);
  font-size: var(--font-size-lg);
}
.result-summary-strip__item.result-summary-card--status {
  padding: var(--space-md) var(--space-2xl);
  border-radius: var(--radius-md);
  background: linear-gradient(135deg, var(--color-brand-teacher-border), var(--color-brand-teacher-accent));
  color: var(--color-text-inverse);
}
.result-summary-strip__item.result-summary-card--status .result-summary-strip__label,
.result-summary-strip__item.result-summary-card--status .result-summary-strip__value {
  color: inherit;
}
.result-summary-strip__item.result-summary-card--accent {
  padding: var(--space-md) var(--space-2xl);
  border-radius: var(--radius-md);
  background: linear-gradient(135deg, var(--color-brand-student-soft), var(--color-bg-app));
}

.intro-metric--wide {
  grid-column: span 2;
}

.intro-metric {
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  padding: var(--space-lg) var(--space-xl);
  border: 1px solid var(--color-border);
}

.intro-metric span {
  display: block;
  font-size: var(--font-size-sm);
  color: var(--color-slate-500);
  text-transform: uppercase;
  letter-spacing: var(--letter-spacing-caps);
}

.intro-metric strong {
  display: block;
  margin-top: var(--space-xs);
  font-size: var(--font-size-lg);
  color: var(--color-slate-950);
}

.intro-actions,
.question-card__footer,
.question-card__footer-actions,
.result-header {
  display: flex;
  justify-content: space-between;
  gap: var(--space-2xl);
  align-items: center;
}

.question-card__footer {
  position: sticky;
  bottom: 0;
  z-index: 2;
  margin-top: var(--space-3);
  padding: var(--space-3) 0 0;
  border-top: 1px solid var(--color-border);
  background: var(--color-surface);
}

.primary-action,
.secondary-action {
  border: none;
  border-radius: var(--radius-lg);
  padding: var(--space-2) var(--space-3xl);
  font-size: var(--font-size-sm);
  font-weight: 700;
  cursor: pointer;
}

.primary-action {
  background: linear-gradient(135deg, var(--color-brand-teacher), var(--color-brand-teacher-accent));
  color: var(--color-text-inverse);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
}

.primary-action--danger {
  background: linear-gradient(135deg, var(--color-danger-strong), var(--color-danger));
}

.secondary-action {
  background: var(--color-bg-app);
  color: var(--color-slate-600);
}

.side-card--accent {
  background: linear-gradient(135deg, var(--color-brand-student-soft), var(--color-teal-50));
}

.side-card__title {
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-bold);
  color: var(--color-slate-950);
}

.bullet-list {
  margin: var(--space-2) 0 0;
  padding-left: var(--space-4);
  color: var(--color-slate-600);
  line-height: var(--line-height-heading);
  font-size: var(--font-size-base);
}

.taking-layout {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xl);
}

.taking-header {
  display: flex;
  justify-content: space-between;
  gap: var(--space-2xl);
  align-items: center;
  position: sticky;
  top: var(--space-3);
  z-index: var(--z-sticky-header);
  background: var(--color-surface);
}

.taking-header__actions {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
}

.timer-shell {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-2xl);
  border-radius: var(--radius-lg);
  background: var(--color-teal-50);
  border: 1px solid var(--color-teal-100);
}

.timer-shell__body {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xs);
}

.timer-shell__body small {
  font-size: var(--font-size-xs);
  line-height: var(--line-height-heading);
}

.timer-shell .material-symbols-outlined {
  color: var(--color-brand-teacher);
}

.timer-shell strong {
  display: block;
  font-size: var(--font-size-xl);
  color: var(--color-brand-teacher);
  font-variant-numeric: tabular-nums;
}

.timer-shell small {
  color: var(--color-brand-teacher);
  font-weight: 700;
}

.timer-shell--urgent {
  background: var(--color-danger-soft);
  border-color: var(--color-red-200);
}

.timer-shell--urgent .material-symbols-outlined,
.timer-shell--urgent strong,
.timer-shell--urgent small {
  color: var(--color-red-700);
}

.exam-question-prompt {
  margin-bottom: var(--space-3);
  padding: var(--space-3) var(--space-4xl);
  border-radius: var(--radius-lg);
  background: var(--color-bg-app);
}

.exam-question-prompt__label {
  margin-bottom: var(--space-2);
  color: var(--color-slate-600);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.exam-code-callout {
  margin-bottom: var(--space-3);
  padding: var(--space-2xl) var(--space-3);
  border-radius: var(--radius-lg);
  background: var(--color-brand-student-soft);
  color: var(--color-brand-teacher);
}

.exam-code-callout__title {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-bold);
}

.exam-code-callout p {
  margin: var(--space-1) 0 0;
  color: var(--color-slate-600);
  font-size: var(--font-size-sm);
}

.question-column {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

/* 截止后自动交卷失败的常驻提示条 */
.submit-failure-bar {
  display: flex;
  align-items: center;
  gap: var(--space-2xl);
  padding: var(--space-2xl) var(--space-3);
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-red-200);
  background: var(--color-danger-soft);
  color: var(--color-red-700);
}

.submit-failure-bar p {
  flex: 1;
  margin: 0;
  font-size: var(--font-size-base);
  font-weight: 600;
}

.question-card__header {
  display: flex;
  justify-content: space-between;
  gap: var(--space-2xl);
  align-items: flex-start;
}

.question-card__badge,
.result-question-card__badge {
  display: inline-flex;
  align-items: center;
  border-radius: var(--radius-pill);
  padding: var(--space-md) var(--space-2xl);
  background: var(--color-teal-50);
  color: var(--color-brand-teacher);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.question-card h2,
.result-question-card h2 {
  margin: var(--space-2) 0 0;
  color: var(--color-slate-950);
}

.question-card__score,
.result-question-card__score {
  font-size: var(--font-size-sm);
  font-weight: 700;
  color: var(--color-brand-teacher);
}

.question-card__body {
  margin-top: var(--space-2);
}

.option-stack {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.option-card {
  margin: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-xl) var(--space-2xl);
  background: var(--color-surface);
  width: 100%;
}

.option-card__key {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--size-24);
  height: var(--size-24);
  border-radius: var(--radius-lg);
  background: var(--color-bg-subtle);
  color: var(--color-slate-600);
  margin-right: var(--space-2xl);
  font-weight: 700;
}

.text-answer-box {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.text-answer-box :deep(.el-textarea__inner) {
  border-radius: var(--radius-xl);
  padding: var(--space-3) var(--space-4xl);
}

.text-answer-box label {
  font-size: var(--font-size-sm);
  font-weight: 700;
  color: var(--color-slate-600);
}

.progress-track {
  margin-top: var(--space-2xl);
  width: 100%;
  height: var(--size-8);
  border-radius: var(--radius-pill);
  background: var(--color-border);
  overflow: hidden;
}

.progress-track__fill {
  height: 100%;
  border-radius: var(--radius-pill);
  background: linear-gradient(90deg, var(--color-brand-teacher), var(--color-brand-teacher-accent));
}

.question-map-grid {
  margin-top: var(--space-2);
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--space-1);
}

.question-map-item {
  min-height: var(--control-height-lg);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text-muted);
  font-weight: 700;
  font-size: var(--font-size-sm);
  cursor: pointer;
}

.question-map-item.is-done {
  background: var(--color-brand-teacher);
  border-color: var(--color-brand-teacher);
  color: var(--color-text-inverse);
}

.question-map-item.is-current:not(.is-done) {
  background: var(--color-brand-teacher-soft);
  border: 2px solid var(--color-brand-teacher-accent);
  color: var(--color-brand-teacher);
}

.question-map-item.is-done.is-current {
  background: var(--color-brand-teacher);
  border: 2px solid var(--color-brand-teacher-accent);
  color: var(--color-text-inverse);
}

.question-map-item.is-empty {
  background: var(--color-surface);
}

.map-legend {
  margin-top: var(--space-2);
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
}

.dot {
  display: inline-block;
  width: var(--size-10);
  height: var(--size-10);
  border-radius: var(--radius-pill);
  margin-right: var(--space-2);
}

.dot--done {
  background: var(--color-brand-teacher);
}

.dot--current {
  background: var(--color-brand-teacher-accent);
}

.dot--empty {
  background: var(--color-border-strong);
}

.map-stats {
  margin-top: var(--space-3);
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-2);
}

.map-stats div {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-2);
  border-radius: var(--radius-md);
  background: var(--color-bg-app);
}

.map-stats span {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}

.map-stats strong {
  color: var(--color-text-primary);
  font-size: var(--font-size-base);
}

.intro-rules {
  margin-top: var(--space-3);
  padding-top: var(--space-3);
  border-top: 1px solid var(--color-border);
}

.intro-rules__title {
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
}

.result-main {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.result-question-card__header {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  align-items: flex-start;
}

/* 选项明细为子组件根节点，父级 scoped 样式可命中；组件自隐藏时不留空白 */
.exam-option-review {
  margin-top: var(--space-2);
}

.result-answer-block,
.teacher-comment-box {
  border-radius: var(--radius-lg);
  background: var(--color-bg-app);
  padding: var(--space-2) var(--space-2xl);
  margin-top: var(--space-md);
}

.result-answer-block--light {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}

.result-answer-block--full {
  grid-column: 1 / -1;
}

.result-answer-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-md);
  margin-top: var(--space-md);
}

.result-answer-block__label,
.teacher-comment-box__label {
  font-size: var(--font-size-sm);
  text-transform: uppercase;
  letter-spacing: var(--letter-spacing-caps);
  color: var(--color-slate-500);
  font-weight: 700;
}

.result-answer-block__value,
.teacher-comment-box div {
  margin-top: var(--space-xs);
  color: var(--color-slate-950);
  line-height: var(--line-height-heading);
  white-space: pre-wrap;
}

/* 结果页对错三态视觉：正确绿 / 错误红 / 主观题中性灰（色值见技术方案 D11） */
.result-status-badge {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  margin-left: var(--space-2);
  border-radius: var(--radius-pill);
  padding: var(--space-1) var(--space-xl);
  font-size: var(--font-size-sm);
  font-weight: 700;
  vertical-align: middle;
}

.result-status-badge .material-symbols-outlined {
  font-size: var(--font-size-base);
}

.result-status-badge--correct {
  background: var(--color-success-soft);
  border: 1px solid var(--color-success);
  color: var(--color-success-strong);
}

.result-status-badge--wrong {
  background: var(--color-danger-soft);
  border: 1px solid var(--color-danger);
  color: var(--color-danger-strong);
}

.result-status-badge--manual {
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
}

.result-question-card--correct {
  border-left: 3px solid var(--color-success-strong);
}

.result-question-card--wrong {
  border-left: 3px solid var(--color-danger-strong);
}

.result-question-card--manual {
  border-left: 3px solid var(--color-text-muted);
}

.result-answer-block__icon {
  font-size: var(--font-size-xl);
  vertical-align: -3px;
  margin-right: var(--space-2xs);
}

.result-answer-block--correct {
  background: var(--color-green-50);
}

.result-answer-block--correct .result-answer-block__label,
.result-answer-block--correct .result-answer-block__value {
  color: var(--color-success-strong);
}

.result-answer-block--wrong {
  background: var(--color-danger-soft);
}

.result-answer-block--wrong .result-answer-block__label,
.result-answer-block--wrong .result-answer-block__value {
  color: var(--color-danger-strong);
}

.result-question-card__score--correct {
  color: var(--color-success-strong);
}

.result-question-card__score--wrong {
  color: var(--color-danger-strong);
}

.result-question-card__score--manual {
  color: var(--color-text-muted);
}

.question-map-item.is-correct {
  background: var(--color-success-strong);
  border-color: var(--color-success-strong);
  color: var(--color-text-inverse);
}

.question-map-item.is-wrong {
  background: var(--color-danger-strong);
  border-color: var(--color-danger-strong);
  color: var(--color-text-inverse);
}

.question-map-item.is-manual {
  background: var(--color-bg-subtle);
  border-color: var(--color-border);
  color: var(--color-text-muted);
}

.dot--correct {
  background: var(--color-success-strong);
}

.dot--wrong {
  background: var(--color-danger-strong);
}

.dot--manual {
  background: var(--color-text-muted);
}
.result-map-fab {
  position: fixed;
  right: var(--space-6);
  bottom: calc(var(--space-7) + var(--space-4) + env(safe-area-inset-bottom, 0px));
  z-index: var(--z-mobile-nav);
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  height: var(--control-height-lg);
  padding: 0 var(--space-5);
  border: 1px solid var(--color-action-primary);
  border-radius: var(--radius-pill);
  background: var(--color-action-primary);
  color: var(--color-text-inverse);
  box-shadow: var(--shadow-lg), 0 0 0 4px var(--color-brand-student-soft);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-bold);
  cursor: pointer;
  transition:
    background var(--duration-fast) var(--ease-standard),
    transform var(--duration-fast) var(--ease-standard);
}
.result-map-fab:hover {
  background: var(--color-action-hover);
  transform: translateY(-1px);
}
.result-map-fab:active {
  transform: translateY(0);
}
.result-map-drawer {
  position: fixed;
  right: var(--space-6);
  bottom: calc(
    var(--space-7) + var(--space-4) + var(--control-height-lg) + var(--space-2) +
      env(safe-area-inset-bottom, 0px)
  );
  z-index: var(--z-mobile-nav);
  width: var(--size-320);
  max-height: 60vh;
  overflow-y: auto;
  padding: var(--space-4);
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

.result-map-drawer__header {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-3);
  padding-bottom: var(--space-2);
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
}
.result-map-drawer__close {
  height: var(--control-height-md);
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  cursor: pointer;
}
.result-map-drawer__close:hover {
  background: var(--color-surface-muted);
  color: var(--color-text-primary);
}

.taking-map-fab {
  position: fixed;
  right: var(--space-6);
  bottom: calc(var(--space-7) + var(--space-4) + var(--control-height-lg) + var(--space-2) + env(safe-area-inset-bottom, 0px));
  z-index: var(--z-mobile-nav);
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  height: var(--control-height-lg);
  padding: 0 var(--space-5);
  border: 1px solid var(--color-action-primary);
  border-radius: var(--radius-pill);
  background: var(--color-action-primary);
  color: var(--color-text-inverse);
  box-shadow: var(--shadow-lg), 0 0 0 4px var(--color-brand-student-soft);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-bold);
  cursor: pointer;
  transition:
    background var(--duration-fast) var(--ease-standard),
    transform var(--duration-fast) var(--ease-standard);
}
.taking-map-fab:hover {
  background: var(--color-action-hover);
  transform: translateY(-1px);
}
.taking-map-fab:active {
  transform: translateY(0);
}
.taking-map-drawer {
  position: fixed;
  right: var(--space-6);
  bottom: calc(var(--space-7) + var(--space-4) + var(--control-height-lg) + var(--space-2) + var(--control-height-lg) + var(--space-2) + env(safe-area-inset-bottom, 0px));
  z-index: var(--z-mobile-nav);
  width: var(--size-320);
  max-height: 60vh;
  overflow-y: auto;
  padding: var(--space-4);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-md);
}
.taking-map-drawer__header {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
  padding-bottom: var(--space-2);
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
}
.taking-map-drawer__header .progress-track {
  margin-top: 0;
  height: var(--space-1);
  border-radius: var(--radius-pill);
}
.taking-map-drawer__tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}
.taking-map-drawer__close {
  height: var(--control-height-md);
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  cursor: pointer;
}
.taking-map-drawer__close:hover {
  background: var(--color-surface-muted);
  color: var(--color-text-primary);
}

@media (max-width: 1024px) {
  .intro-metrics,
  .result-answer-grid {
    grid-template-columns: 1fr;
  }

  .intro-metric--wide {
    grid-column: span 1;
  }
}

@media (max-width: 768px) {
  .intro-card__topline,
  .page-hero,
  .taking-header,
  .question-card__header,
  .question-card__footer,
  .question-card__footer-actions,
  .result-header,
  .result-question-card__header,
  .intro-actions {
    flex-direction: column;
    align-items: stretch;
  }

  .question-map-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media print {
  .taking-layout,
  .intro-card {
    display: none;
  }

  .exam-watermark {
    display: grid;
  }
}
</style>
