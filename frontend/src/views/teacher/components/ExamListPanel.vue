<template>
  <WorkbenchShell
    title="考试"
    description="围绕发布、进行、收卷和批改入口维护考试闭环。"
    sticky-header
  >
    <template #actions>
      <ActionButton label="刷新" tone="ghost" :disabled="loading" @click="fetchExams" />
      <ActionButton label="新建考试" tone="primary" @click="openCreateDialog" />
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
            placeholder="搜索标题、班级或描述"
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
        <el-button link type="primary" @click="clearListFilters">清空筛选</el-button>
      </div>
    </template>

    <AppTableCard>
      <template #header>
        <div class="workbench-table-card__header">
          <div>
            <h2>考试清单</h2>
          </div>
        </div>
      </template>
      <el-table
        :data="p.rows.value"
        v-loading="loading"
        :empty-text="emptyDescription('noData', '考试')"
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
            <div class="workbench-cell__meta">{{ progressText(row) }}</div>
          </template>
        </el-table-column>

        <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.examList" align="left" fixed="right">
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

    <TaskEditorDialog v-model="dialogVisible" :title="editingId ? '编辑考试配置' : '创建考试'">
      <template #meta>
        <AppMetaChip :label="form.classId ? classOptions.find(c => c.id === form.classId)?.name || '已选班级' : '待选班级'" tone="accent" />
        <AppMetaChip :label="`${configuredQuestions.length} 题`" />
        <AppMetaChip :label="`计划满分 ${planTotalScore} 分`" />
      </template>

      <div class="exam-dialog__shell">
        <div class="dialog-layout">
        <section class="dialog-main">
          <div class="dialog-block">
            <div class="dialog-block__title">基础信息</div>
            <el-form class="exam-dialog__form" label-position="top">
              <el-form-item label="考试标题" required>
                <el-input v-model="form.title" maxlength="100" show-word-limit placeholder="例如：软件体系结构期末考试" />
              </el-form-item>
              <el-form-item label="描述">
                <el-input v-model="form.description" type="textarea" :rows="4" maxlength="500" show-word-limit placeholder="补充考试说明、注意事项或题型范围" />
              </el-form-item>
              <el-form-item label="班级" required>
                <el-select v-model="form.classId" class="app-control-full" placeholder="请选择班级">
                  <el-option v-for="c in classOptions" :key="c.id" :label="c.name" :value="c.id" />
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
                <el-select v-model="form.subjectId" class="app-control-full" :placeholder="editingId ? '保持原值' : '请选择学科'">
                  <el-option v-if="editingId" label="保持原值" :value="0" />
                  <el-option v-for="s in subjectOptions" :key="s.id" :label="s.name" :value="s.id" />
                </el-select>
              </el-form-item>
              <div class="dialog-grid">
                <el-form-item label="开始时间">
                  <el-date-picker
                    v-model="form.startAt"
                    type="datetime"
                    value-format="YYYY-MM-DDTHH:mm:ssZ"
                    placeholder="请选择开始时间"
                    class="app-control-full"
                  />
                </el-form-item>
                <el-form-item label="结束时间">
                  <el-date-picker
                    v-model="form.endAt"
                    type="datetime"
                    value-format="YYYY-MM-DDTHH:mm:ssZ"
                    placeholder="请选择结束时间"
                    class="app-control-full"
                  />
                </el-form-item>
              </div>
              <el-form-item label="时长(分钟)">
                <el-input-number v-model="form.durationMinutes" :min="1" :max="600" />
                <p v-if="durationExceedsWindow" class="exam-dialog__hint exam-dialog__hint--danger">
                  {{ windowTruncationHint }}
                </p>
              </el-form-item>
              <el-form-item label="题目乱序">
                <el-switch v-model="form.shuffleQuestions" />
                <p class="exam-dialog__hint">开启后，题目顺序按学生生成；同一学生刷新后顺序保持不变。</p>
              </el-form-item>
              <el-form-item label="考试模式">
                <el-switch v-model="form.lockdownEnabled" />
                <p class="exam-dialog__hint">
                  系统会记录切屏、离开、复制粘贴等行为；浏览器无法阻止切换到其他应用或使用其他设备。
                </p>
              </el-form-item>
              <el-form-item v-if="form.lockdownEnabled" label="锁定选项">
                <div class="exam-dialog__lockdown-grid">
                  <div class="exam-dialog__lockdown-row">
                    <span>强制全屏</span>
                    <el-switch v-model="form.lockdownRequireFullscreen" />
                  </div>
                  <div class="exam-dialog__lockdown-row">
                    <span>禁止复制粘贴</span>
                    <el-switch v-model="form.lockdownBlockCopyPaste" />
                  </div>
                  <div class="exam-dialog__lockdown-row">
                    <span>显示水印</span>
                    <el-switch v-model="form.lockdownShowWatermark" />
                  </div>
                  <div class="exam-dialog__lockdown-row">
                    <span>允许换会话续考</span>
                    <el-switch v-model="form.lockdownAllowSessionChange" />
                  </div>
                  <div class="exam-dialog__lockdown-row">
                    <span>最大离开次数</span>
                    <el-input-number v-model="form.lockdownMaxLeaveCount" :min="0" :max="99" />
                  </div>
                  <div class="exam-dialog__lockdown-row">
                    <span>达到上限自动交卷</span>
                    <el-switch v-model="form.lockdownAutoSubmit" />
                  </div>
                </div>
                <p v-if="form.lockdownAutoSubmit && form.lockdownMaxLeaveCount === 0" class="exam-dialog__hint exam-dialog__hint--danger">
                  开启自动交卷前请先设置最大离开次数。
                </p>
              </el-form-item>
              <el-form-item label="成绩可见性">
                <el-select v-model="form.scoreVisibilityMode" class="app-control-full">
                  <el-option label="交卷后立即可见" :value="SCORE_VISIBILITY_MODE.IMMEDIATE" />
                  <el-option label="教师确认后可见" :value="SCORE_VISIBILITY_MODE.AFTER_TEACHER_CONFIRM" />
                  <el-option
                    v-if="isLegacyScoreMode"
                    :label="legacyScoreModeLabel"
                    :value="form.scoreVisibilityMode"
                    disabled
                  />
                </el-select>
                <p v-if="form.scoreVisibilityMode === SCORE_VISIBILITY_MODE.AFTER_TEACHER_CONFIRM" class="exam-dialog__hint">
                  学生交卷后不会立即看到成绩。
                </p>
                <p v-if="isLegacyScoreMode" class="exam-dialog__hint exam-dialog__hint--danger">
                  当前为历史配置「{{ legacyScoreModeLabel }}」，必须改选「交卷后立即可见」或「教师确认后可见」后才能保存。
                </p>
              </el-form-item>
            </el-form>
          </div>

          <div class="dialog-block">
            <div class="dialog-block__header">
              <div>
                <div class="dialog-block__title">题目配置</div>
                <p class="dialog-block__desc">从题库选题，并按作答顺序调整题目与分值。</p>
              </div>
              <div class="dialog-block__actions">
                <el-button plain @click="openQuestionPicker">从题库挑题</el-button>
              </div>
            </div>

            <div v-if="legacyInlineQuestions.length" class="legacy-inline-block">
              <el-alert
                v-for="item in legacyInlineQuestions"
                :key="item.localId"
                type="warning"
                :closable="false"
                show-icon
                :title="`该题不支持，请删除后从题库重新选择：${item.stem}`"
              >
                <el-button link type="danger" @click="removeLegacyInlineQuestion(item.localId)">删除该题</el-button>
              </el-alert>
            </div>

            <QuestionConfigList
              :items="configuredQuestions"
              @edit="editConfiguredQuestion"
              @remove="removeConfiguredQuestion"
              @reorder="handleConfiguredQuestionsReorder"
              @score-change="handleConfiguredQuestionScoreChange"
            />
          </div>
        </section>

        </div>
      </div>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button
          type="primary"
          :loading="submitting"
          :disabled="legacyInlineQuestions.length > 0 || isLegacyScoreMode"
          @click="submitForm"
        >保存考试</el-button>
      </template>
    </TaskEditorDialog>

    <QuestionEditorDialog
      v-model:visible="questionDialogVisible"
      :initial-question="currentEditorQuestion"
      :loading="questionSubmitting"
      :editing="Boolean(currentConfiguredQuestion)"
      submit-text="保存题库题"
      :show-asset-fields="true"
      :show-config-fields="false"
      @saved="submitConfiguredQuestion"
    />

    <QuestionPickerDialog
      v-model:visible="pickerVisible"
      validate-judge-format
      @confirm="applyPickedQuestions"
    />
