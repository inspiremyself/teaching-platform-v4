<template>
  <div class="survey-results-panel">
    <AppToolbarCard class="survey-results-panel__summary">
      <div><strong>{{ results.responseCount }}</strong><span>答卷总数</span></div>
      <el-button link type="primary" :loading="exporting" @click="downloadCsv">导出 CSV</el-button>
    </AppToolbarCard>

    <AppSectionCard>
      <template #header><h2>逐题频次与提及率</h2></template>
      <div class="survey-results-panel__question">
        <section
          v-for="stat in results.questionStats ?? []"
          :key="stat.questionId"
          class="survey-results-panel__question-card"
        >
          <h3>{{ stat.stem }}</h3>
          <el-table :data="toFrequencyRows(stat)" :empty-text="emptyDescription('noData', '该题选项统计')">
            <el-table-column prop="optionKey" label="选项" min-width="140" />
            <el-table-column prop="label" label="文案" min-width="240" />
            <el-table-column prop="count" label="频次" min-width="140" />
            <el-table-column label="百分比 / 提及率" min-width="140">
              <template #default="{ row }">{{ row.percent.toFixed(1) }}%</template>
            </el-table-column>
          </el-table>
        </section>
      </div>
      <AppEmptyState v-if="!(results.questionStats ?? []).length" :description="emptyDescription('noData', '逐题统计')" />
    </AppSectionCard>

    <AppTableCard>
      <template #header><h2>交叉表</h2></template>
      <el-table :data="results.crossTabs ?? []" :empty-text="emptyDescription('noData', '交叉表')">
        <el-table-column prop="groupQuestionId" label="分组题 ID" min-width="140" />
        <el-table-column prop="groupOptionKey" label="分组选项" min-width="140" />
        <el-table-column prop="optionKey" label="答案选项" min-width="140" />
        <el-table-column prop="count" label="人数" min-width="140" />
      </el-table>
    </AppTableCard>

    <AppSectionCard>
      <template #header><h2>文本原话</h2></template>
      <ul v-if="(results.textAnswers ?? []).length" class="survey-results-panel__quotes">
        <li v-for="(item, index) in results.textAnswers" :key="`${item.questionId}-${index}`">
          <span>{{ item.studentNo }} · {{ item.stem }}</span>
          <p>{{ item.textValue }}</p>
        </li>
      </ul>
      <AppEmptyState v-else :description="emptyDescription('noData', '文本答案')" />
    </AppSectionCard>
  </div>
</template>

<script setup lang="ts">
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { ref } from 'vue';
import { ElMessage } from 'element-plus';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppSectionCard from '@/components/ui/AppSectionCard.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';
import { exportSurveyCsv } from '@/api/surveys';
import { toFrequencyRows } from '@/utils/surveyForm';
import { SCOPE_LABEL } from '@/types/survey';
import type { SurveyResultScope, SurveyResultView } from '@/types/survey';

const props = defineProps<{ results: SurveyResultView; scope: SurveyResultScope }>();
const exporting = ref(false);

const downloadCsv = async () => {
  exporting.value = true;
  try {
    const safeTitle = props.results.title.replace(/[\\/:*?"<>|]/g, '_');
    const filename = `${safeTitle}-${SCOPE_LABEL[props.scope]}.csv`;
    await exportSurveyCsv(props.results.surveyId, props.scope, filename);
    ElMessage.success('CSV 已开始下载');
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '导出失败');
  } finally {
    exporting.value = false;
  }
};
</script>

<style scoped>
.survey-results-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.survey-results-panel__summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-5);
}

.survey-results-panel__summary div {
  display: flex;
  flex-direction: column;
}

.survey-results-panel__summary span {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}

.survey-results-panel__question {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.survey-results-panel__quotes {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.survey-results-panel__question-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.survey-results-panel__question-card h3 {
  margin: 0;
}

.survey-results-panel__quotes {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  list-style: none;
  margin: 0;
  padding: 0;
}

.survey-results-panel__quotes span {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}
</style>
