<template>
  <div class="survey-results-panel">
    <section class="survey-results-panel__summary">
      <div><strong>{{ results.responseCount }}</strong><span>答卷总数</span></div>
      <div><strong>{{ results.validCount }}</strong><span>有效卷</span></div>
      <div><strong>{{ results.invalidCount }}</strong><span>无效卷</span></div>
      <div><strong>{{ (results.effectiveRate * 100).toFixed(1) }}%</strong><span>有效率</span></div>
      <el-button type="primary" :loading="exporting" @click="downloadCsv">导出 CSV</el-button>
    </section>

    <p v-if="results.disabledRuleCount" class="survey-results-panel__notice">
      有 {{ results.disabledRuleCount }} 条质检规则因题目删除而失效，已忽略。
    </p>

    <AppTableCard>
      <template #header><h2>维度均分</h2></template>
      <el-table :data="dimensions" empty-text="暂无维度统计">
        <el-table-column prop="code" label="维度" min-width="140" />
        <el-table-column prop="name" label="名称" min-width="200" />
        <el-table-column label="均分" min-width="140">
          <template #default="{ row }">{{ row.mean.toFixed(1) }}</template>
        </el-table-column>
        <el-table-column label="进阶幅度" min-width="140">
          <template #default="{ row }">{{ dimensionImprovement(row.mean) }}</template>
        </el-table-column>
        <el-table-column label="有效率" min-width="140">
          <template #default="{ row }">{{ (dimensionEffectiveRate(row) * 100).toFixed(1) }}%</template>
        </el-table-column>
      </el-table>
    </AppTableCard>

    <AppTableCard>
      <template #header><h2>逐题频次与提及率</h2></template>
      <div v-for="stat in results.questionStats ?? []" :key="stat.questionId" class="survey-results-panel__question">
        <h3>{{ stat.stem }}</h3>
        <el-table :data="toFrequencyRows(stat)" empty-text="该题暂无选项统计">
          <el-table-column prop="optionKey" label="选项" min-width="140" />
          <el-table-column prop="label" label="文案" min-width="240" />
          <el-table-column prop="count" label="频次" min-width="140" />
          <el-table-column label="百分比 / 提及率" min-width="140">
            <template #default="{ row }">{{ row.percent.toFixed(1) }}%</template>
          </el-table-column>
        </el-table>
      </div>
      <AppEmptyState v-if="!(results.questionStats ?? []).length" description="暂无逐题统计" />
    </AppTableCard>

    <AppTableCard>
      <template #header><h2>交叉表</h2></template>
      <el-table :data="results.crossTabs ?? []" empty-text="暂无交叉表">
        <el-table-column prop="groupQuestionId" label="分组题 ID" min-width="140" />
        <el-table-column prop="groupOptionKey" label="分组选项" min-width="140" />
        <el-table-column prop="optionKey" label="答案选项" min-width="140" />
        <el-table-column prop="count" label="人数" min-width="140" />
      </el-table>
    </AppTableCard>

    <AppTableCard>
      <template #header><h2>文本原话</h2></template>
      <ul v-if="(results.textAnswers ?? []).length" class="survey-results-panel__quotes">
        <li v-for="(item, index) in results.textAnswers" :key="`${item.questionId}-${index}`">
          <span>{{ item.studentNo }} · {{ item.stem }}</span>
          <p>{{ item.textValue }}</p>
        </li>
      </ul>
      <AppEmptyState v-else description="暂无文本答案" />
    </AppTableCard>

    <AppTableCard>
      <template #header><h2>无效卷</h2></template>
      <el-table :data="results.invalidResponses ?? []" empty-text="暂无无效卷">
        <el-table-column prop="studentNo" label="学号" min-width="140" />
        <el-table-column prop="submittedAt" label="提交时间" min-width="200" />
        <el-table-column prop="reason" label="失效原因" min-width="320" />
      </el-table>
    </AppTableCard>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { ElMessage } from 'element-plus';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import { exportSurveyCsv } from '@/api/surveys';
import { dimensionEffectiveRate, dimensionImprovement, toFrequencyRows } from '@/utils/surveyForm';
import type { SurveyDimensionStat, SurveyResultView } from '@/types/survey';

const props = defineProps<{ results: SurveyResultView }>();
const exporting = ref(false);
const dimensions = computed<SurveyDimensionStat[]>(() => props.results.dimensionStats ?? []);

const downloadCsv = async () => {
  exporting.value = true;
  try {
    await exportSurveyCsv(props.results.surveyId, `${props.results.title}.csv`);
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
  padding: var(--space-4);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}

.survey-results-panel__summary div {
  display: flex;
  flex-direction: column;
}

.survey-results-panel__summary span {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}

.survey-results-panel__notice {
  color: var(--color-warning-strong);
  font-size: var(--font-size-xs);
}

.survey-results-panel__question {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3) 0;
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