</template>

<script setup lang="ts">
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { ACTION_COLUMN_WIDTHS } from '@/utils/actionColumnWidth';
import { inject } from 'vue';
import { indexWithPage } from '@/utils/tableIndex';
import AppMetaChip from '@/components/ui/AppMetaChip.vue';
import { ExamListKey } from '@/composables/useExamList';
import WorkbenchShell from './workbench/WorkbenchShell.vue';
import ActionButton from './workbench/ActionButton.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import TaskEditorDialog from './workbench/TaskEditorDialog.vue';
import AssignmentTargetSelector from './workbench/AssignmentTargetSelector.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import { actionButtonProps } from './workbench/taskActionStrategies';
const { ACTIVITY_STATUS, SCORE_VISIBILITY_MODE, QuestionConfigList, QuestionEditorDialog, QuestionPickerDialog, loading, submitting, copyingId, questionSubmitting, dialogVisible, pickerVisible, questionDialogVisible, editingId, rows, classOptions, classStudents, classStudentsLoading, classStudentsError, targetLocked, loadClassStudents, subjectOptions, configuredQuestions, planTotalScore, legacyInlineQuestions, form, currentConfiguredQuestion, currentEditorQuestion, isLegacyScoreMode, legacyScoreModeLabel, durationExceedsWindow, windowTruncationHint, fetchExams, openCreateDialog, openEditDialog, openQuestionPicker, applyPickedQuestions, handleConfiguredQuestionsReorder, handleConfiguredQuestionScoreChange, removeConfiguredQuestion, removeLegacyInlineQuestion, editConfiguredQuestion, submitConfiguredQuestion, submitForm, publishExam, closeExam, goResults, statusLabel, formatWindow, workbench, p } = inject(ExamListKey)!;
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
const clearListFilters = () => {
  p.setFilter('keyword', '');
  p.setFilter('status', undefined);
  p.setFilter('classId', undefined);
  p.setFilter('deadlineBucket', undefined);
  void p.onFilterChange();
};
const toneOf = (status: string): 'neutral' | 'success' | 'info' | 'warning' =>
  status === 'DRAFT' ? 'neutral' : status === 'PUBLISHED' ? 'success' : status === 'CLOSED' ? 'info' : 'warning';

