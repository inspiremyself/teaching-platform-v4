<template>
  <div class="survey-results-page workbench-page survey-compact-sticky" v-loading="loading">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header survey-results-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>问卷结果</h1>
            <p>{{ result?.title ?? '问卷统计概览' }}</p>
          </div>
        </div>
      </section>
      <AppToolbarCard>
        <div class="survey-results-page__scope">
          <span>统计口径</span>
          <el-select
            v-model="scope"
            class="survey-results-page__scope-select"
            aria-label="统计口径"
            @change="onScopeChange"
          >
            <el-option label="全部答卷" value="ALL" />
            <el-option
              label="有效答卷"
              value="VALID"
              :disabled="!result?.screeningConfigured"
              :aria-disabled="!result?.screeningConfigured ? 'true' : undefined"
              :title="!result?.screeningConfigured ? '请先在编辑器配置核查题' : undefined"
            />
            <el-option
              label="无效答卷"
              value="INVALID"
              :disabled="!result?.screeningConfigured"
              :aria-disabled="!result?.screeningConfigured ? 'true' : undefined"
              :title="!result?.screeningConfigured ? '请先在编辑器配置核查题' : undefined"
            />
          </el-select>
          <span v-if="!result?.screeningConfigured" class="survey-results-page__scope-hint">
            请先在编辑器配置核查题
          </span>
        </div>
      </AppToolbarCard>
    </div>

    <div v-if="loadError" class="survey-results-page__error">
      <AppErrorState :description="loadError" @retry="fetchData" />
    </div>

    <template v-else-if="result">
      <SurveyResultsPanel :results="result" :scope="scope" />
    </template>
    <AppEmptyState v-else :description="emptyDescription('noData')" />
  </div>
</template>

<script setup lang="ts">
import AppErrorState from '@/components/ui/AppErrorState.vue';
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';
import SurveyResultsPanel from '@/views/teacher/components/survey/SurveyResultsPanel.vue';
import { getSurveyResults } from '@/api/surveys';
import { SURVEY_RESULT_SCOPE } from '@/types/survey';
import type { SurveyResultScope, SurveyResultView } from '@/types/survey';

const route = useRoute();
const surveyId = computed(() => route.params.id as string);
const result = ref<SurveyResultView | null>(null);
const loading = ref(false);
const loadError = ref('');
const scope = ref<SurveyResultScope>(SURVEY_RESULT_SCOPE.ALL);

const onScopeChange = () => {
  void fetchData();
};

const fetchData = async (allowUnconfiguredFallback = true) => {
  loading.value = true;
  loadError.value = '';
  try {
    const nextResult = await getSurveyResults(surveyId.value, scope.value);
    if (scope.value !== SURVEY_RESULT_SCOPE.ALL && !nextResult.screeningConfigured) {
      scope.value = SURVEY_RESULT_SCOPE.ALL;
      await fetchData(false);
      return;
    }
    result.value = nextResult;
  } catch (error) {
    const message = error instanceof Error ? error.message : '问卷结果加载失败';
    if (allowUnconfiguredFallback && scope.value !== SURVEY_RESULT_SCOPE.ALL
        && message === '请先在编辑器配置核查题') {
      scope.value = SURVEY_RESULT_SCOPE.ALL;
      await fetchData(false);
      return;
    }
    loadError.value = message;
  } finally {
    loading.value = false;
  }
};

onMounted(fetchData);
</script>

<style scoped>
.survey-results-page__scope {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.survey-results-page__scope-select {
  width: var(--size-140);
}

.survey-results-page__scope-hint {
  color: var(--color-text-primary);
  font-size: var(--font-size-xs);
}

.survey-results-page__error {
  padding: var(--space-5);
}
</style>
