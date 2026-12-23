<template>
  <GradingWorkspace>
    <template #headerActions>
      <ActionButton label="上一个班级" tone="ghost" :disabled="!previousClassReport" @click="goReport(previousClassReport?.id)" />
      <ActionButton label="上一个学生" tone="ghost" :disabled="!previousStudentReport" @click="goReport(previousStudentReport?.id)" />
      <ActionButton label="下一个学生" tone="ghost" :disabled="!nextStudentReport" @click="goReport(nextStudentReport?.id)" />
      <ActionButton label="下一个班级" tone="ghost" :disabled="!nextClassReport" @click="goReport(nextClassReport?.id)" />
      <ActionButton label="回到详细批改" tone="ghost" @click="goDetail()" />
    </template>

    <template #queue>
      <SubmissionQueue
        :items="pagedQueueItems"
        :selected-id="reportId"
        :keyword="queueKeyword"
        :status-filter="queueStatusFilter"
        @update:keyword="queueKeyword = $event"
        @update:status-filter="queueStatusFilter = $event"
        @select="id => goReport(Number(id))"
      />
      <AppListPagination
        compact
        :page="queuePage"
        :page-size="queuePageSize"
        :total="queueItems.length"
        @update:page="queuePage = $event"
        @size-change="onQueuePageSize"
      />
    </template>

    <template #detail>
    <div class="batch-grade-page" v-loading="loading">
    <AppEmptyState v-if="!loading && !detail" :description="emptyDescription('noData', '报告详情')" />

    <template v-else>
      <BehaviorSummaryCard v-if="detail" :submission-id="reportId" :step-list="stepList" />

      <section class="batch-grade-panel">
      <div class="sticky-page-head sticky-page-header">
        <section class="workbench-header">
          <div class="workbench-header__main">
            <h1>{{ detail?.labTitle || '实验报告' }}</h1>
            <p>{{ detail?.className || '未标注班级' }} · {{ detail?.submitStatus || '未知状态' }}</p>
          </div>
        </section>
      </div>

      <el-table :data="answerItems" :row-key="itemKey" class="batch-grade-table">
        <el-table-column type="index" label="序号" width="48" align="left" fixed :index="plainIndex" />
        <el-table-column label="题项" min-width="280" fixed>
          <template #default="scope">
            <el-button class="app-custom-button batch-question-link" @click="goDetail(itemKey(scope.row))">
              <span>题项 {{ scope.row.stepNo || '-' }} / {{ questionTypeLabel(scope.row.questionType) }}</span>
              <strong class="app-table-title-cell" :title="scope.row.stepTitle || scope.row.title || '未命名题项'">{{ scope.row.stepTitle || scope.row.title || '未命名题项' }}</strong>
            </el-button>
          </template>
        </el-table-column>
        <el-table-column label="学生答案" min-width="320">
          <template #default="scope">
            <div class="batch-answer-cell">
              <div class="batch-answer-text">{{ scope.row.answerText || scope.row.studentAnswer || '暂无作答内容' }}</div>
              <LabAnswerImageGallery
                v-if="reportImages(scope.row).length"
                :images="reportImages(scope.row)"
              />
            </div>
          </template>
        </el-table-column>
        <el-table-column label="参考" min-width="200">
          <template #default="scope">
            <span v-if="scope.row.suggestedScore != null">系统参考分 {{ scope.row.suggestedScore }}（仅供参考，不直接计入）</span>
            <span v-else-if="scope.row.autoScore != null">自动分 {{ scope.row.autoScore }}</span>
            <span v-else>暂无</span>
            <span
              v-if="scope.row.scoreSource === 'AUTO' || scope.row.scoreSource === 'AUTO_ACCEPTED'"
              class="batch-reference-note"
            >客观题由系统判分，不支持修改</span>
          </template>
        </el-table-column>
        <el-table-column label="得分" width="150">
          <template #default="scope">
            <el-input-number
              :model-value="gradeFormMap[gradeKey(scope.row)]?.score ?? undefined"
              :min="0"
              :max="itemMaxScore(scope.row)"
              size="small"
              controls-position="right"
              class="app-score-input"
              :disabled="isReadOnly"
              placeholder="待评分"
              @update:model-value="setItemScore(scope.row, $event)"
            />
          </template>
        </el-table-column>
        <el-table-column label="评语" min-width="240">
          <template #default="scope">
            <el-input
              v-model="gradeFormMap[gradeKey(scope.row)].teacherComment"
              size="small"
              maxlength="500"
              placeholder="本题评语"
              clearable
              :disabled="isReadOnly"
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.labReportBatchGrade" align="left" fixed="right">
          <template #default="scope">
            <AppActionCell>
              <el-button link type="primary" @click="goDetail(itemKey(scope.row))">详情</el-button>
              <el-button link type="primary" :disabled="!gradeFormMap[gradeKey(scope.row)]?.answerId || isReadOnly" @click="confirmSingleStep(scope.row, false)">确认</el-button>
              <el-button link type="primary" :disabled="!gradeFormMap[gradeKey(scope.row)]?.answerId || scope.row.suggestedScore == null || isReadOnly" @click="confirmSingleStep(scope.row, true)">采纳参考分</el-button>
            </AppActionCell>
          </template>
        </el-table-column>
      </el-table>
    </section>
    </template>
    </div>
    </template>

    <template #summary>
      <section class="grading-summary">
        <h2>评分汇总</h2>
        <div class="grading-summary__row"><span>学生</span><strong>{{ detail?.studentName || '未选择' }}</strong></div>
        <div class="grading-summary__row"><span>客观题自动得分</span><strong>{{ scoringSummary.autoScore }}</strong></div>
        <div class="grading-summary__row"><span>主观题人工得分</span><strong>{{ scoringSummary.manualScore }}</strong></div>
        <div class="grading-summary__row grading-summary__row--total"><span>总分</span><strong>{{ computedTotalScore }}</strong></div>
        <p class="grading-summary__progress">
          {{ scoringSummary.hasManual ? `评分进度 ${scoringSummary.completed}/${scoringSummary.total}` : scoringSummary.noManualText }}
        </p>
        <ActionButton label="提交全部评分" tone="primary" :disabled="isReadOnly" @click="submitGrade" />
      </section>
    </template>
  </GradingWorkspace>
