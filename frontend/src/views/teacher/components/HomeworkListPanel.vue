<template>
  <WorkbenchShell
    title="作业"
    description="围绕班级、时间窗、发布状态与提交进度维护作业闭环。"
    sticky-header
  >
    <template #actions>
      <ActionButton label="新建作业" tone="primary" @click="openCreateDialog" />
    </template>
    <template #meta>
      <span class="workbench-meta__item"><strong>{{ workbench.meta.value.total }}</strong> 任务总数</span>
      <span class="workbench-meta__item"><strong>{{ workbench.meta.value.filtered }}</strong> 筛选结果</span>
      <span class="workbench-meta__item"><strong>{{ workbench.meta.value.draft }}</strong> 草稿</span>
      <span class="workbench-meta__item"><strong>{{ workbench.meta.value.inProgress }}</strong> 进行中</span>
      <span class="workbench-meta__item workbench-meta__item--accent"><strong>{{ workbench.meta.value.submissions }}</strong> 累计提交</span>
    </template>
    <template #toolbar>
      <div class="toolbar-row">
        <div class="toolbar-search app-search-field">
          <span class="material-symbols-outlined">search</span>
          <el-input
            :model-value="p.filters.value.keyword ?? ''"
            placeholder="搜索标题、班级或说明"
            clearable
            @input="onKeywordInput"
          />
        </div>
        <el-select
          class="app-filter-field"
          :model-value="p.filters.value.status ?? ''"
          clearable
          placeholder="全部状态"
          @change="onStatusChange"
        >
          <el-option label="草稿" :value="ACTIVITY_STATUS.DRAFT" />
          <el-option label="已发布" :value="ACTIVITY_STATUS.PUBLISHED" />
          <el-option label="已关闭" :value="ACTIVITY_STATUS.CLOSED" />
        </el-select>
        <el-select
          class="app-filter-field"
          :model-value="p.filters.value.classId ?? ''"
          clearable
          placeholder="全部班级"
          @change="onClassIdChange"
        >
          <el-option v-for="option in workbench.classOptions.value" :key="option.id" :label="option.label" :value="option.id" />
        </el-select>
        <el-select
          class="app-filter-field"
          :model-value="p.filters.value.deadlineBucket ?? 'ALL'"
          @change="onDeadlineBucketChange"
        >
          <el-option label="全部时效" value="ALL" />
          <el-option label="即将截止" value="UPCOMING" />
          <el-option label="已截止" value="OVERDUE" />
          <el-option label="未设置截止" value="UNDATED" />
        </el-select>
        <el-button link type="primary" @click="resetFilters">清空筛选</el-button>
      </div>
    </template>

    <AppTableCard v-loading="loading">
      <template #header>
        <div class="workbench-table-card__header">
          <div>
            <h2>作业清单</h2>
          </div>
        </div>
      </template>
      <el-table
        :data="p.rows.value"
        :empty-text="emptyDescription('noData', '作业')"
        @sort-change="p.onSortChange"
      >
        <el-table-column type="index" label="序号" width="48" align="left" fixed :index="indexWithPage(p.page.value, p.pageSize.value)" />
        <el-table-column prop="title" label="任务" min-width="280" fixed sortable="custom">
          <template #default="{ row }">
            <div class="workbench-cell__title-row">
              <span class="workbench-cell__title app-table-title-cell" :title="row.title">{{ row.title }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="状态" min-width="140">
          <template #default="{ row }">
            <AppStatusTag :tone="toneOf(row.status)" :label="row.statusLabel" />
          </template>
        </el-table-column>

        <el-table-column label="进度" min-width="200">
          <template #default="{ row }">
            <div class="workbench-cell__meta">
              提交 {{ row.submissionCount ?? '—' }} · 批改 {{ row.raw.gradedCount ?? '—' }}/{{ row.raw.pendingCount ?? '—' }}
            </div>
          </template>
        </el-table-column>

        <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.homeworkList" align="left" fixed="right">
          <template #default="{ row }">
            <AppActionCell>
              <el-button
                v-for="item in workbench.actionsOf(row)"
                :key="item.key"
                v-bind="actionButtonProps(item.variant)"
                :loading="item.key === 'copy' && copyingId === row.id"
                @click="item.handler(row)"
              >{{ item.label }}</el-button>
            </AppActionCell>
          </template>
        </el-table-column>
      </el-table>
      <AppListPagination
        :page="p.page.value"
        :page-size="p.pageSize.value"
        :total="p.total.value"
        @update:page="value => { p.page.value = value; void p.load() }"
        @size-change="value => p.onPageSizeChange(value)"
      />
    </AppTableCard>
    </WorkbenchShell>

    <TaskEditorDialog v-model="dialogVisible" :title="editingId ? '编辑作业配置' : '新建作业'">
      <template #meta>
        <AppMetaChip :label="statusLabel(form.status)" tone="accent" />
        <AppMetaChip :label="form.classId ? classOptions.find(item => item.id === form.classId)?.name || '已选班级' : '待选班级'" />
        <AppMetaChip :label="`${configuredQuestions.length} 题`" />
        <AppMetaChip :label="`计划满分 ${planTotalScore} 分`" />
      </template>

      <div class="homework-dialog__shell">

        <el-form class="homework-dialog__form" label-position="top">
          <section class="homework-dialog__group">
            <div class="homework-dialog__group-title">基础信息</div>
            <div class="homework-dialog__grid homework-dialog__grid--2col">
              <el-form-item label="作业标题" required>
                <el-input v-model="form.title" maxlength="100" show-word-limit placeholder="例如：实验一报告" />
              </el-form-item>
              <el-form-item label="所属班级" required>
                <el-select v-model="form.classId" placeholder="请选择班级" :disabled="editingSubmissionCount > 0">
                  <el-option v-for="item in classOptions" :key="item.id" :label="item.name" :value="item.id" />
                </el-select>
              </el-form-item>
              <AssignmentTargetSelector
                :class-id="form.classId || null"
                :target-type="form.targetType"
                :student-ids="form.studentIds"
                :students="classStudents"
                :disabled="targetLocked"
                :loading="classStudentsLoading"
                :error="classStudentsError"
                @update:target-type="value => form.targetType = value"
                @update:student-ids="value => form.studentIds = value"
                @retry="loadClassStudents(form.classId)"
              />
              <el-form-item label="学科" :required="!editingId">
                <el-select v-model="form.subjectId" :placeholder="editingId ? '保持原值' : '请选择学科'">
                  <el-option v-if="editingId" label="保持原值" :value="0" />
                  <el-option v-for="item in subjectOptions" :key="item.id" :label="item.name" :value="item.id" />
                </el-select>
              </el-form-item>
            </div>
            <el-form-item label="作业说明">
              <el-input v-model="form.description" type="textarea" :rows="4" maxlength="500" show-word-limit placeholder="补充作答目标、提交格式、评分重点等" />
            </el-form-item>
            <el-form-item label="附件路径">
              <el-input v-model="form.attachmentPath" placeholder="可选，本地挂载路径" />
            </el-form-item>
          </section>

          <section class="homework-dialog__group">
            <div class="homework-dialog__group-title">时间与状态配置</div>
            <div class="homework-dialog__grid homework-dialog__grid--3col">
              <el-form-item label="开始时间">
                <el-date-picker
                  v-model="form.startAt"
                  type="datetime"
                  value-format="YYYY-MM-DDTHH:mm:ssZ"
                  placeholder="请选择开始时间"
                  class="app-control-full"
                />
              </el-form-item>
              <el-form-item label="截止时间">
                <el-date-picker
                  v-model="form.dueAt"
                  type="datetime"
                  value-format="YYYY-MM-DDTHH:mm:ssZ"
                  placeholder="请选择截止时间"
                  class="app-control-full"
                />
              </el-form-item>
              <el-form-item label="发布状态">
                <el-select v-model="form.status" placeholder="请选择状态" :disabled="originalStatus === ACTIVITY_STATUS.CLOSED">
                  <el-option
                    label="草稿"
                    :value="ACTIVITY_STATUS.DRAFT"
                    :disabled="originalStatus === ACTIVITY_STATUS.PUBLISHED && editingSubmissionCount > 0"
                  />
                  <el-option label="已发布" :value="ACTIVITY_STATUS.PUBLISHED" />
                  <el-option label="已关闭" :value="ACTIVITY_STATUS.CLOSED" :disabled="originalStatus === ACTIVITY_STATUS.DRAFT" />
                </el-select>
              </el-form-item>
              <el-form-item label="成绩可见性">
                <el-select v-model="form.scoreVisibilityMode" placeholder="请选择可见性">
                  <el-option label="立即可见" :value="SCORE_VISIBILITY_MODE.IMMEDIATE" />
                  <el-option label="教师确认后可见" :value="SCORE_VISIBILITY_MODE.AFTER_TEACHER_CONFIRM" />
                  <el-option label="截止后可见" :value="SCORE_VISIBILITY_MODE.AFTER_DEADLINE" />
                  <el-option label="教师手动发布" :value="SCORE_VISIBILITY_MODE.MANUAL_RELEASE" />
                </el-select>
              </el-form-item>
            </div>
          </section>

          <section class="homework-dialog__group">
            <div class="homework-dialog__group-head">
              <div>
                <div class="homework-dialog__group-title">
                  题目配置
                  <AppMetaChip :value="`${planTotalScore} 分`" label="计划满分" />
                </div>
                <p class="homework-dialog__group-desc">
                  从题库挑题或新增内联题，并按作答顺序调整题目与分值。
                </p>
                <p v-if="questionLockHint" class="homework-dialog__group-lock">{{ questionLockHint }}</p>
              </div>
              <div class="homework-dialog__group-actions">
                <el-switch v-model="saveToQuestionBank" active-text="同时保存到题库" :disabled="submitting || detailLoading" />
                <el-button plain :disabled="questionContentLocked || detailLoading" @click="openQuestionPicker">从题库挑题</el-button>
                <el-button type="primary" plain :disabled="questionContentLocked || detailLoading" @click="openInlineQuestionEditor">新增内联题</el-button>
              </div>
            </div>

            <QuestionConfigList
              :items="configuredQuestions"
              :content-locked="questionContentLocked"
              :reorder-locked="questionReorderLocked"
              :busy="detailLoading"
              copyable
              bank-snapshot-hint
              @edit="editConfiguredQuestion"
              @remove="removeConfiguredQuestion"
              @reorder="handleConfiguredQuestionsReorder"
              @score-change="handleConfiguredQuestionScoreChange"
              @copy-to-bank="copyConfiguredQuestionToBank"
            />
          </section>
        </el-form>
      </div>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitForm">{{ editingId ? '保存作业' : '创建作业' }}</el-button>
      </template>
    </TaskEditorDialog>

    <QuestionEditorDialog
      v-model:visible="questionDialogVisible"
      :initial-question="currentEditorQuestion"
      :loading="questionSubmitting"
      :editing="Boolean(currentConfiguredQuestion)"
      :description="questionDialogDescription"
      :submit-text="questionDialogSubmitText"
      @saved="submitConfiguredQuestion"
    />

    <QuestionPickerDialog v-model:visible="pickerVisible" @confirm="applyPickedQuestions" />
</template>

<script setup lang="ts">
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { ACTION_COLUMN_WIDTHS } from '@/utils/actionColumnWidth';
import { inject } from 'vue';
import { indexWithPage } from '@/utils/tableIndex';
import { HomeworksKey } from '@/composables/useHomeworks';
import WorkbenchShell from './workbench/WorkbenchShell.vue';
import ActionButton from './workbench/ActionButton.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import TaskEditorDialog from './workbench/TaskEditorDialog.vue';
import AssignmentTargetSelector from './workbench/AssignmentTargetSelector.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import AppMetaChip from '@/components/ui/AppMetaChip.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import { actionButtonProps } from './workbench/taskActionStrategies';
const { ACTIVITY_STATUS, SCORE_VISIBILITY_MODE, QuestionConfigList, QuestionEditorDialog, QuestionPickerDialog, loading, submitting, copyingId, questionSubmitting, detailLoading, dialogVisible, pickerVisible, questionDialogVisible, editingId, originalStatus, rows, classOptions, classStudents, classStudentsLoading, classStudentsError, targetLocked, loadClassStudents, subjectOptions, configuredQuestions, planTotalScore, saveToQuestionBank, form, editingSubmissionCount, currentConfiguredQuestion, questionContentLocked, questionReorderLocked, questionLockHint, currentEditorQuestion, questionDialogDescription, questionDialogSubmitText, resetFilters, openCreateDialog, openEditDialog, openQuestionPicker, openInlineQuestionEditor, applyPickedQuestions, handleConfiguredQuestionsReorder, handleConfiguredQuestionScoreChange, removeConfiguredQuestion, editConfiguredQuestion, submitConfiguredQuestion, copyConfiguredQuestionToBank, submitForm, toggleStatus, releaseScores, goSubmissions, statusLabel, workbench, p } = inject(HomeworksKey)!;
const onKeywordInput = (value: string) => {
  p.setFilter('keyword', value);
  void p.onFilterChange();
};
const onStatusChange = (value: unknown) => {
  p.setFilter('status', typeof value === 'string' && value ? value : undefined);
  void p.onFilterChange();
};
const onClassIdChange = (value: unknown) => {
  p.setFilter('classId', typeof value === 'number' ? value : undefined);
  void p.onFilterChange();
};
const onDeadlineBucketChange = (value: unknown) => {
  p.setFilter('deadlineBucket', typeof value === 'string' && value !== 'ALL' ? value : undefined);
  void p.onFilterChange();
};
const toneOf = (status: string): 'neutral' | 'success' | 'info' | 'warning' =>
  status === 'DRAFT' ? 'neutral' : status === 'PUBLISHED' ? 'success' : status === 'CLOSED' ? 'info' : 'warning';
</script>

<style scoped>
.workbench-cell__desc {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
  overflow: hidden;
}

.homeworks-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.homeworks-hero {
  position: relative;
  overflow: hidden;
  border-radius: var(--radius-xl);
  padding: var(--space-9xl) var(--space-7);
  background: radial-gradient(circle at top right, rgba(96, 165, 250, 0.22), transparent 28%),
    linear-gradient(135deg, var(--color-text-primary), var(--color-info) 58%, var(--color-brand-student-accent));
  box-shadow: 0 20px 50px rgba(30, 64, 175, 0.22);
}

.homeworks-hero__content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: var(--space-6xl);
  color: var(--color-info-soft);
}

