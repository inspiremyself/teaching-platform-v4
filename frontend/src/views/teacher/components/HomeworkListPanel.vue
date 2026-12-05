<template>
  <WorkbenchShell
    title="作业管理"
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
      <div class="workbench-toolbar__main">
        <div class="workbench-toolbar__search">
          <el-input
            :model-value="p.filters.value.keyword ?? ''"
            placeholder="搜索标题、班级或说明"
            clearable
            @input="onKeywordInput"
          />
        </div>
        <div class="workbench-toolbar__filters">
          <div class="workbench-filter">
            <label>状态</label>
            <el-select
              :model-value="p.filters.value.status ?? ''"
              clearable
              placeholder="全部状态"
              @change="onStatusChange"
            >
              <el-option label="草稿" :value="ACTIVITY_STATUS.DRAFT" />
              <el-option label="已发布" :value="ACTIVITY_STATUS.PUBLISHED" />
              <el-option label="已关闭" :value="ACTIVITY_STATUS.CLOSED" />
            </el-select>
          </div>
          <div class="workbench-filter">
            <label>班级</label>
            <el-select
              :model-value="p.filters.value.classId ?? ''"
              clearable
              placeholder="全部班级"
              @change="onClassIdChange"
            >
              <el-option v-for="option in workbench.classOptions.value" :key="option.id" :label="option.label" :value="option.id" />
            </el-select>
          </div>
          <div class="workbench-filter">
            <label>时效</label>
            <el-select
              :model-value="p.filters.value.deadlineBucket ?? 'ALL'"
              @change="onDeadlineBucketChange"
            >
              <el-option label="全部时效" value="ALL" />
              <el-option label="即将截止" value="UPCOMING" />
              <el-option label="已截止" value="OVERDUE" />
              <el-option label="未设置截止" value="UNDATED" />
            </el-select>
          </div>
        </div>
        <el-button link type="primary" @click="resetFilters">清空筛选</el-button>
      </div>
    </template>

    <div class="workbench-table-card" v-loading="loading">
      <div class="workbench-table-card__header">
        <div>
          <h2>作业清单</h2>
        </div>
      </div>
      <el-table
        :data="p.rows.value"
        empty-text="暂无作业"
        :header-cell-style="headerCellStyle"
        @sort-change="p.onSortChange"
      >
        <el-table-column prop="title" label="任务信息" min-width="340" sortable="custom">
          <template #default="{ row }">
            <div class="workbench-cell__title-row">
              <span class="workbench-cell__title">{{ row.title }}</span>
              <StatusPill :tone="toneOf(row.status)" :label="row.statusLabel" />
            </div>
            <div class="workbench-cell__meta">
              <span>{{ row.className }}</span>
              <span>{{ row.targetSummary }}</span>
              <span>{{ formatWindow(row.startAt, row.endAt) }}</span>
              <span v-if="row.raw.attachmentPath">{{ row.raw.attachmentPath }}</span>
            </div>
            <p class="workbench-cell__desc">{{ row.description || '暂无作业说明' }}</p>
          </template>
        </el-table-column>

        <el-table-column label="任务节奏" min-width="260">
          <template #default="{ row }">
            <div class="workbench-timeline">
              <div class="workbench-timeline__item"><span>开始</span><strong>{{ formatDateTime(row.startAt) }}</strong></div>
              <div class="workbench-timeline__item"><span>截止</span><strong>{{ formatDateTime(row.endAt) }}</strong></div>
              <div class="workbench-timeline__item"><span>状态</span><strong>{{ row.statusLabel }}</strong></div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="提交概览" width="200">
          <template #default="{ row }">
            <div class="workbench-submission">
              <div class="workbench-submission__count">{{ row.submissionCount ?? '—' }}</div>
              <div class="workbench-submission__label">已提交</div>
              <div class="workbench-submission__hint">
                {{ row.raw.gradedCount !== undefined ? `已批改 ${row.raw.gradedCount} / 待批改 ${row.raw.pendingCount ?? 0}` : '暂无统计' }}
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="260" fixed="right" align="right">
          <template #default="{ row }">
            <div class="workbench-actions">
              <ActionButton
                v-for="item in workbench.actionsOf(row)"
                :key="item.key"
                :label="item.label"
                :tone="item.tone"
                @click="item.handler(row)"
              />
            </div>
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
    </div>
    </WorkbenchShell>

    <TaskEditorDialog v-model="dialogVisible" title="作业配置">
      <div class="homework-dialog__shell">
        <header class="homework-dialog__header">
          <div>
            <p class="homework-dialog__eyebrow">作业管理台 / {{ editingId ? '配置调整' : '发布准备' }}</p>
            <h2>{{ editingId ? '编辑作业配置' : '新建作业' }}</h2>
            <p class="homework-dialog__desc">围绕班级、说明、附件和时间窗组织作业发布信息；题目按清单增量同步，已发布作业仅支持调整排序。</p>
          </div>
          <div class="homework-dialog__badges">
            <span class="homework-dialog__badge">{{ statusLabel(form.status) }}</span>
            <span class="homework-dialog__badge homework-dialog__badge--muted">{{ form.classId ? classOptions.find(item => item.id === form.classId)?.name || '已选班级' : '待选班级' }}</span>
          </div>
        </header>

        <section class="homework-dialog__summary-grid">
          <article class="homework-dialog__summary-card">
            <span class="homework-dialog__label">时间窗状态</span>
            <strong>{{ form.dueAt ? dueHint(form.dueAt) : '未设置截止时间' }}</strong>
            <p>开始时间与截止时间会直接影响学生侧可见与提交窗口。</p>
          </article>
          <article class="homework-dialog__summary-card">
            <span class="homework-dialog__label">发布说明</span>
            <strong>{{ editingId ? '更新既有作业' : '创建新作业条目' }}</strong>
            <p>标题与班级仍是当前保存动作的必填条件，原有校验保持不变。</p>
          </article>
        </section>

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
                  <span class="homework-dialog__badge homework-dialog__badge--muted">计划满分 {{ planTotalScore }} 分</span>
                </div>
                <p class="homework-dialog__group-desc">
                  统一复用题库选题、题目配置清单与共享编辑器。{{ editingId ? '保存时按清单增量同步：新增、修改与删除都会落到当前作业。' : '创建作业后会按当前清单写入题目。' }}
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

        <footer class="homework-dialog__footer">
          <div class="homework-dialog__footer-note">题目按清单增量同步；已发布作业仅支持调整排序，已关闭作业不可再修改题目。</div>
          <div class="homework-dialog__footer-actions">
            <el-button @click="dialogVisible = false">取消</el-button>
            <el-button type="primary" :loading="submitting" @click="submitForm">{{ editingId ? '保存作业' : '创建作业' }}</el-button>
          </div>
        </footer>
      </div>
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
import { inject } from 'vue';
import { HomeworksKey } from '@/composables/useHomeworks';
import WorkbenchShell from './workbench/WorkbenchShell.vue';
import ActionButton from './workbench/ActionButton.vue';
import StatusPill from './workbench/StatusPill.vue';
import TaskEditorDialog from './workbench/TaskEditorDialog.vue';
import AssignmentTargetSelector from './workbench/AssignmentTargetSelector.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { formatDateTime } from '@/utils/format';
const { ACTIVITY_STATUS, SCORE_VISIBILITY_MODE, QuestionConfigList, QuestionEditorDialog, QuestionPickerDialog, loading, submitting, questionSubmitting, detailLoading, dialogVisible, pickerVisible, questionDialogVisible, editingId, originalStatus, rows, classOptions, classStudents, classStudentsLoading, classStudentsError, targetLocked, loadClassStudents, subjectOptions, configuredQuestions, planTotalScore, saveToQuestionBank, form, editingSubmissionCount, currentConfiguredQuestion, questionContentLocked, questionReorderLocked, questionLockHint, currentEditorQuestion, questionDialogDescription, questionDialogSubmitText, resetFilters, openCreateDialog, openEditDialog, openQuestionPicker, openInlineQuestionEditor, applyPickedQuestions, handleConfiguredQuestionsReorder, handleConfiguredQuestionScoreChange, removeConfiguredQuestion, editConfiguredQuestion, submitConfiguredQuestion, copyConfiguredQuestionToBank, submitForm, toggleStatus, releaseScores, goSubmissions, statusLabel, dueHint, workbench, p } = inject(HomeworksKey)!;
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
const toneOf = (status: string): 'draft' | 'published' | 'closed' | 'warning' =>
  status === 'DRAFT' ? 'draft' : status === 'PUBLISHED' ? 'published' : status === 'CLOSED' ? 'closed' : 'warning';
