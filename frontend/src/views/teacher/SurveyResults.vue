<template>
  <div class="survey-results-page workbench-page survey-compact-sticky" v-loading="loading">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header survey-results-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>问卷结果</h1>
            <p>{{ result?.title ?? '问卷统计与答卷明细' }}</p>
          </div>
        </div>
      </section>
      <AppToolbarCard>
        <el-tabs v-model="activeTab" class="survey-results-tabs">
          <el-tab-pane label="统计概览" name="stats" />
          <el-tab-pane label="答卷明细" name="responses" />
        </el-tabs>
      </AppToolbarCard>
    </div>

    <div v-if="loadError" class="survey-results-page__error">
      <AppEmptyState tone="error" title="问卷结果加载失败" :description="loadError">
        <template #actions><el-button type="primary" @click="fetchData">重新加载</el-button></template>
      </AppEmptyState>
    </div>

    <template v-else-if="result">
      <div v-if="activeTab === 'stats'">
        <SurveyResultsPanel :results="result" />
      </div>

      <div v-if="activeTab === 'responses'">
        <AppTableCard>
          <template #header><h2>答卷明细</h2></template>
          <el-table :data="responses" empty-text="暂无答卷">
            <el-table-column type="index" label="序号" width="48" :index="indexWithPage(page, pageSize)" />
            <el-table-column prop="studentNo" label="学号" min-width="140" />
            <el-table-column label="提交时间" min-width="180">
              <template #default="{ row }">{{ formatDateTime(row.submittedAt) }}</template>
            </el-table-column>
            <el-table-column type="expand">
              <template #default="{ row }">
                <ul class="survey-results-page__answers">
                  <li v-for="answer in row.answers ?? []" :key="answer.questionId">
                    <span>{{ questionStem(answer.questionId) }}</span>
                    <strong>{{ answerText(answer) }}</strong>
                  </li>
                </ul>
              </template>
            </el-table-column>
          </el-table>
          <AppListPagination
            :page="page"
            :page-size="pageSize"
            :total="total"
            @update:page="value => { page = value; void loadResponses() }"
            @size-change="value => { pageSize = value; page = 1; void loadResponses() }"
          />
        </AppTableCard>
      </div>
    </template>
    <AppEmptyState v-else description="暂无数据" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';
import SurveyResultsPanel from '@/views/teacher/components/survey/SurveyResultsPanel.vue';
import { getSurveyResults, listSurveyResponses } from '@/api/surveys';
import { indexWithPage } from '@/utils/tableIndex';
import { formatDateTime } from '@/utils/format';
import type { SurveyAnswerView, SurveyResponseItem, SurveyResultView } from '@/types/survey';

const route = useRoute();
const surveyId = computed(() => route.params.id as string);
const result = ref<SurveyResultView | null>(null);
const responses = ref<SurveyResponseItem[]>([]);
const page = ref(1);
const pageSize = ref(10);
const total = ref(0);
const loading = ref(false);
const loadError = ref('');
const activeTab = ref<'stats' | 'responses'>('stats');

const questionStem = (questionId: number) =>
  result.value?.questionStats?.find(stat => stat.questionId === questionId)?.stem ?? `题目 ${questionId}`;

const answerText = (answer: SurveyAnswerView) => {
  if (answer.textValue) return answer.textValue;
  if (answer.optionKeys?.length) return answer.optionKeys.join('、');
  return '未作答';
};

const loadResponses = async () => {
  const responsePage = await listSurveyResponses(surveyId.value, { page: page.value, pageSize: pageSize.value });
  responses.value = responsePage.list;
  total.value = responsePage.total;
};

const fetchData = async () => {
  loading.value = true;
  loadError.value = '';
  try {
    result.value = await getSurveyResults(surveyId.value);
    await loadResponses();
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '问卷结果加载失败';
  } finally {
    loading.value = false;
  }
};

onMounted(fetchData);
</script>

<style scoped>
.survey-results-page__error {
  padding: var(--space-5);
}

.survey-results-page__answers {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  list-style: none;
  margin: 0;
  padding: var(--space-3);
}

.survey-results-page__answers li {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.survey-results-page__answers span {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}
</style>