.homeworks-hero__eyebrow {
  font-size: var(--font-size-sm);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
  color: rgba(219, 234, 254, 0.82);
}

.homeworks-hero__heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--space-5xl);
}

.homeworks-hero__heading p {
  max-width: var(--size-720);
  margin: var(--space-2xl) 0 0;
  font-size: var(--font-size-lg);
  line-height: var(--line-height-body);
  color: rgba(219, 234, 254, 0.88);
}

.homeworks-context-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-4xl);
}

.context-item {
  display: flex;
  gap: var(--space-4xl);
  padding: var(--space-4) var(--space-5xl);
  border-radius: var(--radius-xl);
  background: rgba(15, 23, 42, 0.2);
  border: 1px solid rgba(191, 219, 254, 0.18);
}

.context-item--accent {
  background: rgba(255, 255, 255, 0.14);
}

.context-item .material-symbols-outlined {
  font-size: var(--font-size-2xl);
}

.context-item strong {
  display: block;
  font-size: var(--font-size-md);
  color: var(--color-text-inverse);
}

.context-item p {
  margin: var(--space-md) 0 0;
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
  color: rgba(219, 234, 254, 0.8);
}

.summary-card {
  padding: var(--space-6);
  border-radius: var(--radius-xl);
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.08);
}

.summary-card--primary {
  display: flex;
  gap: var(--space-4);
  color: var(--color-text-inverse);
  background: linear-gradient(135deg, var(--color-info), var(--color-brand-student-accent));
}