const headerCellStyle = () => ({ background: '#f8fafc', color: '#475569', fontWeight: 700 });
const formatWindow = (start?: string | null, end?: string | null) =>
  start && end ? `${formatDateTime(start)} - ${formatDateTime(end)}` : '未设置';
</script>

<style scoped>
.homeworks-page {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.homeworks-hero {
  position: relative;
  overflow: hidden;
  border-radius: 16px;
  padding: 30px 32px;
  background: radial-gradient(circle at top right, rgba(96, 165, 250, 0.22), transparent 28%),
    linear-gradient(135deg, var(--color-text-primary), var(--color-info) 58%, var(--color-brand-student-accent));
  box-shadow: 0 20px 50px rgba(30, 64, 175, 0.22);
}

.homeworks-hero__content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 22px;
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
  gap: 18px;
}

.homeworks-hero__heading h1 {
  margin: 0;
  color: var(--color-text-inverse);
}

.homeworks-hero__heading p {
  max-width: 720px;
  margin: 10px 0 0;
  font-size: var(--font-size-lg);
  line-height: var(--line-height-body);
  color: rgba(219, 234, 254, 0.88);
}

.homeworks-context-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.context-item {
  display: flex;
  gap: 14px;
  padding: 16px 18px;
  border-radius: 16px;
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
  margin: 6px 0 0;
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
  color: rgba(219, 234, 254, 0.8);
}

