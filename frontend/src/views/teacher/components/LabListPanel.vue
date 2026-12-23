<template>
  <WorkbenchShell
    title="实验"
    description="按班级维护实验、题项与发布状态。"
    sticky-header
  >
    <template #actions>
      <ActionButton label="新建实验" tone="primary" @click="openCreateDialog" />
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
            placeholder="搜索标题、要求、内容或班级"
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
            <h2>实验台账</h2>
          </div>
        </div>
      </template>
      <el-table
        :data="p.rows.value"
        :empty-text="emptyDescription('noData', '实验')"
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
            <div class="workbench-cell__meta">{{ row.itemCount ?? 0 }} 题</div>
          </template>
        </el-table-column>

        <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.labList" align="left" fixed="right">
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

     <section class="labs-guidance-strip">
       <article class="side-card side-card--visual">
         <div class="side-card__header">
           <span class="material-symbols-outlined">account_tree</span>
           <strong>发布前核对</strong>
         </div>
           <p>先核对班级、步骤和状态，再进入后续动作。</p>
       </article>
     </section>

    <TaskEditorDialog v-model="createDialogVisible" :title="editingId ? '编辑实验' : '新建实验'">
      <el-form label-position="top">
        <el-form-item label="实验名称" required>
          <el-input v-model="createForm.title" maxlength="100" show-word-limit />
        </el-form-item>
        <el-form-item label="所属班级" required>
          <el-select v-model="createForm.classId" class="app-control-full" placeholder="请选择班级">
            <el-option v-for="item in classOptions" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <AssignmentTargetSelector
          :class-id="createForm.classId ?? null"
          :target-type="createForm.targetType"
          :student-ids="createForm.studentIds"
          :students="classStudents"
          :disabled="targetLocked"
          :loading="classStudentsLoading"
          :error="classStudentsError"
          @update:target-type="value => createForm.targetType = value"
          @update:student-ids="value => createForm.studentIds = value"
          @retry="loadClassStudents(createForm.classId)"
        />
        <el-form-item label="学科" :required="!editingId">
          <el-select v-model="createForm.subjectId" class="app-control-full" :placeholder="editingId ? '保持原值' : '请选择学科'">
            <el-option v-if="editingId" label="保持原值" :value="0" />
            <el-option v-for="item in subjectOptions" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="实验类型" required>
          <el-select v-model="createForm.experimentType" class="app-control-full">
            <el-option v-for="item in experimentTypeOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="实验要求">
          <el-input v-model="createForm.description" type="textarea" :rows="4" maxlength="800" show-word-limit />
        </el-form-item>
        <el-form-item label="实验内容">
          <el-input v-model="createForm.experimentContent" type="textarea" :rows="5" maxlength="1500" show-word-limit />
        </el-form-item>
        <el-form-item label="实验指导">
          <div class="lab-guidance-form">
            <div class="lab-guidance-form__meta">
              <strong>{{ createForm.materialFileName || '未上传实验指导' }}</strong>
              <span>{{ createForm.materialId ? '已绑定资料记录' : '上传后将自动绑定到当前实验' }}</span>
            </div>
            <div class="lab-guidance-form__actions">
              <el-upload
                :show-file-list="false"
                :auto-upload="false"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.zip,.rar,.7z,.txt,.md"
                :on-change="handleGuidanceSelected"
              >
                <el-button :loading="uploadingGuidance">{{ createForm.materialId ? '替换实验指导' : '上传实验指导' }}</el-button>
              </el-upload>
              <el-button link type="primary" v-if="createForm.materialId" @click="clearGuidance">清空</el-button>
            </div>
          </div>
        </el-form-item>
        <el-form-item label="发布状态">
          <el-select v-model="createForm.status" class="app-control-full">
            <el-option label="草稿" :value="ACTIVITY_STATUS.DRAFT" />
            <el-option label="已发布" :value="ACTIVITY_STATUS.PUBLISHED" />
            <el-option label="已关闭" :value="ACTIVITY_STATUS.CLOSED" />
          </el-select>
        </el-form-item>
        <el-form-item label="实验小结">
          <el-switch
            v-model="createForm.summaryRequired"
            inline-prompt
            active-text="必填"
            inactive-text="选填"
          />
        </el-form-item>
        <el-form-item label="开始时间">
          <el-date-picker
            v-model="createForm.startAt"
            type="datetime"
            value-format="YYYY-MM-DDTHH:mm:ssZ"
            clearable
            placeholder="留空表示不限开始时间"
            class="app-control-full"
          />
        </el-form-item>
        <el-form-item label="结束时间">
          <el-date-picker
            v-model="createForm.dueAt"
            type="datetime"
            value-format="YYYY-MM-DDTHH:mm:ssZ"
            clearable
            placeholder="留空表示不限截止时间"
            class="app-control-full"
          />
        </el-form-item>
        <el-form-item label="成绩可见">
          <el-select v-model="createForm.scoreVisibilityMode" class="app-control-full">
            <el-option label="即时出分" :value="SCORE_VISIBILITY_MODE.IMMEDIATE" />
            <el-option label="教师确认后可见" :value="SCORE_VISIBILITY_MODE.AFTER_TEACHER_CONFIRM" />
            <el-option label="截止后可见" :value="SCORE_VISIBILITY_MODE.AFTER_DEADLINE" />
            <el-option label="教师手动发布" :value="SCORE_VISIBILITY_MODE.MANUAL_RELEASE" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitCreate">保存</el-button>
      </template>
    </TaskEditorDialog>
