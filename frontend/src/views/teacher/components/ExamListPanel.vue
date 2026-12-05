<template>
  <WorkbenchShell
    title="考试管理"
    description="围绕发布、进行、收卷和批改入口维护考试闭环。"
    sticky-header
  >
    <template #actions>
      <ActionButton label="刷新" tone="ghost" size="roomy" :disabled="loading" @click="fetchExams" />
      <ActionButton label="新建考试" tone="primary" size="roomy" @click="openCreateDialog" />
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
            placeholder="搜索标题、班级或描述"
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
        <el-button link type="primary" @click="clearListFilters">清空筛选</el-button>
      </div>
    </template>

    <div class="workbench-table-card">
      <div class="workbench-table-card__header">
        <div>
          <h2>考试清单</h2>
        </div>
      </div>
      <el-table
        :data="p.rows.value"
        v-loading="loading"
        empty-text="暂无考试"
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
              <span v-if="row.itemCount !== null">{{ row.itemCount }} 题</span>
            </div>
            <p class="workbench-cell__desc">{{ row.description || '暂无说明' }}</p>
          </template>
        </el-table-column>

        <el-table-column label="任务节奏" min-width="260">
          <template #default="{ row }">
            <div class="workbench-timeline">
              <div class="workbench-timeline__item"><span>开始</span><strong>{{ formatDateTime(row.startAt, { fallback: '未设置' }) }}</strong></div>
              <div class="workbench-timeline__item"><span>结束</span><strong>{{ formatDateTime(row.endAt, { fallback: '未设置' }) }}</strong></div>
              <div class="workbench-timeline__item"><span>时长</span><strong>{{ row.raw.durationMinutes }} 分钟</strong></div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="提交概览" width="200">
          <template #default="{ row }">
            <div class="workbench-submission">
              <div class="workbench-submission__count">{{ row.submissionCount ?? '—' }}</div>
              <div class="workbench-submission__label">已提交答卷</div>
              <div class="workbench-submission__hint">{{ submissionHint(row.raw) }}</div>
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
                size="roomy"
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

    <TaskEditorDialog v-model="dialogVisible" title="考试配置">
      <div class="exam-dialog__shell">
        <header class="exam-dialog__header">
          <div>
            <p class="exam-dialog__eyebrow">考试管理工作台 / {{ editingId ? '考试维护' : '考试创建' }}</p>
            <h2>{{ editingId ? '编辑考试配置' : '创建考试' }}</h2>
            <p class="exam-dialog__desc">在同一工作面板中完成考试基础信息、时间窗与题目池编排，保留现有真实考试接口和组卷行为。</p>
          </div>
          <div class="exam-dialog__badges">
            <span class="exam-dialog__badge">{{ form.classId ? classOptions.find(c => c.id === form.classId)?.name || '已选班级' : '待选班级' }}</span>
            <span class="exam-dialog__badge exam-dialog__badge--muted">{{ configuredQuestions.length }} 题</span>
            <span class="exam-dialog__badge exam-dialog__badge--muted">计划满分 {{ planTotalScore }} 分</span>
          </div>
        </header>

        <section class="exam-dialog__summary-grid">
          <article class="exam-dialog__summary-card">
            <span class="exam-dialog__label">考试窗口</span>
            <strong>{{ formatWindow(form.startAt, form.endAt) }}</strong>
            <p>开始时间、结束时间与考试时长共同决定学生侧作答区间。</p>
          </article>
          <article class="exam-dialog__summary-card">
            <span class="exam-dialog__label">组卷状态</span>
            <strong>{{ configuredQuestions.length ? `已选 ${configuredQuestions.length} 题 / 计划满分 ${planTotalScore} 分` : '尚未选择试题' }}</strong>
            <p>复用共享题目配置组件完成选题、排序与分值微调，保存时仍按考试既有题目引用结构提交。</p>
          </article>
        </section>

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
                <p class="dialog-block__desc">通过共享选题弹窗从题库带入题目，再在当前考试壳中调整顺序与分值。</p>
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

        <aside class="dialog-side">
          <section class="selection-panel">
            <div class="selection-panel__header">
              <div>
                <div class="selection-panel__title">已选题目</div>
                <p>考试题目全部来自题库；这里复用共享题目配置清单管理真实组卷顺序与分值。</p>
              </div>
              <span class="selection-panel__badge">{{ configuredQuestions.length }} 题</span>
            </div>
            <div v-if="configuredQuestions.length" class="selection-list">
              <article v-for="row in configuredQuestions" :key="row.localId" class="selection-card">
                <div class="selection-card__stem">{{ row.stem }}</div>
                <div class="selection-card__controls">
                  <div>
                    <label>题型</label>
                    <strong>{{ row.questionType }}</strong>
                  </div>
                  <div>
                    <label>当前分值</label>
                    <strong>{{ row.score }} 分</strong>
                  </div>
                </div>
              </article>
            </div>
            <AppEmptyState v-else description="请先在左侧题目池中选择试题" />
          </section>
        </aside>
      </div>
        <footer class="exam-dialog__footer">
          <div class="exam-dialog__footer-note">保留创建 / 编辑考试、题目选择、排序与分值保存逻辑，仅强化教师台工作面板样式与信息层级。</div>
          <div class="exam-dialog__footer-actions">
            <el-button @click="dialogVisible = false">取消</el-button>
            <el-button
              type="primary"
              :loading="submitting"
              :disabled="legacyInlineQuestions.length > 0 || isLegacyScoreMode"
              @click="submitForm"
            >保存考试</el-button>
          </div>
        </footer>
      </div>
    </TaskEditorDialog>

    <QuestionEditorDialog
      v-model:visible="questionDialogVisible"
      :initial-question="currentEditorQuestion"
      :loading="questionSubmitting"
      :editing="Boolean(currentConfiguredQuestion)"
      description="在考试壳中直接复用共享题目编辑器维护题库题资产；保存后会同步到当前考试配置清单。"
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
import { inject } from 'vue';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import { ExamListKey } from '@/composables/useExamList';
import WorkbenchShell from './workbench/WorkbenchShell.vue';
import ActionButton from './workbench/ActionButton.vue';
import StatusPill from './workbench/StatusPill.vue';
import TaskEditorDialog from './workbench/TaskEditorDialog.vue';
import AssignmentTargetSelector from './workbench/AssignmentTargetSelector.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { formatDateTime } from '@/utils/format';
const { ACTIVITY_STATUS, SCORE_VISIBILITY_MODE, QuestionConfigList, QuestionEditorDialog, QuestionPickerDialog, loading, submitting, questionSubmitting, dialogVisible, pickerVisible, questionDialogVisible, editingId, rows, classOptions, classStudents, classStudentsLoading, classStudentsError, targetLocked, loadClassStudents, subjectOptions, configuredQuestions, planTotalScore, legacyInlineQuestions, form, headerCellStyle, currentConfiguredQuestion, currentEditorQuestion, isLegacyScoreMode, legacyScoreModeLabel, durationExceedsWindow, windowTruncationHint, fetchExams, openCreateDialog, openEditDialog, openQuestionPicker, applyPickedQuestions, handleConfiguredQuestionsReorder, handleConfiguredQuestionScoreChange, removeConfiguredQuestion, removeLegacyInlineQuestion, editConfiguredQuestion, submitConfiguredQuestion, submitForm, publishExam, closeExam, goResults, statusLabel, formatWindow, submissionHint, workbench, p } = inject(ExamListKey)!;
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
const toneOf = (status: string): 'draft' | 'published' | 'closed' | 'warning' =>
  status === 'DRAFT' ? 'draft' : status === 'PUBLISHED' ? 'published' : status === 'CLOSED' ? 'closed' : 'warning';
