<template>
  <GradingWorkspace>
    <template #headerMeta>
      <div class="workbench-meta">
        <span class="workbench-meta__item"><strong>{{ p.responses.value.length }}</strong> 总答卷数</span>
        <span class="workbench-meta__item"><strong>{{ activeOrderLabel }}</strong> 当前份数</span>
        <span class="workbench-meta__item workbench-meta__item--accent">{{ activeStudentLabel }}</span>
      </div>
    </template>

    <template #headerActions>
      <el-button link type="primary" @click="router.push(`/teacher/surveys/${p.surveyId.value}/results`)">查看统计</el-button>
      <el-button link type="primary" :disabled="!p.previousItem.value" @click="p.goPrevious()">上一份</el-button>
      <el-button link type="primary" :disabled="!p.nextItem.value" @click="p.goNext()">下一份</el-button>
      <el-button link type="primary" :disabled="p.loading.value" @click="p.fetchAll()">刷新</el-button>
    </template>

    <template #queue>
      <SubmissionQueue
        summary-kind="answered"
        :items="p.pagedItems.value"
        :selected-id="p.selectedId.value"
        :keyword="p.keyword.value"
        status-filter=""
        @update:keyword="value => { p.keyword.value = value }"
        @select="id => p.selectResponse(Number(id))"
      />
      <AppListPagination
        compact
        :page="p.page.value"
        :page-size="p.pageSize.value"
        :total="p.filteredItems.value.length"
        @update:page="p.setPage"
        @size-change="p.setPageSize"
      />
    </template>

    <template #detail>
      <main class="survey-response-panel" v-loading="p.loading.value">
        <div v-if="p.loadError.value" class="survey-response-panel__error">
          <AppErrorState :description="p.loadError.value" @retry="p.fetchAll()" />
        </div>
        <template v-else-if="p.detail.value && p.selectedResponse.value">
          <section class="survey-response-context sticky-page-header">
            <div class="survey-response-context__lead">
              <div class="survey-response-context__avatar">{{ avatarText }}</div>
              <div>
                <h2>{{ p.selectedResponse.value.studentNo }}</h2>
                <p>{{ formatDateTime(p.selectedResponse.value.submittedAt) }} · 已提交</p>
              </div>
            </div>
            <div class="survey-response-context__nav">{{ activeOrderLabel }}</div>
          </section>

          <AppSectionCard
            v-for="(section, index) in p.sections.value"
            :key="section.id ?? index"
            class="survey-response-panel__section"
          >
            <template #header><h2>{{ section.title }}</h2></template>
            <p v-if="section.description" class="survey-response-panel__description">{{ section.description }}</p>
            <MatrixSection
              v-if="p.isMatrix(section)"
              :section="section"
              :answers="p.answerMap.value"
              :numbers="p.numbersBySection.value[index] ?? []"
              readonly
            />
            <div v-else class="survey-response-questions">
              <div
                v-for="(question, questionIndex) in section.questions"
                :key="question.id ?? questionIndex"
                class="survey-response-question"
              >
                <p class="survey-response-question__stem">
                  <span
                    v-if="p.numbersBySection.value[index]?.[questionIndex]"
                    class="survey-response-question__index"
                  >{{ p.numbersBySection.value[index]?.[questionIndex] }}.</span>
                  {{ question.stem }}
                </p>
                <component
                  :is="resolveRenderer(question.type)"
                  :question="question"
                  :model-value="p.answerValue(question, p.answerMap.value)"
                  readonly
                />
              </div>
            </div>
          </AppSectionCard>
          <AppEmptyState
            v-if="!p.sections.value.length"
            :description="emptyDescription('noData', '问卷可查看题目')"
          />
        </template>
        <AppEmptyState v-else :description="emptyDescription('noSelection')" />
      </main>
    </template>

    <template #summary>
      <aside class="summary-side">
        <section class="grading-summary response-summary">
          <h2>答卷概览</h2>
          <div class="response-summary__row">
            <span>学号</span>
            <strong>{{ p.selectedResponse.value?.studentNo ?? '—' }}</strong>
          </div>
          <div class="response-summary__row">
            <span>提交时间</span>
            <strong>{{ submitTimeLabel }}</strong>
          </div>
          <div class="response-summary__row">
            <span>队列序号</span>
            <strong>{{ activeOrderLabel }}</strong>
          </div>
          <div class="response-summary__row">
            <span>已答题数</span>
            <strong>{{ answeredLabel }}</strong>
          </div>
          <p class="response-summary__readonly">仅查看，不可修改</p>
        </section>
      </aside>
    </template>
  </GradingWorkspace>