const progressText = (row: { status: string; submissionCount: number | null }): string => {
  const count = row.submissionCount ?? 0;
  if (row.status === 'DRAFT') {
    return `答卷 ${count} · 待提交`;
  }
  if (row.status === 'PUBLISHED') {
    return count > 0 ? `答卷 ${count} · 可批改` : `答卷 ${count} · 待提交`;
  }
  if (row.status === 'CLOSED') {
    return `答卷 ${count} · 已关闭`;
  }
  return `答卷 ${count} · 待提交`;
};
</script>

<style scoped>
.workbench-cell__desc {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
  overflow: hidden;
}

.exams-console {
  color: var(--color-text-primary);
}

.console-hero {
  display: flex;
  flex-direction: column;
  gap: var(--space-5xl);
}

.console-hero__main {
  display: flex;
  flex-direction: column;
  gap: var(--space-5xl);
}

.console-breadcrumb {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}

.console-breadcrumb .is-current {
  color: var(--color-brand-teacher);
  font-weight: 700;
}

.console-title-row {
  display: flex;
  justify-content: space-between;
  gap: var(--space-5);
  align-items: flex-end;
}

.console-title-row p {
  margin: var(--space-2xl) 0 0;
  color: var(--color-text-muted);
  max-width: var(--size-720);
}

.console-actions {
  display: flex;
  gap: var(--space-3);
  flex-wrap: wrap;
}

.console-button {
  border: none;
  border-radius: var(--radius-xl);
  padding: var(--space-3) var(--space-5xl);
  font-size: var(--font-size-md);
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  cursor: pointer;
}

.console-button--secondary {
  background: var(--color-indigo-50);
  color: var(--color-slate-600);
}