.summary-card--light,
.summary-card--accent {
  background: rgba(255, 255, 255, 0.86);
  border: 1px solid rgba(191, 219, 254, 0.5);
}

.summary-card__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--size-54);
  height: var(--size-54);
  border-radius: var(--radius-xl);
  background: rgba(255, 255, 255, 0.18);
  color: var(--color-text-inverse);
  flex-shrink: 0;
}

.summary-card__icon--green {
  background: rgba(220, 252, 231, 0.9);
  color: var(--color-green-700);
}

.summary-card__icon--amber {
  background: rgba(254, 243, 199, 0.9);
  color: var(--color-amber-700);
}

.summary-card__label {
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--color-text-muted);
}

.summary-card--primary .summary-card__label,
.summary-card--primary .summary-card__desc,
.summary-card--primary .summary-card__value {
  color: var(--color-text-inverse);
}

.summary-card__value {
  margin-top: var(--space-2);
  font-size: var(--font-size-3xl);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
}

.summary-card__value--small {
  font-size: var(--font-size-2xl);
}

.summary-card__desc {
  margin-top: var(--space-2);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
  color: var(--color-text-muted);
}

.summary-card__desc--spaced {
  margin-top: var(--space-5xl);
}

.summary-card__header-line {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  align-items: flex-start;
}