</template>

<script setup lang="ts">
import AppErrorState from '@/components/ui/AppErrorState.vue';
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { computed, inject } from 'vue';
import { useRouter } from 'vue-router';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import AppSectionCard from '@/components/ui/AppSectionCard.vue';
import GradingWorkspace from '@/views/teacher/components/workbench/GradingWorkspace.vue';
import SubmissionQueue from '@/views/teacher/components/workbench/SubmissionQueue.vue';
import MatrixSection from '@/components/survey/MatrixSection.vue';
import { resolveRenderer } from '@/components/survey/renderers';
import {
  SurveyResponseWorkspaceKey,
  type SurveyResponseWorkspaceState,
} from '@/composables/useSurveyResponseWorkspace';
import { formatDateTime } from '@/utils/format';

const router = useRouter();
const p = inject(SurveyResponseWorkspaceKey) as SurveyResponseWorkspaceState;

const activeIndex = computed(() => p.selectedIndex.value + 1);
const activeOrderLabel = computed(() =>
  activeIndex.value > 0 ? `${activeIndex.value} / ${p.responses.value.length}` : '—',
);
const activeStudentLabel = computed(() => p.selectedResponse.value?.studentNo ?? '未选择答卷');
const avatarText = computed(() => p.selectedResponse.value?.studentNo.slice(-2) ?? '—');
const submitTimeLabel = computed(() =>
  p.selectedResponse.value ? formatDateTime(p.selectedResponse.value.submittedAt) : '—',
);
const answeredLabel = computed(() => {
  const item = p.filteredItems.value.find(row => row.id === p.selectedId.value);
  return item ? `${item.answeredCount} / ${item.totalCount}` : '—';
});
</script>

<style scoped>
.survey-response-panel {
  min-width: 0;
}

.survey-response-panel__error {
  padding: var(--space-4);
}

.survey-response-panel__section {
  margin-bottom: var(--space-3);
}

.survey-response-panel__description {
  margin: 0 0 var(--space-3);
  color: var(--wb-muted);
  font-size: var(--font-size-sm);
}

.survey-response-context {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-3);
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
}

.survey-response-context__lead {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
}

.survey-response-context__lead h2 {
  margin: 0;
}

.survey-response-context__lead p {
  margin: var(--space-1) 0 0;
  color: var(--wb-muted);
  font-size: var(--font-size-sm);
}

.survey-response-context__avatar {
  display: grid;
  place-items: center;
  width: var(--control-height-lg);
  height: var(--control-height-lg);
  border-radius: var(--radius-pill);
  background: var(--wb-primary-soft);
  color: var(--wb-primary);
  font-weight: var(--font-weight-bold);
}

.survey-response-context__nav {
  color: var(--wb-muted);
  font-size: var(--font-size-sm);
}

.survey-response-questions {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.survey-response-question__stem {
  margin: 0 0 var(--space-2);
  font-weight: var(--font-weight-semibold);
}

.survey-response-question__index {
  color: var(--wb-primary);
}

.response-summary__row {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  color: var(--wb-muted);
  font-size: var(--font-size-sm);
}

.response-summary__row strong {
  color: var(--wb-text);
}

.response-summary__readonly {
  margin: var(--space-3) 0 0;
  color: var(--wb-muted);
  font-size: var(--font-size-xs);
}
</style>