.summary-card {
  padding: 24px;
  border-radius: 16px;
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.08);
}

.summary-card--primary {
  display: flex;
  gap: 16px;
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
  width: 54px;
  height: 54px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.18);
  color: var(--color-text-inverse);
  flex-shrink: 0;
}

.summary-card__icon--green {
  background: rgba(220, 252, 231, 0.9);
  color: #15803d;
}

.summary-card__icon--amber {
  background: rgba(254, 243, 199, 0.9);
  color: #b45309;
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
  margin-top: 8px;
  font-size: var(--font-size-3xl);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
}

.summary-card__value--small {
  font-size: var(--font-size-2xl);
}

.summary-card__desc {
  margin-top: 8px;
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
  color: var(--color-text-muted);
}

.summary-card__desc--spaced {
  margin-top: 18px;
}

.summary-card__header-line {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
}

.summary-chip {
  display: inline-flex;
  align-items: center;
  padding: 6px 12px;
  border-radius: 999px;
  background: #dbeafe;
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

.toolbar-search {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex: 0 0 260px;
  width: 260px;
  min-width: 0;
  box-sizing: border-box;
  padding: 0 var(--space-3);
  min-height: var(--space-7);
  border-radius: var(--radius-lg);
  background: var(--color-bg-app);
  border: 1px solid var(--color-border);
}

.toolbar-search .material-symbols-outlined {
  color: var(--color-text-muted);
}

.toolbar-search :deep(.el-input__wrapper) {
  box-shadow: none;
  background: transparent;
}

.toolbar-filters {
  display: flex;
  flex: 0 1 auto;
  gap: var(--space-3);
  flex-wrap: nowrap;
}

.toolbar-filters :deep(.el-select) {
  width: 140px;
}

.homeworks-console {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.homeworks-console__header h2 {
  margin: 0;
  color: var(--color-text-primary);
}

.homeworks-console__header p {
  margin: 8px 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-md);
}

.homework-list-shell {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.homework-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 200px;
  gap: 16px;
  padding: 24px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(226, 232, 240, 0.9);
  box-shadow: 0 18px 34px rgba(15, 23, 42, 0.05);
}

.homework-row__primary {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.homework-row__title-line {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: flex-start;
}

.homework-row__title-line h3 {
  margin: 0;
  color: var(--color-text-primary);
}

.homework-row__title-line p {
  margin: 8px 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-md);
  line-height: var(--line-height-body);
}

.homework-row__meta-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.homework-row__meta-grid > div {
  padding: 14px 16px;
  border-radius: 16px;
  background: var(--color-bg-app);
  border: 1px solid var(--color-border);
}

.homework-row__label {
  display: block;
  margin-bottom: 6px;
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
  gap: 10px;
}

.homework-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 999px;
  background: #dbeafe;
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
  gap: 10px;
}

