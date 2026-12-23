<template>
  <div class="student-survey-detail-page workbench-page survey-compact-sticky" v-loading="loading">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header student-survey-detail-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>{{ pageTitle }}</h1>
            <p
              v-for="paragraph in descriptionParagraphs"
              :key="paragraph.label"
              class="student-survey-detail__description"
            ><span class="student-survey-detail__description-label">{{ paragraph.label }}：</span>{{ paragraph.text }}</p>
          </div>
          <div class="workbench-header__actions">
            <AppStatusTag v-bind="studentSurveyStatusPresentation(detail?.status ?? '', detail?.submitted)" />
          </div>
        </div>
        <div class="workbench-meta">
          <span class="workbench-meta__item">有效期：{{ formatDateTime(detail?.startAt, { fallback: '不限' }) }} 至 {{ formatDateTime(detail?.endAt, { fallback: '不限' }) }}</span>
        </div>
      </section>
      <AppToolbarCard>
        <div class="student-survey-detail-toolbar">
          <div class="student-survey-detail-progress">
            <span>必答 {{ questionCount }} 题，已答 {{ answeredCount }} 题</span>
            <el-progress :percentage="progressPercent" :show-text="false" />
          </div>
          <el-button v-if="!readOnly" type="primary" :loading="submitting" @click="submit">提交问卷</el-button>
        </div>
        <AppReadonlyAnchor class="student-survey-detail-anchors">
          <el-button
            v-for="section in sectionAnchors"
            :key="section.index"
            link
            type="primary"
            @click="goToSection(section.index)"
          >{{ section.title }}</el-button>
        </AppReadonlyAnchor>
      </AppToolbarCard>
    </div>

    <div v-if="loadError" class="student-survey-detail__error">
      <AppErrorState :description="loadError" @retry="loadDetail" />
    </div>

    <template v-else-if="detail">
      <section
        v-for="(section, sectionIndex) in detail.sections"
        :id="`survey-section-${sectionIndex}`"
        :key="section.id ?? sectionIndex"
        class="student-survey-detail__section"
      >
        <AppSectionCard>
          <template #header><h2>{{ section.title }}</h2></template>
          <MatrixSection
            v-if="isMatrixSection(section.renderMode)"
            :section="section"
            :answers="answers"
            :readonly="readOnly"
            :numbers="numbersForSection(sectionIndex)"
            @update:answer="onAnswer"
          />
          <div v-else class="student-survey-detail__list">
            <div
              v-for="(question, questionIndex) in section.questions"
              :id="`survey-question-${question.id}`"
              :key="question.id ?? question.stem"
              class="student-survey-detail__question"
            >
              <p class="student-survey-detail__stem">
                <span
                  v-if="sectionNumbers[sectionIndex]?.[questionIndex]"
                  class="student-survey-detail__index"
                >{{ sectionNumbers[sectionIndex]?.[questionIndex] }}.</span>
                <span>{{ question.stem }}</span>
                <span v-if="question.required" class="student-survey-detail__required">必填</span>
                <span v-if="question.sourceDeleted" class="student-survey-detail__source">来源已删除</span>
              </p>
              <component
                :is="resolveRenderer(question.type)"
                :question="question"
                :model-value="answers[question.id ?? -1]"
                :readonly="readOnly"
                @update:model-value="(value: string | string[] | undefined) => onAnswer(question.id, value)"
              />
            </div>
          </div>
        </AppSectionCard>
      </section>

      <AppEmptyState v-if="!detail.sections.length" :description="emptyDescription('noData', '问卷题目')" />

      <AppToolbarCard v-if="detail.sections.length">
        <div class="student-survey-detail-toolbar">
          <span>必答 {{ questionCount }} 题，已答 {{ answeredCount }} 题</span>
          <el-button v-if="!readOnly" type="primary" :loading="submitting" @click="submit">提交问卷</el-button>
        </div>
      </AppToolbarCard>
    </template>

    <template v-if="!readOnly && questionMetas.length">
      <el-button
        class="app-custom-button survey-map-fab"
        :aria-expanded="mapOpen ? 'true' : 'false'"
        @click="toggleMap"
      >
        <span class="material-symbols-outlined">grid_view</span>题目导航
      </el-button>
      <section v-if="mapOpen" class="survey-map-drawer" aria-label="题目导航">
        <header class="survey-map-drawer__header">
          <h3 class="question-map-title">题目导航</h3>
          <span>{{ progressPercent }}%</span>
          <el-button class="app-custom-button survey-map-drawer__close" @click="mapOpen = false">取消</el-button>
          <div class="survey-map-progress"><div class="survey-map-progress__fill" :style="{ width: `${progressPercent}%` }"></div></div>
        </header>
        <div class="survey-map-groups">
          <div v-for="group in surveyMapGroups" :key="group.key" class="survey-map-group">
            <h4 class="survey-map-group__title">{{ group.title }}</h4>
            <div class="survey-map-grid">
              <el-button
                v-for="item in group.metas"
                :key="item.meta.globalIndex"
                class="app-custom-button survey-map-item"
                :class="[surveyMapTone(item.meta), { 'is-current': item.meta.globalIndex === currentQuestionIndex }]"
                :aria-label="`第 ${item.meta.globalIndex} 题`"
                @click="goToQuestion(item.meta)"
              >
                <span class="survey-map-item__index">{{ item.meta.globalIndex }}</span>
                <span class="survey-map-item__type">{{ item.typeLabel }}</span>
              </el-button>
            </div>
          </div>
        </div>
        <div class="survey-map-legend">
          <span><i class="survey-map-dot survey-map-dot--done"></i>已答</span>
          <span><i class="survey-map-dot survey-map-dot--current"></i>当前题</span>
          <span><i class="survey-map-dot survey-map-dot--empty"></i>未答</span>
          <span><i class="survey-map-dot survey-map-dot--optional"></i>选填</span>
        </div>
        <div class="survey-map-stats">
          <div><span>必答总数</span><strong>{{ questionCount }}</strong></div>
          <div><span>已答</span><strong>{{ answeredCount }}</strong></div>
          <div><span>未答</span><strong>{{ unansweredCount }}</strong></div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import AppErrorState from '@/components/ui/AppErrorState.vue';
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage } from 'element-plus';
import { clearBreadcrumbLabel, resolveBreadcrumbTrail, setBreadcrumbLabel } from '@/router/breadcrumb';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppReadonlyAnchor from '@/components/ui/AppReadonlyAnchor.vue';
import AppSectionCard from '@/components/ui/AppSectionCard.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';
import MatrixSection from '@/components/survey/MatrixSection.vue';
import { resolveRenderer } from '@/components/survey/renderers';
import { getStudentSurveyDetail, submitStudentSurvey } from '@/api/surveys';
import { formatDateTime } from '@/utils/format';
import { ApiError } from '@/utils/request';
import { SURVEY_QUESTION_TYPE } from '@/types/enums';
import {
  buildSubmitAnswerInputs,
  hasSurveyAnswer,
  isMatrixSection,
  isSurveyReadOnly,
  normalizeReviewAnswers,
  questionMeta,
  studentSurveyStatusPresentation,
  surveyDescriptionParagraphs,
  surveyQuestionTypeLabel,
  unansweredRequiredQuestions,
} from '@/utils/surveyForm';
import type { SurveyAnswerMap, SurveyAnswerValue, SurveyDetailView } from '@/types/survey';
import type { SurveyQuestionMeta } from '@/utils/surveyForm';