</template>

<script setup lang="ts">
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { ACTION_COLUMN_WIDTHS } from '@/utils/actionColumnWidth';
import { SUBMISSION_STATUS } from '@/types/enums';
import { computed, onUnmounted, reactive, ref, watch } from 'vue';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import { useRoute, useRouter } from 'vue-router';
import { clearBreadcrumbLabel, setBreadcrumbLabel } from '@/router/breadcrumb';
import { ElMessage, ElMessageBox } from 'element-plus';
import { confirmTeacherLabStepScore, getTeacherLabReportDetail, gradeTeacherLabReport, listTeacherLabReportQueue } from '@/api/labs';
import LabAnswerImageGallery from '@/components/lab/LabAnswerImageGallery.vue';
import GradingWorkspace from './components/workbench/GradingWorkspace.vue';
import ActionButton from './components/workbench/ActionButton.vue';
import SubmissionQueue from './components/workbench/SubmissionQueue.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { submissionAdapterOf } from './components/workbench/submissionAdapters';
import BehaviorSummaryCard from './components/BehaviorSummaryCard.vue';
import type { StepBrief } from './components/BehaviorSummaryCard.vue';
import type { LabQuestionType, LabReportAnswerItem, LabReportDetail, LabReportItem } from '@/types/lab';
import { extractReportImages } from '@/utils/labReportImages';
import { plainIndex } from '@/utils/tableIndex';
import {
  buildScoringSummary,
  createGradingDraft,
  hasDraftChanges,
  questionTypeLabel,
  scoringStrategyOf,
  type GradingDraftState,
} from './components/scoreDisplay';

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const detail = ref<LabReportDetail | null>(null);
watch(detail, value => setBreadcrumbLabel(route, value?.labTitle || '实验报告'), { immediate: true });
onUnmounted(() => clearBreadcrumbLabel(route));
const reports = ref<LabReportItem[]>([]);
const reportComment = ref('');
const gradeFormMap = reactive<Record<string, { answerId: number; score: number | null; teacherComment: string }>>({});
const markedKeys = ref<string[]>([]);
const baselineKeys = ref<string[]>([]);
const initialComments = ref<Record<string, string>>({});