.console-button--primary {
  background: linear-gradient(135deg, var(--color-brand-teacher), var(--color-brand-teacher-accent));
  color: var(--color-text-inverse);
  box-shadow: 0 16px 36px rgba(15, 118, 110, 0.24);
}

.context-strip {
  display: flex;
  justify-content: space-between;
  gap: var(--space-5);
  border: 1px solid var(--el-color-primary-light-9);
  background: linear-gradient(135deg, var(--color-info-soft), var(--color-teal-50) 55%, var(--color-bg-app));
  border-radius: var(--radius-xl);
  padding: var(--space-6xl) var(--space-6);
}

.context-strip__lead {
  display: flex;
  gap: var(--space-4);
  align-items: center;
}

.context-strip__badge {
  width: var(--size-56);
  height: var(--size-56);
  border-radius: var(--radius-xl);
  background: linear-gradient(135deg, var(--color-brand-teacher), var(--color-brand-teacher-accent));
  color: var(--color-text-inverse);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 16px 30px rgba(15, 118, 110, 0.24);
}

.context-strip__label {
  font-size: var(--font-size-sm);
  text-transform: uppercase;
  letter-spacing: var(--letter-spacing-caps);
  color: var(--color-brand-teacher);
  font-weight: 700;
}

.context-strip__value {
  margin-top: var(--space-1);
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-bold);
}

.context-strip__meta {
  margin-top: var(--space-md);
  color: var(--color-text-secondary);
}

.context-strip__stats {
  display: flex;
  gap: var(--space-3);
  flex-wrap: wrap;
  align-items: stretch;
}

.mini-stat {
  min-width: var(--size-120);
  border-radius: var(--radius-xl);
  padding: var(--space-4xl) var(--space-4);
  background: rgba(255, 255, 255, 0.76);
  border: 1px solid rgba(148, 163, 184, 0.18);
}

.mini-stat__label {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}

.mini-stat__value {
  display: block;
  margin-top: var(--space-2);
  font-size: var(--font-size-2xl);
}

.console-grid {
  display: flex;
  flex-direction: column;
  gap: var(--space-5xl);
}

.console-summaries {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-5xl);
}

.summary-card {
  border-radius: var(--radius-xl);
  padding: var(--space-6);
  color: var(--color-text-inverse);
  box-shadow: 0 18px 38px rgba(15, 23, 42, 0.09);
}

.summary-card--teal {
  background: linear-gradient(135deg, var(--color-brand-teacher), var(--color-brand-teacher-accent));
}

.summary-card--slate {
  background: linear-gradient(135deg, var(--color-text-primary), var(--color-slate-600));
}

.summary-card--line {
  background: linear-gradient(135deg, var(--color-info), var(--color-sky-400));
}

.summary-card__eyebrow {
  font-size: var(--font-size-sm);
  text-transform: uppercase;
  letter-spacing: var(--letter-spacing-caps);
  opacity: 0.82;
}

.summary-card__value {
  margin-top: var(--space-2xl);
  font-size: var(--font-size-3xl);
  font-weight: var(--font-weight-bold);
}

.summary-card__desc {
  margin-top: var(--space-2xl);
  font-size: var(--font-size-base);
  opacity: 0.78;
}

.toolbar-card__main {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-4);
  align-items: center;
}

.toolbar-card__dot {
  width: var(--size-6);
  height: var(--size-6);
  border-radius: var(--radius-pill);
  background: var(--color-brand-teacher-accent);
}

.table-card__header {
  display: flex;
  justify-content: space-between;
  gap: var(--space-4);
  align-items: flex-start;
  margin-bottom: var(--space-5xl);
}

.table-card__header h2 {
  margin: 0;}

.table-card__header p {
  margin: var(--space-2) 0 0;
  color: var(--color-text-muted);
}

.table-card__chips {
  display: flex;
  gap: var(--space-2xl);
  flex-wrap: wrap;
}

.table-chip {
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-pill);
  background: var(--color-brand-teacher-soft);
  color: var(--color-brand-teacher);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.exam-cell {
  display: flex;
  gap: var(--space-4);
  align-items: flex-start;
}