const route = useRoute();
const pageTitle = computed(() => resolveBreadcrumbTrail(route, undefined, '').at(-1)?.label ?? '问卷详情');
const detail = ref<SurveyDetailView | null>(null);
const answers = ref<SurveyAnswerMap>({});
const loading = ref(false);
const submitting = ref(false);
const loadError = ref('');

const descriptionParagraphs = computed(() => surveyDescriptionParagraphs(detail.value?.description));
const readOnly = computed(() => isSurveyReadOnly(detail.value));
const surveyId = computed(() => route.params.id as string);
const questions = computed(() => (detail.value?.sections ?? []).flatMap(section => section.questions));
const questionMetas = computed(() => questionMeta(detail.value?.sections ?? []));
const sectionNumbers = computed(() => {
  const groups: number[][] = [];
  for (const meta of questionMetas.value) {
    (groups[meta.sectionIndex] ??= []).push(meta.globalIndex);
  }
  return groups;
});
const numbersForSection = (sectionIndex: number): number[] => sectionNumbers.value[sectionIndex] ?? [];
const requiredMetas = computed(() => questionMetas.value.filter(meta => meta.required));
const questionCount = computed(() => requiredMetas.value.length);
const answeredCount = computed(() => requiredMetas.value.filter(meta => {
  const question = questions.value[meta.globalIndex - 1];
  return question ? hasSurveyAnswer(question, answers.value[meta.id ?? -1]) : false;
}).length);
const unansweredCount = computed(() => Math.max(questionCount.value - answeredCount.value, 0));
const progressPercent = computed(() =>
  questionCount.value ? Math.round((answeredCount.value / questionCount.value) * 100) : 0,
);
const mapOpen = ref(false);
const currentQuestionIndex = ref(1);
watch(readOnly, value => {
  if (value) {
    mapOpen.value = false;
    currentQuestionIndex.value = 1;
  }
});
const sectionAnchors = computed(() =>
  (detail.value?.sections ?? []).map((section, index) => ({
    index,
    title: section.title || `第 ${index + 1} 节`,
  })),
);
const surveyMapGroups = computed(() =>
  (detail.value?.sections ?? []).map((section, sectionIndex) => ({
    key: section.id ?? sectionIndex,
    title: sectionAnchors.value[sectionIndex]?.title ?? `第 ${sectionIndex + 1} 节`,
    metas: questionMetas.value
      .filter(meta => meta.sectionIndex === sectionIndex)
      .map(meta => ({
        meta,
        typeLabel: surveyQuestionTypeLabel(section, section.questions[meta.questionIndex]),
      })),
  })).filter(group => group.metas.length > 0),
);