</script>

<style scoped>
.exams-console {
  color: var(--color-text-primary);
}

.console-hero {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.console-hero__main {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.console-breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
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
  gap: 20px;
  align-items: flex-end;
}

.console-title-row h1 {
  margin: 0;}

.console-title-row p {
  margin: 10px 0 0;
  color: var(--color-text-muted);
  max-width: 720px;
}

.console-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.console-button {
  border: none;
  border-radius: 16px;
  padding: 12px 18px;
  font-size: var(--font-size-md);
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.console-button--secondary {
  background: #eef2ff;
  color: #334155;
}

.console-button--primary {
  background: linear-gradient(135deg, var(--color-brand-teacher), var(--color-brand-teacher-accent));
  color: var(--color-text-inverse);
  box-shadow: 0 16px 36px rgba(15, 118, 110, 0.24);
}

.context-strip {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  border: 1px solid #dbeafe;
  background: linear-gradient(135deg, var(--color-info-soft), #ecfeff 55%, var(--color-bg-app));
  border-radius: 16px;
  padding: 22px 24px;
}

.context-strip__lead {
  display: flex;
  gap: 16px;
  align-items: center;
}

.context-strip__badge {
  width: 56px;
  height: 56px;
  border-radius: 16px;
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
  margin-top: 4px;
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-bold);
}

.context-strip__meta {
  margin-top: 6px;
  color: var(--color-text-secondary);
}

.context-strip__stats {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  align-items: stretch;
}

.mini-stat {
  min-width: 120px;
  border-radius: 16px;
  padding: 14px 16px;
  background: rgba(255, 255, 255, 0.76);
  border: 1px solid rgba(148, 163, 184, 0.18);
}

.mini-stat__label {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}

.mini-stat__value {
  display: block;
  margin-top: 8px;
  font-size: var(--font-size-2xl);
}

.console-grid {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.console-summaries {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

.summary-card {
  border-radius: 16px;
  padding: 24px;
  color: var(--color-text-inverse);
  box-shadow: 0 18px 38px rgba(15, 23, 42, 0.09);
}

.summary-card--teal {
  background: linear-gradient(135deg, var(--color-brand-teacher), var(--color-brand-teacher-accent));
}

.summary-card--slate {
  background: linear-gradient(135deg, var(--color-text-primary), #334155);
}

.summary-card--line {
  background: linear-gradient(135deg, var(--color-info), #38bdf8);
}

.summary-card__eyebrow {
  font-size: var(--font-size-sm);
  text-transform: uppercase;
  letter-spacing: var(--letter-spacing-caps);
  opacity: 0.82;
}

.summary-card__value {
  margin-top: 10px;
  font-size: var(--font-size-3xl);
  font-weight: var(--font-weight-bold);
}

.summary-card__desc {
  margin-top: 10px;
  font-size: var(--font-size-base);
  opacity: 0.78;
}

.selection-panel {
  border: 1px solid var(--color-border);
  border-radius: 16px;
  background: var(--color-surface);
  box-shadow: 0 18px 38px rgba(15, 23, 42, 0.06);
}

.toolbar-card__main {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
}

.toolbar-search {
  flex: 0 0 260px;
  width: 260px;
  min-width: 0;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  border-radius: var(--radius-lg);
  background: var(--color-bg-app);
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border);
}

.toolbar-search > .material-symbols-outlined {
  color: var(--color-text-muted);
}

.toolbar-search :deep(.el-input__wrapper) {
  box-shadow: none;
  background: transparent;
  padding-left: 0;
}

.toolbar-filters {
  display: flex;
  flex: 0 1 auto;
  gap: var(--space-3);
  flex-wrap: nowrap;
}

.toolbar-filter {
  min-width: 140px;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.toolbar-filter .el-select {
  width: 140px;
}

.toolbar-filter label {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
  font-weight: 700;
}

.toolbar-card__dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--color-brand-teacher-accent);
}

.table-card__header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: flex-start;
  margin-bottom: 18px;
}

.table-card__header h2 {
  margin: 0;}

.table-card__header p {
  margin: 8px 0 0;
  color: var(--color-text-muted);
}

.table-card__chips {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.table-chip {
  padding: 8px 12px;
  border-radius: 999px;
  background: var(--color-brand-teacher-soft);
  color: var(--color-brand-teacher);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.exam-cell {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.exam-cell__icon {
  width: 50px;
  height: 50px;
  border-radius: 16px;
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
  gap: 10px;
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
  gap: 8px;
}

.exam-cell__meta span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
}

.exam-cell__meta .material-symbols-outlined {
  font-size: var(--font-size-lg);
}

.exam-cell__desc {
  margin: 10px 0 0;
  color: var(--color-text-secondary);
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
}

.timeline-item {
  padding: 10px 12px;
  border-radius: 16px;
  background: var(--color-bg-app);
}

.timeline-item__label {
  display: block;
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
  margin-bottom: 6px;
}

.timeline-item strong {
  color: var(--color-text-primary);
}

.submission-cell {
  padding: 14px;
  border-radius: 16px;
  background: linear-gradient(180deg, var(--color-bg-app), var(--color-bg-subtle));
  border: 1px solid var(--color-border);
}

.submission-cell__count {
  font-size: var(--font-size-3xl);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
}

.submission-cell__label {
  margin-top: 4px;
  font-size: var(--font-size-sm);
  text-transform: uppercase;
  letter-spacing: var(--letter-spacing-caps);
  color: var(--color-brand-teacher);
  font-weight: 700;
}

.submission-cell__hint {
  margin-top: 10px;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-caption);
}

.action-cell {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}

.exam-dialog :deep(.el-dialog) {
  border-radius: 16px;
  overflow: hidden;
}

.exam-dialog :deep(.el-dialog__header) {
  display: none;
}

.exam-dialog :deep(.el-dialog__body) {
  padding: 0;
}

.exam-dialog__shell {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 24px;
  background: linear-gradient(180deg, var(--color-surface), var(--color-bg-app));
}

.exam-dialog__header,
.exam-dialog__summary-card,
.exam-dialog__footer {
  border: 1px solid var(--color-border);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.96);
}

.exam-dialog__header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 22px;
  background: linear-gradient(135deg, rgba(15, 118, 110, 0.08), rgba(239, 246, 255, 0.96));
}

.exam-dialog__eyebrow,
.exam-dialog__label {
  color: var(--color-brand-teacher);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
}

.exam-dialog__header h2 {
  margin: 8px 0 0;
  color: var(--color-text-primary);}

.exam-dialog__desc {
  margin: 8px 0 0;
  max-width: 620px;
  color: var(--color-text-secondary);
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
}

.exam-dialog__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: flex-end;
  gap: 8px;
}

.exam-dialog__badge {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  padding: 0 12px;
  border-radius: 999px;
  background: #ccfbf1;
  color: #115e59;
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
}

.exam-dialog__badge--muted {
  background: var(--color-bg-subtle);
  color: var(--color-text-secondary);
}

.exam-dialog__summary-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.exam-dialog__summary-card {
  padding: 18px;
}

.exam-dialog__summary-card strong {
  display: block;
  margin-top: 8px;
  color: var(--color-text-primary);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
}

.exam-dialog__summary-card p {
  margin: 8px 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.dialog-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(280px, 0.95fr);
  gap: 20px;
}

.dialog-main,
.dialog-side {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.dialog-block,
.selection-panel {
  padding: 18px;
}

.dialog-block__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 14px;
}

.dialog-block {
  border-radius: 16px;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
}

.dialog-block__title,
.selection-panel__title {
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
  margin-bottom: 0;
}

.dialog-block__desc {
  margin: 6px 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
}

.dialog-block__actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.exam-dialog__hint {
  margin: 6px 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.exam-dialog__hint--danger {
  color: #b91c1c;
  font-weight: 600;
}

.legacy-inline-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}

.dialog-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.exam-dialog__lockdown-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  width: 100%;
}