.summary-chip {
  display: inline-flex;
  align-items: center;
  padding: var(--space-md) var(--space-3);
  border-radius: var(--radius-pill);
  background: var(--el-color-primary-light-9);
  color: var(--color-info);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.toolbar-card__main {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  align-items: center;
}

.homeworks-console {
  display: flex;
  flex-direction: column;
  gap: var(--space-5xl);
}

.homeworks-console__header h2 {
  margin: 0;
  color: var(--color-text-primary);
}

.homeworks-console__header p {
  margin: var(--space-2) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-md);
}

.homework-list-shell {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.homework-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--size-200);
  gap: var(--space-4);
  padding: var(--space-6);
  border-radius: var(--radius-xl);
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(226, 232, 240, 0.9);
  box-shadow: 0 18px 34px rgba(15, 23, 42, 0.05);
}

.homework-row__primary {
  display: flex;
  flex-direction: column;
  gap: var(--space-5xl);
}

.homework-row__title-line {
  display: flex;
  justify-content: space-between;
  gap: var(--space-4);
  align-items: flex-start;
}

.homework-row__title-line h3 {
  margin: 0;
  color: var(--color-text-primary);
}

.homework-row__title-line p {
  margin: var(--space-2) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-md);
  line-height: var(--line-height-body);
}