const loadDetail = async () => {
  loading.value = true;
  loadError.value = '';
  clearBreadcrumbLabel(route);
  try {
    const loaded = await getStudentSurveyDetail(surveyId.value);
    answers.value = normalizeReviewAnswers(loaded.sections ?? [], loaded.answers ?? []);
    detail.value = loaded;
    setBreadcrumbLabel(route, loaded.title ?? '问卷详情');
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '问卷加载失败';
  } finally {
    loading.value = false;
  }
};

const surveyMapTone = (meta: SurveyQuestionMeta): string => {
  const question = questions.value[meta.globalIndex - 1];
  if (question && hasSurveyAnswer(question, answers.value[meta.id ?? -1])) return 'is-done';
  if (!meta.required) return 'is-optional';
  return 'is-empty';
};

const toggleMap = () => {
  mapOpen.value = !mapOpen.value;
};

const goToQuestion = (meta: SurveyQuestionMeta) => {
  currentQuestionIndex.value = meta.globalIndex;
  mapOpen.value = false;
  focusQuestion(meta.id);
};

const closeMapOnEscape = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && mapOpen.value) mapOpen.value = false;
};

onUnmounted(() => {
  clearBreadcrumbLabel(route);
  window.removeEventListener('keydown', closeMapOnEscape);
});

const onAnswer = (questionId: number | undefined, value: SurveyAnswerValue) => {
  if (questionId === undefined || readOnly.value) return;
  answers.value = { ...answers.value, [questionId]: value };
};

const goToSection = (index: number) => {
  if (typeof document === 'undefined') return;
  document.getElementById(`survey-section-${index}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
};

const focusQuestion = (questionId: number | null) => {
  if (questionId === null || typeof document === 'undefined') return;
  document.getElementById(`survey-question-${questionId}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
};

const submit = async () => {
  if (!detail.value || readOnly.value) return;
  const unanswered = unansweredRequiredQuestions(detail.value.sections, answers.value);
  if (unanswered.length) {
    const labels = unanswered.slice(0, 8).map(meta => meta.globalIndex).join('、');
    const suffix = unanswered.length > 8 ? ' 等' : '';
    ElMessage.error(`还有 ${unanswered.length} 题未作答：第 ${labels} 题${suffix}`);
    focusQuestion(unanswered[0].id);
    return;
  }
  const overLimit = questions.value.find(question =>
    question.type === SURVEY_QUESTION_TYPE.MULTI &&
    Array.isArray(answers.value[question.id ?? -1]) &&
    (answers.value[question.id ?? -1] as string[]).length > (question.maxSelect ?? 0),
  );
  if (overLimit) {
    ElMessage.error('多选题选择数量超过上限');
    focusQuestion(overLimit.id ?? null);
    return;
  }

  submitting.value = true;
  try {
    await submitStudentSurvey(surveyId.value, {
      answers: buildSubmitAnswerInputs(detail.value.sections, answers.value),
    });
    ElMessage.success('问卷已提交');
    detail.value = { ...detail.value, submitted: true };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.code === 40000 && error.message.includes('该问卷已提交')) {
        detail.value = { ...detail.value, submitted: true };
        await loadDetail();
      } else {
        ElMessage.error(error.message || '提交失败');
      }
    } else {
      ElMessage.error(error instanceof Error ? error.message : '提交失败');
    }
  } finally {
    submitting.value = false;
  }
};

onMounted(() => {
  window.addEventListener('keydown', closeMapOnEscape);
  void loadDetail();
});
</script>