const reportId = computed(() => Number(route.params.id));
const answerItems = computed(() => detail.value?.answers || detail.value?.items || []);
const labStrategy = scoringStrategyOf('LAB');
const isReadOnly = computed(() => labStrategy.isReadOnly(detail.value?.submitStatus));
const scoringItems = computed(() => answerItems.value.map(item => labStrategy.adapt(item)));
const itemMaxScore = (item: LabReportAnswerItem) => labStrategy.adapt(item).maxScore ?? 0;

const currentDraft = (): GradingDraftState => {
  const state = createGradingDraft(
    scoringItems.value.map(item => ({
      key: item.key,
      score: item.score ?? null,
      teacherComment: item.teacherComment,
    })),
  );
  for (const item of scoringItems.value) {
    state.scores[item.key] = gradeFormMap[item.key]?.score ?? null;
    state.comments[item.key] = gradeFormMap[item.key]?.teacherComment ?? '';
  }
  state.marked = [...markedKeys.value];
  state.baselineMarked = [...baselineKeys.value];
  state.initialComments = { ...initialComments.value };
  return state;
};

const scoringSummary = computed(() => buildScoringSummary('LAB', scoringItems.value, currentDraft()));

/** stepId → stepNo/title 映射（BehaviorSummaryCard Step Dwell 面板用，D2） */
const stepList = computed<StepBrief[]>(() =>
  answerItems.value
    .filter((i) => i.stepId != null && i.stepNo != null)
    .map((i) => ({
      stepId: i.stepId!,
      stepNo: i.stepNo!,
      title: i.stepTitle || i.title || '',
    })),
);
const reportImages = (item: LabReportAnswerItem) => extractReportImages(item);
const computedTotalScore = computed(() => scoringSummary.value.totalScore);
const labQueueAdapter = submissionAdapterOf('LAB');
const queueKeyword = ref('');
const queueStatusFilter = ref('');
const queueItems = computed(() => {
  const key = queueKeyword.value.trim().toLowerCase();
  return reports.value
    .map(row => labQueueAdapter.adapt(row, {
      draftFlag: String(row.id) === String(reportId.value) && hasDraftChanges(currentDraft()),
    }))
    .filter(item =>
      (!key || (item.studentName ?? '').toLowerCase().includes(key)) &&
      (!queueStatusFilter.value || item.status === queueStatusFilter.value),
    );
});
// 队列内存分页：仅切片显示，详情选中仍基于完整 queueItems
const queuePage = ref(1);
const queuePageSize = ref(10);
const pagedQueueItems = computed(() =>
  queueItems.value.slice((queuePage.value - 1) * queuePageSize.value, queuePage.value * queuePageSize.value),
);
const onQueuePageSize = (size: number) => { queuePageSize.value = size; queuePage.value = 1; };
const reportQueue = computed(() => sortReports(reports.value));
const currentReportIndex = computed(() => reportQueue.value.findIndex((row) => row.id === reportId.value));
const previousStudentReport = computed(() => currentReportIndex.value > 0 ? reportQueue.value[currentReportIndex.value - 1] : null);
const nextStudentReport = computed(() => currentReportIndex.value >= 0 ? reportQueue.value[currentReportIndex.value + 1] || null : null);
const classGroups = computed(() => {
  const groups = new Map<string, LabReportItem[]>();
  reportQueue.value.forEach((row) => {
    const key = String(row.classId ?? row.className ?? 'unknown');
    groups.set(key, [...(groups.get(key) || []), row]);
  });
  return [...groups.entries()];
});
const currentClassIndex = computed(() => classGroups.value.findIndex(([, rows]) => rows.some((row) => row.id === reportId.value)));
const previousClassReport = computed(() => currentClassIndex.value > 0 ? classGroups.value[currentClassIndex.value - 1][1][0] : null);
const nextClassReport = computed(() => currentClassIndex.value >= 0 ? classGroups.value[currentClassIndex.value + 1]?.[1][0] || null : null);

const sortReports = (items: LabReportItem[]) => [...items].sort((left, right) => {
  const leftClass = left.className || String(left.classId ?? '');
  const rightClass = right.className || String(right.classId ?? '');
  const classResult = leftClass.localeCompare(rightClass, 'zh-CN');
  if (classResult !== 0) return classResult;
  const leftStudent = left.studentNo || left.studentUsername || left.studentName || String(left.id);
  const rightStudent = right.studentNo || right.studentUsername || right.studentName || String(right.id);
  return leftStudent.localeCompare(rightStudent, 'zh-CN', { numeric: true });
});