.homework-row__meta-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4xl);
}

.homework-row__meta-grid > div {
  padding: var(--space-4xl) var(--space-4);
  border-radius: var(--radius-xl);
  background: var(--color-bg-app);
  border: 1px solid var(--color-border);
}

.homework-row__label {
  display: block;
  margin-bottom: var(--space-md);
  font-size: var(--font-size-sm);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
  color: var(--color-text-placeholder);
}

.homework-row__meta-grid strong {
  color: var(--color-text-primary);
  font-size: var(--font-size-md);
}

.homework-row__supporting {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2xl);
}

.homework-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-pill);
  background: var(--el-color-primary-light-9);
  color: var(--color-info);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.homework-chip--muted {
  background: var(--color-info-soft);
}

.homework-row__actions {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: var(--space-2xl);
}

.homework-row__actions .el-button {
  width: 100%;
  margin-left: 0;
}

.homework-dialog__shell {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.homework-dialog__group {
  padding: var(--space-5xl);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}

.homework-dialog__grid--2col,
.homework-dialog__grid--3col {
  display: grid;
  gap: var(--space-4xl);
}

.homework-dialog__grid--2col {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.homework-dialog__grid--3col {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.homework-dialog__form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.homework-dialog__group-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-4xl);
  color: var(--color-text-primary);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
}

.homework-dialog__group-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--space-4);
  margin-bottom: var(--space-4xl);
}

.homework-dialog__group-head .homework-dialog__group-title {
  margin-bottom: var(--space-md);
}

.homework-dialog__group-desc {
  margin: 0;
  max-width: var(--size-560);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.homework-dialog__group-lock {
  margin: var(--space-md) 0 0;
  color: var(--color-amber-700);
  font-size: var(--font-size-sm);
  font-weight: 700;
  line-height: var(--line-height-body);
}

.homework-dialog__group-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-2xl);
}

.homework-dialog__form :deep(.el-form-item) {
  margin-bottom: 0;
}

.homework-dialog__form :deep(.el-form-item__label) {
  margin-bottom: var(--space-2);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.homework-dialog__form :deep(.el-input__wrapper),
.homework-dialog__form :deep(.el-select__wrapper),
.homework-dialog__form :deep(.el-textarea__inner) {
  border-radius: var(--radius-md);
  box-shadow: 0 0 0 1px var(--color-border) inset;
  background: var(--color-bg-app);
}

@media (max-width: 1280px) {
  .homeworks-context-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .homework-row {
    grid-template-columns: 1fr;
    display: grid;
  }

  .homework-row__actions {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    display: grid;
  }

  .toolbar-card__main {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
  }
}

@media (max-width: 900px) {
  .homeworks-hero,
  .summary-card,
  .homework-row {
    padding: var(--space-5);
    border-radius: var(--radius-xl);
  }

  .homeworks-hero__heading,
  .homework-row__title-line,
  .homework-row__actions {
    display: flex;
    flex-direction: column;
    align-items: stretch;
  }

  .toolbar-card__main {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
  }

  .homeworks-context-strip,
  .homework-row__meta-grid {
    grid-template-columns: 1fr;
  }

  .homework-dialog__grid--2col,
  .homework-dialog__grid--3col {
    grid-template-columns: 1fr;
  }
}
</style>