.exam-cell__icon {
  width: var(--size-50);
  height: var(--size-50);
  border-radius: var(--radius-xl);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.exam-cell__icon.is-draft {
  background: var(--color-bg-subtle);
  color: var(--color-text-secondary);
}

.exam-cell__icon.is-published {
  background: var(--color-status-active-soft);
  color: var(--color-brand-teacher);
}

.exam-cell__icon.is-closed {
  background: var(--color-info-soft);
  color: var(--color-info);
}

.exam-cell__body {
  min-width: 0;
}

.exam-cell__title-row {
  display: flex;
  gap: var(--space-2xl);
  align-items: center;
  flex-wrap: wrap;
}

.exam-cell__title {
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
}

.exam-cell__meta,
.timeline-cell {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.exam-cell__meta span {
  display: inline-flex;
  align-items: center;
  gap: var(--space-md);
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
}

.exam-cell__meta .material-symbols-outlined {
  font-size: var(--font-size-lg);
}

.exam-cell__desc {
  margin: var(--space-2xl) 0 0;
  color: var(--color-text-secondary);
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
}

.timeline-item {
  padding: var(--space-2xl) var(--space-3);
  border-radius: var(--radius-xl);
  background: var(--color-bg-app);
}

.timeline-item__label {
  display: block;
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
  margin-bottom: var(--space-md);
}

.timeline-item strong {
  color: var(--color-text-primary);
}

.submission-cell {
  padding: var(--space-4xl);
  border-radius: var(--radius-xl);
  background: linear-gradient(180deg, var(--color-bg-app), var(--color-bg-subtle));
  border: 1px solid var(--color-border);
}

.submission-cell__count {
  font-size: var(--font-size-3xl);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
}

.submission-cell__label {
  margin-top: var(--space-1);
  font-size: var(--font-size-sm);
  text-transform: uppercase;
  letter-spacing: var(--letter-spacing-caps);
  color: var(--color-brand-teacher);
  font-weight: 700;
}

.submission-cell__hint {
  margin-top: var(--space-2xl);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-caption);
}

.action-cell {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.exam-dialog__shell {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.dialog-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-5);
}

.dialog-main {
  display: flex;
  flex-direction: column;
  gap: var(--space-5xl);
}

.dialog-block {
  padding: var(--space-5xl);
}

.dialog-block__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--space-4);
  margin-bottom: var(--space-4xl);
}

.dialog-block {
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
}

.dialog-block__title {
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
  margin-bottom: 0;
}

.dialog-block__desc {
  margin: var(--space-md) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
}

.dialog-block__actions {
  display: flex;
  gap: var(--space-2xl);
  flex-wrap: wrap;
}

.exam-dialog__hint {
  margin: var(--space-md) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.exam-dialog__hint--danger {
  color: var(--color-red-700);
  font-weight: 600;
}

.legacy-inline-block {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
}

.dialog-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-3);
}

.exam-dialog__lockdown-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-2xl);
  width: 100%;
}

.exam-dialog__lockdown-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2xl);
  padding: var(--space-2) var(--space-2xl);
  border-radius: var(--radius-md);
  background: var(--color-bg-app);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
}

.exam-dialog__form :deep(.el-form-item) {
  margin-bottom: 0;
}

.exam-dialog__form :deep(.el-form-item + .el-form-item) {
  margin-top: var(--space-4xl);
}

.exam-dialog__form :deep(.el-form-item__label) {
  margin-bottom: var(--space-2);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.exam-dialog__form :deep(.el-input__wrapper),
.exam-dialog__form :deep(.el-select__wrapper),
.exam-dialog__form :deep(.el-textarea__inner),
.exam-dialog__form :deep(.el-input-number) {
  border-radius: var(--radius-md);
  box-shadow: 0 0 0 1px var(--color-border) inset;
  background: var(--color-bg-app);
}

@media (max-width: 1024px) {
  .console-summaries {
    grid-template-columns: 1fr;
  }

  .table-card__header,
  .context-strip,
  .console-title-row {
    flex-direction: column;
    align-items: stretch;
  }

  .toolbar-card__main {
    flex-wrap: wrap;
    align-items: center;
  }
}

@media (max-width: 768px) {
  .console-summaries,
  .dialog-grid {
    grid-template-columns: 1fr;
  }

  .context-strip__stats {
    width: 100%;
  }

  .mini-stat {
    flex: 1;
  }
}
</style>