const resolveItemId = (item: LabReportAnswerItem) => item.answerId ?? item.id ?? item.stepId;
const isValidItemId = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const itemKey = (item: LabReportAnswerItem) => String(resolveItemId(item) ?? 0);
const gradeKey = (item: LabReportAnswerItem) => itemKey(item);

const hydrateGradeForm = (items: LabReportAnswerItem[]) => {
  Object.keys(gradeFormMap).forEach((key) => delete gradeFormMap[key]);
  markedKeys.value = [];
  baselineKeys.value = [];
  initialComments.value = {};
  items.forEach((item) => {
    const key = gradeKey(item);
    const adapted = labStrategy.adapt(item);
    const resolvedId = resolveItemId(item);
    gradeFormMap[key] = {
      answerId: isValidItemId(resolvedId) ? resolvedId : 0,
      score: adapted.score ?? null,
      teacherComment: adapted.teacherComment,
    };
    initialComments.value[key] = adapted.teacherComment;
    if (isReadOnly.value && adapted.score !== null) {
      if (!markedKeys.value.includes(key)) markedKeys.value.push(key);
      if (!baselineKeys.value.includes(key)) baselineKeys.value.push(key);
    }
  });
};

const setItemScore = (item: LabReportAnswerItem, score: number | null) => {
  const key = gradeKey(item);
  if (!gradeFormMap[key]) return;
  gradeFormMap[key].score = score;
  const index = markedKeys.value.indexOf(key);
  if (score === null) {
    if (index >= 0) markedKeys.value.splice(index, 1);
  } else if (index < 0) {
    markedKeys.value.push(key);
  }
};

const fetchData = async () => {
  loading.value = true;
  try {
    const [data, reportRows] = await Promise.all([
      getTeacherLabReportDetail(reportId.value),
      listTeacherLabReportQueue(),
    ]);
    detail.value = data;
    reports.value = reportRows;
    reportComment.value = data.teacherComment || data.reportComment || '';
    hydrateGradeForm(data.answers || data.items || []);
  } finally {
    loading.value = false;
  }
};

const guardDraft = async (action: () => void | Promise<void>) => {
  if (!hasDraftChanges(currentDraft())) {
    await action();
    return;
  }
  try {
    await ElMessageBox.confirm('当前评分尚未保存，确定切换吗？', '离开当前答卷', {
      confirmButtonText: '确定切换',
      cancelButtonText: '继续评分',
      type: 'warning',
    });
    await action();
  } catch {
    // 取消则停留在当前批量页
  }
};

const goDetail = (answerId?: string) => {
  void guardDraft(() => {
    router.push({
      path: `/teacher/lab-reports/${reportId.value}`,
      query: answerId ? { answerId } : undefined,
    });
  });
};

const goReport = (targetReportId?: number) => {
  if (!targetReportId) return;
  void guardDraft(() => {
    router.push(`/teacher/lab-reports/${targetReportId}/batch-grade`);
  });
};

const confirmSingleStep = async (item: LabReportAnswerItem, acceptSuggested: boolean) => {
  if (isReadOnly.value) {
    ElMessage.warning('当前报告不可评分');
    return;
  }
  const entry = gradeFormMap[gradeKey(item)];
  if (!entry?.answerId) {
    ElMessage.warning('当前题项没有可确认的答案记录');
    return;
  }
  if (!acceptSuggested && !markedKeys.value.includes(gradeKey(item))) {
    ElMessage.warning('请先输入本题分数');
    return;
  }
  await confirmTeacherLabStepScore(reportId.value, {
    answerId: entry.answerId,
    score: acceptSuggested ? undefined : Number(entry.score || 0),
    teacherComment: entry.teacherComment.trim(),
    acceptSuggested,
  });
  ElMessage.success(acceptSuggested ? '已采纳参考分' : '题项评分已确认');
  await fetchData();
};