.exam-dialog__lockdown-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border-radius: var(--radius-md);
  background: var(--color-bg-app);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
}

.exam-dialog__form :deep(.el-form-item) {
  margin-bottom: 0;
}

.exam-dialog__form :deep(.el-form-item + .el-form-item) {
  margin-top: 14px;
}

.exam-dialog__form :deep(.el-form-item__label) {
  margin-bottom: 8px;
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.exam-dialog__form :deep(.el-input__wrapper),
.exam-dialog__form :deep(.el-select__wrapper),
.exam-dialog__form :deep(.el-textarea__inner),
.exam-dialog__form :deep(.el-input-number) {
  border-radius: 16px;
  box-shadow: 0 0 0 1px var(--color-border) inset;
  background: var(--color-bg-app);
}

.selection-panel__header {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
  margin-bottom: 14px;
}

.selection-panel__header p {
  margin: 6px 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
}

.selection-panel__badge {
  padding: 6px 10px;
  border-radius: 999px;
  background: var(--color-status-active-soft);
  color: var(--color-brand-teacher);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.selection-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.selection-card {
  padding: 14px;
  border-radius: 16px;
  background: var(--color-bg-app);
}

.selection-card__stem {
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
  color: var(--color-text-primary);
}

.selection-card__controls {
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.selection-card__controls label {
  display: block;
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
  margin-bottom: 6px;
}

.selection-card__controls strong {
  color: var(--color-text-primary);
  font-size: var(--font-size-base);
}

.exam-dialog__footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 16px 18px;
}

.exam-dialog__footer-note {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.exam-dialog__footer-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

@media (max-width: 1024px) {
  .console-summaries,
  .dialog-layout {
    grid-template-columns: 1fr;
  }

  .table-card__header,
  .context-strip,
  .console-title-row {
    flex-direction: column;
    align-items: stretch;
  }

  .toolbar-card__main,
  .toolbar-filters {
    flex-wrap: wrap;
    align-items: center;
  }
}

@media (max-width: 768px) {
  .console-summaries,
  .dialog-grid,
  .selection-card__controls,
  .exam-dialog__summary-grid {
    grid-template-columns: 1fr;
  }

  .context-strip__stats {
    width: 100%;
  }

  .mini-stat {
    flex: 1;
  }

  .exam-dialog__header,
  .exam-dialog__footer {
    flex-direction: column;
    align-items: stretch;
  }

  .exam-dialog__badges {
    justify-content: flex-start;
  }
}
</style>