</template>

<script setup lang="ts">
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { ACTION_COLUMN_WIDTHS } from '@/utils/actionColumnWidth';
import { inject } from 'vue';
import { indexWithPage } from '@/utils/tableIndex';
import { LabsKey } from '@/composables/useLabs';
import WorkbenchShell from './workbench/WorkbenchShell.vue';
import ActionButton from './workbench/ActionButton.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import TaskEditorDialog from './workbench/TaskEditorDialog.vue';
import AssignmentTargetSelector from './workbench/AssignmentTargetSelector.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import { actionButtonProps } from './workbench/taskActionStrategies';
const { ACTIVITY_STATUS, SCORE_VISIBILITY_MODE, loading, submitting, copyingId, createDialogVisible, editingId, classOptions, classStudents, classStudentsLoading, classStudentsError, targetLocked, loadClassStudents, subjectOptions, uploadingGuidance, experimentTypeOptions, createForm, resetFilters, openCreateDialog, openEditDialog, handleGuidanceSelected, clearGuidance, submitCreate, goSteps, goResult, goBlankRegrade, toggleStatus, statusLabel, workbench, p } = inject(LabsKey)!;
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

.lab-list__update {
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
}

.lab-row__subcopy {
  color: var(--color-text-placeholder);
}

.lab-guidance-form {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  width: 100%;
  padding: var(--space-2xl) var(--space-3);
  border: 1px dashed var(--color-border-soft);
  border-radius: var(--radius-lg);
  background: var(--color-bg-app);
}

.lab-guidance-form__meta {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
}

.lab-guidance-form__meta strong {
  color: var(--color-text-primary);
  font-size: var(--font-size-base);
}

.lab-guidance-form__meta span {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.lab-guidance-form__actions {
  display: flex;
  align-items: center;
  gap: var(--space-2xl);
}

@media (max-width: 1024px) {
  .lab-guidance-form {
    flex-direction: column;
    align-items: flex-start;
  }
}
.labs-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xl);
}

.labs-header,
.labs-console,
.side-card,
.summary-card {
  border: 1px solid var(--color-border-soft);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.04);
}

.labs-header {
  padding: var(--space-3) var(--space-4xl) var(--space-2xl);
  background: linear-gradient(180deg, rgba(236, 254, 255, 0.72), rgba(255, 255, 255, 0.98));
}

.labs-header__top {
  display: flex;
  justify-content: space-between;
  gap: var(--space-2xl);
  align-items: flex-start;
}

.labs-header__eyebrow {
  margin-bottom: var(--space-2xs);
  color: var(--color-brand-teacher);
  font-size: var(--font-size-xs);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
}

.labs-header p {
  margin: var(--space-2xs) 0 0;
  max-width: var(--size-520);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-heading);
}

.labs-header__actions {
  display: flex;
  gap: var(--space-md);
  flex-wrap: wrap;
}

.labs-header__meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-md);
  margin-top: var(--space-2);
}

.labs-header__meta-item,
.summary-chip,
.labs-console__hint {
  display: inline-flex;
  align-items: center;
  min-height: var(--size-22);
  padding: 0 var(--space-2);
  border-radius: var(--radius-pill);
  background: var(--color-bg-app);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  font-weight: 700;
}

.labs-header__meta-item strong {
  margin-right: var(--space-1);
  color: var(--color-text-primary);
}

.labs-header__meta-item--accent {
  background: var(--color-brand-teacher-soft);
  color: var(--color-brand-teacher);
}

.labs-console__header h2 {
  font-family: 'DM Sans', sans-serif;
}

.labs-console__header p,
.side-card p {
  margin: var(--space-2xs) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  line-height: var(--line-height-heading);
}

.labs-summary-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--space-2);
}

.summary-card {
  padding: var(--space-2xl) var(--space-3);
}

.summary-card__icon {
  width: var(--size-28);
  height: var(--size-28);
  display: grid;
  place-items: center;
  border-radius: var(--radius-md);
  background: rgba(255, 255, 255, 0.18);
}

.summary-card--primary {
  background: linear-gradient(135deg, var(--color-brand-teacher), var(--color-brand-teacher-accent));
  color: var(--color-text-inverse);
  border: none;
}

.summary-card--primary .summary-card__label,
.summary-card--primary .summary-card__desc {
  color: rgba(255, 255, 255, 0.82);
}

.summary-card--light .summary-card__icon,
.summary-card--accent .summary-chip {
  background: var(--color-brand-teacher-soft);
  color: var(--color-brand-teacher);
}

