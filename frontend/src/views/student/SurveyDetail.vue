<template>
  <div class="student-survey-detail-page workbench-page survey-compact-sticky" v-loading="loading">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header student-survey-detail-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1 class="text-page-title">{{ detail?.title ?? '问卷详情' }}</h1>
            <p v-if="detail?.description">{{ detail.description }}</p>
          </div>
          <div class="workbench-header__actions">
            <AppStatusTag :tone="surveyStatusTone(detail?.status ?? '')" :label="surveyStatusLabel(detail?.status ?? '')" />
          </div>
        </div>
        <div class="workbench-meta">
          <span class="workbench-meta__item">学号：<strong>{{ studentNo }}</strong>（登录绑定，只读）</span>
          <span class="workbench-meta__item">有效期：{{ formatDateTime(detail?.startAt, { fallback: '不限' }) }} 至 {{ formatDateTime(detail?.endAt, { fallback: '不限' }) }}</span>
        </div>
      </section>
      <AppToolbarCard>
        <div class="student-survey-detail-toolbar">
          <div class="student-survey-detail-progress">
            <span>共 {{ questionCount }} 题，已答 {{ answeredCount }} 题</span>
            <el-progress :percentage="progressPercent" :show-text="false" />
          </div>
          <el-button v-if="!readOnly" type="primary" :loading="submitting" @click="submit">提交问卷</el-button>
        </div>
        <div class="student-survey-detail-anchors app-action-cell app-action-cell--tight">
          <el-button
            v-for="section in sectionAnchors"
            :key="section.index"
            link
            type="primary"
            @click="goToSection(section.index)"
          >{{ section.title }}</el-button>
        </div>
      </AppToolbarCard>
    </div>

    <div v-if="loadError" class="student-survey-detail__error">
      <AppEmptyState tone="error" title="问卷加载失败" :description="loadError">
        <template #actions><el-button type="primary" @click="loadDetail">重新加载</el-button></template>
      </AppEmptyState>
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
            @update:answer="onAnswer"
          />
          <div v-else class="student-survey-detail__list">
            <div
              v-for="question in section.questions"
              :id="`survey-question-${question.id}`"
              :key="question.id ?? question.stem"
              class="student-survey-detail__question"
            >
              <p class="student-survey-detail__stem">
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

      <AppEmptyState v-if="!detail.sections.length" description="该问卷暂无题目" />

      <AppToolbarCard v-if="detail.sections.length">
        <div class="student-survey-detail-toolbar">
          <span>共 {{ questionCount }} 题，已答 {{ answeredCount }} 题</span>
          <el-button v-if="!readOnly" type="primary" :loading="submitting" @click="submit">提交问卷</el-button>
        </div>
      </AppToolbarCard>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage } from 'element-plus';
import { clearBreadcrumbLabel, setBreadcrumbLabel } from '@/router/breadcrumb';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppSectionCard from '@/components/ui/AppSectionCard.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';
import MatrixSection from '@/components/survey/MatrixSection.vue';
import { resolveRenderer } from '@/components/survey/renderers';
import { getStudentSurveyDetail, submitStudentSurvey } from '@/api/surveys';
import { useAuthStore } from '@/stores/auth';
import { formatDateTime } from '@/utils/format';
import { ApiError } from '@/utils/request';
import { SURVEY_QUESTION_TYPE } from '@/types/enums';
import {
  buildSubmitAnswerInputs,
  firstUnansweredQuestion,
  isMatrixSection,
  isSurveyReadOnly,
  surveyStatusLabel,
  surveyStatusTone,
} from '@/utils/surveyForm';
import type { SurveyAnswerMap, SurveyAnswerValue, SurveyDetailView } from '@/types/survey';

const route = useRoute();
const authStore = useAuthStore();
const detail = ref<SurveyDetailView | null>(null);
const answers = ref<SurveyAnswerMap>({});
const loading = ref(false);
const submitting = ref(false);
const loadError = ref('');

const studentNo = computed(() => detail.value?.studentNo || authStore.user?.username || '');
const readOnly = computed(() => isSurveyReadOnly(detail.value));
const surveyId = computed(() => route.params.id as string);
const questions = computed(() => (detail.value?.sections ?? []).flatMap(section => section.questions));
const questionCount = computed(() => questions.value.length);
const answeredCount = computed(() =>
  questions.value.filter(question => {
    const value = answers.value[question.id ?? -1];
    return Array.isArray(value) ? value.length > 0 : typeof value === 'string' && value.trim().length > 0;
  }).length,
);
const progressPercent = computed(() =>
  questionCount.value ? Math.round((answeredCount.value / questionCount.value) * 100) : 0,
);
const sectionAnchors = computed(() =>
  (detail.value?.sections ?? []).map((section, index) => ({
    index,
    title: section.title || `第 ${index + 1} 节`,
  })),
);

const loadDetail = async () => {
  loading.value = true;
  loadError.value = '';
  clearBreadcrumbLabel(route);
  try {
    detail.value = await getStudentSurveyDetail(surveyId.value);
    setBreadcrumbLabel(route, detail.value.title);
    answers.value = Object.fromEntries(
      (detail.value.answers ?? [])
        .filter(answer => answer.questionId != null)
        .map(answer => [answer.questionId!, answer.optionKeys?.length ? answer.optionKeys : (answer.textValue ?? '')]),
    );
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '问卷加载失败';
  } finally {
    loading.value = false;
  }
};

onUnmounted(() => {
  clearBreadcrumbLabel(route);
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
  const unanswered = firstUnansweredQuestion(detail.value.sections, answers.value);
  if (unanswered !== null) {
    ElMessage.error('请先完成首个未答题目');
    focusQuestion(unanswered);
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

onMounted(loadDetail);
</script>

<style scoped>
.student-survey-detail__error {
  padding: var(--space-5);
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
</style>