.homework-row__actions .el-button {
  width: 100%;
  margin-left: 0;
}

.homework-dialog :deep(.el-dialog) {
  border-radius: 16px;
  overflow: hidden;
}

.homework-dialog :deep(.el-dialog__header) {
  display: none;
}

.homework-dialog :deep(.el-dialog__body) {
  padding: 0;
}

.homework-dialog__shell {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 24px;
  background: linear-gradient(180deg, var(--color-surface), var(--color-bg-app));
}

.homework-dialog__header,
.homework-dialog__summary-card,
.homework-dialog__group,
.homework-dialog__footer {
  border: 1px solid var(--color-border);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.96);
}

.homework-dialog__header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 22px;
  background: linear-gradient(135deg, rgba(29, 78, 216, 0.08), rgba(239, 246, 255, 0.96));
}

.homework-dialog__eyebrow,
.homework-dialog__label {
  color: var(--color-info);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
}

.homework-dialog__header h2 {
  margin: 8px 0 0;
  color: var(--color-text-primary);}

.homework-dialog__desc {
  margin: 8px 0 0;
  max-width: 560px;
  color: var(--color-text-secondary);
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
}

.homework-dialog__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: flex-end;
  gap: 8px;
}

.homework-dialog__badge {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  padding: 0 12px;
  border-radius: 999px;
  background: #dbeafe;
  color: var(--color-info);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
}

.homework-dialog__badge--muted {
  background: var(--color-bg-subtle);
  color: var(--color-text-secondary);
}

.homework-dialog__summary-grid,
.homework-dialog__grid--2col,
.homework-dialog__grid--3col {
  display: grid;
  gap: 14px;
}

.homework-dialog__summary-grid,
.homework-dialog__grid--2col {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.homework-dialog__grid--3col {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.homework-dialog__summary-card,
.homework-dialog__group {
  padding: 18px;
}

.homework-dialog__summary-card strong {
  display: block;
  margin-top: 8px;
  color: var(--color-text-primary);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
}

.homework-dialog__summary-card p {
  margin: 8px 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.homework-dialog__form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.homework-dialog__group-title {
  margin-bottom: 14px;
  color: var(--color-text-primary);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
}

.homework-dialog__group-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 14px;
}

.homework-dialog__group-head .homework-dialog__group-title {
  margin-bottom: 6px;
}

.homework-dialog__group-desc {
  margin: 0;
  max-width: 560px;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.homework-dialog__group-lock {
  margin: 6px 0 0;
  color: #b45309;
  font-size: var(--font-size-sm);
  font-weight: 700;
  line-height: var(--line-height-body);
}

.homework-dialog__group-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}

.homework-dialog__form :deep(.el-form-item) {
  margin-bottom: 0;
}

.homework-dialog__form :deep(.el-form-item__label) {
  margin-bottom: 8px;
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.homework-dialog__form :deep(.el-input__wrapper),
.homework-dialog__form :deep(.el-select__wrapper),
.homework-dialog__form :deep(.el-textarea__inner) {
  border-radius: 16px;
  box-shadow: 0 0 0 1px var(--color-border) inset;
  background: var(--color-bg-app);
}

.homework-dialog__footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 16px 18px;
}

.homework-dialog__footer-note {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.homework-dialog__footer-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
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

  .toolbar-card__main,
  .toolbar-filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
  }
}

@media (max-width: 900px) {
  .homeworks-hero,
  .summary-card,
  .homework-row {
    padding: 20px;
    border-radius: 16px;
  }

  .homeworks-hero__heading,
  .homework-row__title-line,
  .homework-row__actions {
    display: flex;
    flex-direction: column;
    align-items: stretch;
  }

  .toolbar-card__main,
  .toolbar-filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
  }

  .homeworks-context-strip,
  .homework-row__meta-grid {
    grid-template-columns: 1fr;
  }

  .homework-dialog__header,
  .homework-dialog__footer {
    flex-direction: column;
    align-items: stretch;
  }

  .homework-dialog__badges {
    justify-content: flex-start;
  }

  .homework-dialog__summary-grid,
  .homework-dialog__grid--2col,
  .homework-dialog__grid--3col {
    grid-template-columns: 1fr;
  }
}
</style>