<style scoped>
.student-survey-detail__error {
  padding: var(--space-5);
}

.student-survey-detail__description {
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-caption);
  white-space: pre-line;
}

.student-survey-detail__description-label {
  font-weight: var(--font-weight-medium);
}

.student-survey-detail-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
}

.student-survey-detail-progress {
  display: flex;
  flex: 1 1 calc(var(--space-4) * 15);
  flex-direction: column;
  gap: var(--space-2);
}

.student-survey-detail-anchors {
  display: flex;
  flex-wrap: wrap;
}

.student-survey-detail__section {
  scroll-margin-top: var(--sticky-page-offset);
}

.student-survey-detail__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.student-survey-detail__question {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  scroll-margin-top: var(--sticky-page-offset);
}

.student-survey-detail__stem {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.student-survey-detail__required,
.student-survey-detail__source {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}

.student-survey-detail-page > .app-toolbar-card:last-of-type {
  padding-bottom: var(--space-6);
}

.survey-map-fab {
  position: fixed;
  right: var(--space-4);
  bottom: var(--space-4);
  z-index: var(--z-mobile-nav);
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  padding: var(--space-2) var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-text-primary);
  font-size: var(--font-size-sm);
  cursor: pointer;
}

.survey-map-drawer {
  position: fixed;
  right: var(--space-4);
  bottom: var(--space-7);
  z-index: var(--z-mobile-nav);
  display: flex;
  width: min(var(--size-320), calc(100vw - var(--space-4) * 2));
  max-height: 60vh;
  flex-direction: column;
  gap: var(--space-3);
  overflow-y: auto;
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
}

.survey-map-drawer__header {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
  padding-bottom: var(--space-2);
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
}

.question-map-title {
  display: flex;
  flex: 1;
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

.survey-map-drawer__header span {
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
}

.survey-map-drawer__close {
  height: var(--control-height-md);
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  cursor: pointer;
}

.survey-map-drawer__close:hover {
  background: var(--color-surface-muted);
  color: var(--color-text-primary);
}

.survey-map-progress {
  flex: 0 0 100%;
  width: 100%;
  height: var(--space-1);
  overflow: hidden;
  border-radius: var(--radius-pill);
  background: var(--color-surface-muted);
}

.survey-map-progress__fill {
  height: 100%;
  background: var(--color-brand-teacher);
}

.survey-map-groups {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.survey-map-group {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.survey-map-group__title {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
}

.survey-map-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--space-1);
}

.survey-map-item {
  display: flex;
  min-height: var(--control-height-lg);
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-1);
  padding: var(--space-1);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  color: var(--color-text-muted);
  cursor: pointer;
}

.survey-map-item__index {
  font-size: var(--font-size-sm);
}

.survey-map-item__type {
  font-size: var(--font-size-xs);
}

.survey-map-item.is-done {
  border-color: var(--color-brand-teacher);
  background: var(--color-brand-teacher);
  color: var(--color-text-inverse);
}

.survey-map-item.is-current:not(.is-done) {
  border: 2px solid var(--color-brand-teacher-accent);
  background: var(--color-brand-teacher-soft);
  color: var(--color-brand-teacher);
}

.survey-map-item.is-done.is-current {
  border: 2px solid var(--color-brand-teacher-accent);
  background: var(--color-brand-teacher);
  color: var(--color-text-inverse);
}

.survey-map-item.is-empty {
  background: var(--color-surface);
  color: var(--color-text-muted);
}

.survey-map-item.is-optional {
  background: var(--color-surface-muted);
  color: var(--color-text-secondary);
}

.survey-map-legend,
.survey-map-stats {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
}

.survey-map-legend span {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
}

.survey-map-dot {
  width: var(--space-2);
  height: var(--space-2);
  border-radius: var(--radius-pill);
}

.survey-map-dot--done { background: var(--color-brand-teacher); }
.survey-map-dot--current { background: var(--color-brand-teacher-accent); }
.survey-map-dot--empty { background: var(--color-surface-muted); }
.survey-map-dot--optional { background: var(--color-border); }

.survey-map-stats {
  justify-content: space-between;
}

.survey-map-stats div {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.survey-map-stats strong {
  color: var(--color-text-primary);
  font-size: var(--font-size-md);
}

@media (max-width: 768px) {
  .survey-map-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .survey-map-fab {
    bottom: calc(var(--space-6) * 6);
  }

  .survey-map-drawer {
    bottom: calc(var(--space-6) * 6 + var(--space-3) + var(--control-height-md));
  }
}
</style>