const submitGrade = async () => {
  if (isReadOnly.value) {
    ElMessage.warning('当前报告不可评分');
    return;
  }
  try {
    await ElMessageBox.confirm('保存后评分将结案且不可修改，确认保存？', '保存评分', {
      confirmButtonText: '确认保存',
      cancelButtonText: '取消',
      type: 'warning',
    });
  } catch {
    return;
  }
  const items = answerItems.value
    .filter(item => markedKeys.value.includes(gradeKey(item)))
    .map(item => gradeFormMap[gradeKey(item)])
    .filter(entry => entry && isValidItemId(entry.answerId))
    .map(entry => ({
      answerId: entry.answerId,
      score: Number(entry.score || 0),
      teacherComment: entry.teacherComment.trim(),
    }));

  if (!items.length) {
    ElMessage.warning('请先输入至少一道题的分数');
    return;
  }

  await gradeTeacherLabReport(reportId.value, {
    items,
    teacherComment: reportComment.value.trim(),
  });
  ElMessage.success('评分已保存，报告已结案');
  await fetchData();
};

watch(() => route.params.id, () => fetchData());
fetchData();
</script>

<style scoped>
.batch-grade-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-4xl);
}

.batch-grade-header,
.batch-grade-panel {
  border: 1px solid var(--color-border-soft);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.05);
}

.batch-grade-header {
  padding: var(--space-4) var(--space-5xl) var(--space-4xl);
  background: linear-gradient(180deg, rgba(236, 254, 255, 0.82), rgba(255, 255, 255, 0.98));
}

.batch-grade-back,
.batch-question-link {
  border: none;
  background: transparent;
  cursor: pointer;
}

.batch-grade-back {
  display: inline-flex;
  align-items: center;
  gap: var(--space-md);
  padding: 0;
  color: var(--color-brand-teacher);
  font-size: var(--font-size-sm);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
}

.batch-grade-panel p {
  color: var(--color-text-muted);
  line-height: var(--line-height-caption);
}

.batch-grade-actions,
.batch-grade-meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--space-2);
}

.batch-grade-meta {
  margin-top: var(--space-3);
  justify-content: flex-start;
}

/* 学生未提交时的只读预览提示 */
.preview-banner {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2xl) var(--space-3);
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-amber-200);
  background: var(--color-amber-50);
  color: var(--color-amber-700);
  font-size: var(--font-size-base);
  font-weight: 600;
}

.preview-banner p {
  margin: 0;
}

.batch-grade-chip {
  display: inline-flex;
  align-items: center;
  min-height: var(--size-28);
  padding: 0 var(--space-2xl);
  border-radius: var(--radius-pill);
  background: var(--color-bg-app);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.batch-grade-chip strong {
  margin-right: var(--space-1);
  color: var(--color-text-primary);
}

.batch-grade-chip--accent {
  background: var(--color-brand-teacher-soft);
  color: var(--color-brand-teacher);
}

.batch-grade-panel {
  padding: var(--space-4);
}

.batch-grade-table {
  width: 100%;
}

.batch-question-link {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  width: 100%;
  padding: 0;
  color: var(--color-text-primary);
  text-align: left;
}

.batch-question-link span {
  color: var(--color-brand-teacher);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.batch-question-link strong {
  color: var(--color-text-primary);
  font-size: var(--font-size-base);
  line-height: var(--line-height-heading);
}

.batch-answer-cell {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.batch-answer-text {
  color: var(--color-text-primary);
  font-size: var(--font-size-base);
  line-height: var(--line-height-caption);
  white-space: pre-wrap;
  word-break: break-word;
}

.batch-answer-cell :deep(.lab-answer-image-gallery) {
  margin-top: var(--space-2);
  gap: var(--space-2);
}

.batch-answer-cell :deep(.lab-answer-image-gallery__item) {
  width: var(--size-72);
}

.batch-answer-cell :deep(.lab-answer-image-gallery__image) {
  width: var(--size-72);
  height: var(--size-72);
}

.batch-answer-cell :deep(.lab-answer-image-gallery__caption) {
  display: none;
}

@media (max-width: 900px) {
  .batch-grade-actions {
    justify-content: flex-start;
  }
}
.batch-reference-note {
  display: block;
  margin-top: var(--space-1);
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}

.batch-grade-table .el-button:disabled,
.batch-grade-table .el-input-number.is-disabled,
.batch-grade-table .el-input.is-disabled,
.batch-grade-actions .el-button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