.summary-card__icon--amber {
  background: var(--color-warning-soft);
  color: var(--color-amber-600);
}

.summary-card__icon--teal {
  background: var(--color-brand-teacher-soft);
  color: var(--color-brand-teacher);
}

.summary-card__icon--violet {
  background: var(--color-brand-admin-soft);
  color: var(--color-brand-admin);
}

.summary-card__label {
  margin-top: var(--space-md);
  font-size: var(--font-size-xs);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
  color: var(--color-text-muted);
}

.summary-card__value {
  margin-top: var(--space-2xs);
  font-size: var(--font-size-xl);
  font-weight: 700;
  color: inherit;
}

.summary-card__value--small {
  font-size: var(--font-size-lg);
}

.summary-card__desc {
  margin-top: var(--space-2xs);
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  line-height: var(--line-height-heading);
}

.summary-card__desc--spaced {
  margin-top: var(--space-md);
}

.summary-card__header-line {
  display: flex;
  justify-content: space-between;
  gap: var(--space-2xl);
  align-items: flex-start;
}

.toolbar-card__main {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  align-items: center;
}

.toolbar-divider {
  width: var(--size-1);
  height: var(--size-14);
  background: var(--color-border-soft);
}

.labs-console {
  padding: var(--space-2xl) var(--space-3) var(--space-3);
}

.labs-console__header {
  display: flex;
  justify-content: space-between;
  gap: var(--space-2);
  align-items: flex-end;
  margin-bottom: var(--space-2);
}

.labs-console__header h2 {
  margin: 0;
  color: var(--color-text-primary);}

.labs-console__hint {
  text-align: right;
}

.labs-table-shell {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.lab-row {
  display: grid;
  grid-template-columns: minmax(0, 2.4fr) 0.9fr 1.15fr var(--size-248);
  gap: var(--space-2xl);
  align-items: center;
  padding: var(--space-2xl) var(--space-3);
  border: 1px solid var(--color-border-soft);
  border-radius: var(--radius-lg);
  background: linear-gradient(180deg, var(--color-surface), var(--color-blue-50));
}

.lab-row__identity {
  display: flex;
  gap: var(--space-2xl);
  align-items: flex-start;
}

.lab-row__title-line {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-md);
  align-items: center;
}

.lab-row__meta-chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-sm);
  margin-top: var(--space-1);
}

.lab-row h3 {
  margin: 0;
  color: var(--color-text-primary);}

.lab-row p {
  margin: var(--space-xs) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
  line-height: var(--line-height-heading);
}

.lab-class-chip {
  padding: var(--space-2xs) var(--space-lg);
  border-radius: var(--radius-pill);
  background: var(--color-bg-subtle);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  font-weight: 600;
}

.lab-row__type,
.lab-row__status {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.meta-label {
  color: var(--color-text-placeholder);
  font-size: var(--font-size-sm);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
}

.lab-row__type strong {
  color: var(--color-text-primary);
  font-size: var(--font-size-lg);
}

.lab-row__type small,
.lab-row__status small {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-heading);
}

.status-dot {
  width: var(--size-6);
  height: var(--size-6);
  border-radius: var(--radius-pill);
}

.status-dot--success {
  background: var(--color-success);
}

.status-dot--warning {
  background: var(--color-warning);
}

.status-dot--muted {
  background: var(--color-text-placeholder);
}

.lab-row__actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  padding-right: var(--space-2);
}

.lab-row__actions-grid {
  display: grid;
  width: var(--size-228);
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4) var(--space-4);
}

.lab-row__actions-grid :deep(.el-button) {
  width: 100%;
  height: var(--control-height-row);
  min-width: 0;
  margin-left: 0;
}

.lab-row__toggle-action,
.lab-row .lab-row__toggle-action {
  min-width: 0;
}

.labs-guidance-strip {
  display: grid;
  grid-template-columns: 1fr;
}

.side-card {
  padding: var(--space-2) var(--space-2xl);
}

.side-card__header {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  color: var(--color-text-primary);
}

.side-card__header .material-symbols-outlined {
  color: var(--color-brand-teacher);
}

@media (max-width: 1280px) {
  .labs-summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .lab-row {
    grid-template-columns: minmax(0, 1.8fr) 0.9fr 1fr var(--size-228);
  }

  .lab-row__status,
  .lab-row__actions {
    grid-column: span 1;
  }
}

@media (max-width: 1024px) {
  .labs-summary-grid,
  .lab-row {
    grid-template-columns: 1fr;
  }

  .labs-header__top,
  .labs-console__header {
    flex-direction: column;
    align-items: flex-start;
  }

  .toolbar-card__main {
    flex-wrap: wrap;
    align-items: center;
  }

  .lab-row__actions,
  .lab-row__actions-grid {
    align-items: flex-start;
    justify-content: flex-start;
  }

  .lab-row__actions-grid {
    width: var(--size-228);
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
