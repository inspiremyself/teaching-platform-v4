<template>
  <div class="page lab-steps-console workbench-page workbench-page--locked">
    <section class="lab-steps-console__header">
      <div class="lab-steps-console__header-main">
        <div>
          <h1 class="lab-steps-console__title">实验题项配置台</h1>
          <p class="lab-steps-console__subtitle">
            左侧切换实验题项，中间集中维护题干与结构化答案，右侧压缩展示分值、约束与质量检查。
          </p>
        </div>
      </div>

      <div class="lab-steps-console__header-side">
        <div class="lab-steps-console__meta-row">
          <span class="lab-steps-console__meta-chip lab-steps-console__meta-chip--accent">{{ labSummaryTitle }}</span>
          <span class="lab-steps-console__meta-chip">{{ rows.length }} 个题项</span>
          <span class="lab-steps-console__meta-chip">计划满分 {{ totalScore }} 分</span>
          <span class="lab-steps-console__meta-chip">{{ completionSummary }}</span>
        </div>

        <div class="lab-steps-console__header-actions">
          <el-select :model-value="p.sortBy.value" placeholder="排序字段" @change="onSortByChange">
            <el-option label="题项序号" value="stepNo" />
            <el-option label="编号" value="id" />
          </el-select>
          <el-button @click="openCreatePanel">新增题项</el-button>
          <el-button type="primary" :loading="submitting" @click="submitForm">
            {{ currentActionLabel }}
          </el-button>
        </div>
      </div>
    </section>

    <section class="lab-steps-console__workspace">
      <aside class="lab-steps-console__column lab-steps-console__column--steps">
        <section class="lab-steps-console__panel lab-steps-console__panel--full">
          <header class="lab-steps-console__panel-header">
            <div>
              <p class="lab-steps-console__section-kicker">步骤轨道</p>
              <h2 class="lab-steps-console__section-title">实验题项</h2>
            </div>
            <span class="lab-steps-console__summary-chip">{{ rows.length }}</span>
          </header>

          <div class="lab-steps-console__panel-body lab-steps-console__panel-body--steps" v-loading="loading">
            <div class="lab-steps-console__step-list">
              <button
                v-for="row in p.rows.value"
                :key="row.id"
                type="button"
                class="lab-steps-console__step-card"
                :class="{ 'is-active': row.id === activeExistingStepId, 'is-ready': isStepConfigured(row) }"
                @click="selectStep(row.id)"
              >
                <div class="lab-steps-console__step-card-top">
                  <div class="lab-steps-console__step-index">{{ String(row.stepNo).padStart(2, '0') }}</div>
                  <div class="lab-steps-console__step-copy">
                    <div class="lab-steps-console__step-topline">
                      <span>{{ getLabQuestionTypeLabel(normalizeLabQuestionType(row.questionType)) }}</span>
                      <span>{{ row.stepScore }} 分</span>
                    </div>
                    <strong>{{ row.title }}</strong>
                    <p>{{ summarizeText(row.content, 40) || '未填写题项说明' }}</p>
                  </div>
                </div>

                <div class="lab-steps-console__step-card-bottom">
                  <span class="lab-steps-console__step-state" :class="{ 'is-ready': isStepConfigured(row) }">
                    {{ isStepConfigured(row) ? '已配置' : '待完善' }}
                  </span>
                  <div class="lab-steps-console__step-actions">
                    <button
                      type="button"
                      class="lab-steps-console__inline-copy"
                      title="复制到题库"
                      @click.stop="openCopyDialog(row)"
                    >
                      <span class="material-symbols-outlined">bookmark_add</span>
                      <span>复制到题库</span>
                    </button>
                    <button
                      type="button"
                      class="lab-steps-console__inline-delete"
                      title="删除题项"
                      @click.stop="remove(row.id)"
                    >
                      <span class="material-symbols-outlined">delete</span>
                    </button>
                  </div>
                </div>
              </button>

              <button type="button" class="lab-steps-console__add-step" @click="openCreatePanel">
                <span class="material-symbols-outlined">add_circle</span>
                <span>新增实验题项</span>
              </button>
            </div>
            <AppListPagination
              :page="p.page.value"
              :page-size="p.pageSize.value"
              :total="p.total.value"
              @update:page="value => { p.page.value = value; void p.load() }"
              @size-change="value => p.onPageSizeChange(value)"
            />
          </div>
        </section>
      </aside>

      <section class="lab-steps-console__column lab-steps-console__column--editor">
        <section class="lab-steps-console__panel lab-steps-console__panel--full">
          <header class="lab-steps-console__panel-header lab-steps-console__panel-header--editor">
            <div>
              <p class="lab-steps-console__section-kicker">主编辑区</p>
              <h2 class="lab-steps-console__section-title">{{ activeStepHeading }}</h2>
            </div>

            <div class="lab-steps-console__panel-meta">
              <span class="lab-steps-console__summary-chip">{{ currentQuestionTypeLabel }}</span>
              <span class="lab-steps-console__summary-chip">{{ allowPasteLabel }}</span>
              <span class="lab-steps-console__save-indicator" :class="{ 'is-ready': isReadyToSubmit }">
                {{ isReadyToSubmit ? '可保存' : '待完善' }}
              </span>
              <el-button size="small" plain @click="openQuestionBankPicker">从题库选题</el-button>
            </div>
          </header>

          <div class="lab-steps-console__panel-body lab-steps-console__panel-body--editor">
            <section class="question-dialog__group lab-steps-console__group lab-steps-console__group--editor-core">
              <div class="question-dialog__group-title">题项基础信息</div>
              <el-form label-position="top" class="lab-steps-console__form">
                <div class="question-dialog__grid question-dialog__grid--step-base">
                  <el-form-item label="题项序号">
                    <el-input-number v-model="form.stepNo" :min="1" :step="1" class="app-control-full" />
                  </el-form-item>
                  <el-form-item label="题项标题">
                    <el-input
                      v-model="form.title"
                      maxlength="100"
                      show-word-limit
                      placeholder="例如：事务隔离级别分析、接口填空、代码实现说明"
                    />
                  </el-form-item>
                </div>
              </el-form>
            </section>

            <section class="question-dialog__group lab-steps-console__group lab-steps-console__group--editor-fill">
              <div class="question-dialog__group-title question-dialog__group-title--row">
                <span>题干与答案结构</span>
                <div v-if="typedEditor.draft.kind === 'FILL'" class="question-dialog__group-actions">
                  <el-button type="primary" size="small" class="lab-steps-console__cta-button" @click="triggerBlankInsert">
                    插入填空位
                  </el-button>
                </div>
              </div>

              <el-form v-if="typedEditor.draft.kind === 'FILL'" label-position="top" class="lab-steps-console__form">
                <el-form-item label="题项说明 / 题干（支持插入填空位）">
                  <el-input
                    ref="fillBlankEditorPromptRef"
                    v-model="typedEditor.draft.prompt"
                    type="textarea"
                    :rows="11"
                    maxlength="2000"
                    show-word-limit
                    resize="vertical"
                    placeholder="填写实验步骤说明，并在需要的位置插入如【填空1】的填空位。"
                  />
                </el-form-item>
              </el-form>

              <el-form v-else label-position="top" class="lab-steps-console__form">
                <el-form-item label="题项说明 / 题干">
                  <el-input
                    v-model="typedEditor.draft.prompt"
                    type="textarea"
                    :rows="11"
                    maxlength="2000"
                    show-word-limit
                    resize="vertical"
                    placeholder="填写实验步骤要求、作答边界、提交格式、评分关注点与上下文。"
                  />
                </el-form-item>
              </el-form>

              <TypedEditorShell title="结构化答案编辑" :messages="typedValidationMessages">
                <FillBlankEditor
                  v-if="typedEditor.draft.kind === 'FILL'"
                  ref="fillBlankEditorRef"
                  :prompt="typedEditor.draft.prompt"
                  :blanks="typedEditor.draft.fillBlanks"
                  prompt-label="题项说明 / 题干（支持插入填空位）"
                  placeholder="填写实验步骤说明，并在需要的位置插入如【填空1】的填空位。"
                  :rows="11"
                  :hide-prompt="true"
                  @update:prompt="typedEditor.draft.prompt = $event"
                  @update-blank-answer="updateBlankAnswer"
                  @insert-token="insertBlankToken"
                  @remove-blank="removeBlank"
                />

                <ObjectiveEditor
                  v-else-if="typedEditor.draft.kind === 'SINGLE' || typedEditor.draft.kind === 'MULTI' || typedEditor.draft.kind === 'JUDGE'"
                  :kind="typedEditor.draft.kind"
                  :options="typedEditor.draft.objectiveOptions"
                  :selected-ids="typedEditor.draft.selectedObjectiveOptionIds"
                  :judge-answer="typedEditor.draft.judgeAnswer"
                  @add-option="typedEditor.addObjectiveOption"
                  @remove-option="typedEditor.removeObjectiveOption"
                  @toggle-answer="typedEditor.toggleObjectiveAnswer"
                  @update-option-content="updateObjectiveOptionContent"
                  @update:judge-answer="typedEditor.draft.judgeAnswer = $event"
                />

                <SubjectiveEditor
                  v-else-if="typedEditor.draft.kind === 'SHORT' || typedEditor.draft.kind === 'CODE'"
                  :kind="typedEditor.draft.kind"
                  :model-value="typedEditor.draft.subjectiveAnswer"
                  @update:model-value="updateSubjectiveAnswer"
                />
              </TypedEditorShell>
            </section>

            <section class="question-dialog__group lab-steps-console__group lab-steps-console__group--muted">
              <div class="question-dialog__group-title">当前保存检查</div>
              <div class="lab-steps-console__check-grid">
                <article class="lab-steps-console__check-card">
                  <span>题项标题</span>
                  <strong>{{ form.title.trim() ? '已填写' : '未填写' }}</strong>
                </article>
                <article class="lab-steps-console__check-card">
                  <span>题干字数</span>
                  <strong>{{ contentLength ? `${contentLength} 字` : '未填写' }}</strong>
                </article>
                <article class="lab-steps-console__check-card">
                  <span>答案结构</span>
                  <strong>{{ typedEditor.modeSummary.value }}</strong>
                </article>
                <article class="lab-steps-console__check-card">
                  <span>保存动作</span>
                  <strong>{{ activeExistingStepId ? '更新已有题项' : '创建新题项' }}</strong>
                </article>
              </div>
              <p class="lab-steps-console__hint">{{ completionHint }}</p>
            </section>
          </div>
        </section>
      </section>

      <aside class="lab-steps-console__column lab-steps-console__column--rail">
        <section class="lab-steps-console__panel lab-steps-console__panel--full">
          <header class="lab-steps-console__panel-header">
            <div>
              <p class="lab-steps-console__section-kicker">约束侧栏</p>
              <h2 class="lab-steps-console__section-title">分值与约束</h2>
            </div>
            <span class="lab-steps-console__summary-chip">支撑信息</span>
          </header>

          <div class="lab-steps-console__panel-body lab-steps-console__panel-body--rail">
            <section class="question-dialog__group lab-steps-console__group lab-steps-console__group--editor-fill">
              <div class="question-dialog__group-title">题型与执行约束</div>
              <el-form label-position="top" class="lab-steps-console__form">
                <div class="question-dialog__grid question-dialog__grid--rail">
                  <el-form-item label="题型">
                    <el-select v-model="form.questionType" placeholder="请选择题型" @change="handleQuestionTypeChange">
                      <el-option label="简答题" value="SHORT_ANSWER" />
                      <el-option label="填空题" value="FILL_BLANK" />
                      <el-option label="单选题" value="SINGLE_CHOICE" />
                      <el-option label="多选题" value="MULTIPLE_CHOICE" />
                      <el-option label="判断题" value="TRUE_FALSE" />
                      <el-option label="代码题" value="CODE" />
                    </el-select>
                  </el-form-item>

                  <el-form-item label="题项分值">
                    <el-input-number v-model="form.stepScore" :min="0" :max="100" :precision="0" :step="1" class="app-control-full" />
                  </el-form-item>
                </div>
              </el-form>

              <div class="lab-steps-console__switch-row">
                <div>
                  <strong>粘贴策略</strong>
                  <p>控制学生端是否允许直接粘贴文本或代码。</p>
                </div>
                <el-switch v-model="form.allowPaste" active-text="允许" inactive-text="限制" />
              </div>
            </section>

            <section v-if="typedEditor.draft.kind === 'SHORT'" class="question-dialog__group lab-steps-console__group">
              <div class="question-dialog__group-title question-dialog__group-title--row">
                <span>主观题约束</span>
                <el-button link type="primary" @click="addKeyword">新增关键词</el-button>
              </div>

              <div class="lab-steps-console__rule-list">
                <div v-for="(keyword, index) in subjectiveKeywords" :key="`keyword-${index}`" class="lab-steps-console__rule-row">
                  <el-input v-model="subjectiveKeywords[index]" placeholder="关键词，例如：事务、索引、隔离级别" />
                  <el-button link type="danger" @click="removeKeyword(index)">删除</el-button>
                </div>
              </div>

              <el-form label-position="top" class="lab-steps-console__form">
                <div class="question-dialog__grid question-dialog__grid--rail">
                  <el-form-item label="最小字数">
                    <el-input-number v-model="subjectiveSettings.minLength" :min="0" class="app-control-full" />
                  </el-form-item>
                  <el-form-item label="讲评模板">
                    <el-input
                      v-model="subjectiveSettings.commentTemplate"
                      type="textarea"
                      :rows="4"
                      maxlength="300"
                      show-word-limit
                      resize="vertical"
                      placeholder="可选：教师讲评模板或评分摘要。"
                    />
                  </el-form-item>
                </div>
              </el-form>
            </section>

            <section v-if="typedEditor.draft.kind === 'FILL'" class="question-dialog__group lab-steps-console__group">
              <div class="question-dialog__group-title">填空判分约束</div>
              <div class="lab-steps-console__switch-row lab-steps-console__switch-row--compact">
                <div>
                  <strong>匹配策略</strong>
                  <p>控制 accepted answers 是否忽略大小写。</p>
                </div>
                <el-switch v-model="fillSettings.ignoreCase" active-text="忽略大小写" inactive-text="区分大小写" />
              </div>

              <div class="lab-steps-console__blank-summary">
                共 {{ typedEditor.draft.fillBlanks.length }} 个填空位，答案仍由中栏共享 typed-editor 维护。
              </div>
            </section>

            <section v-if="typedEditor.draft.kind === 'CODE'" class="question-dialog__group lab-steps-console__group">
              <div class="question-dialog__group-title">代码题约束</div>
              <el-form label-position="top" class="lab-steps-console__form">
                <div class="question-dialog__grid question-dialog__grid--rail">
                  <el-form-item label="默认语言">
                    <el-select v-model="codeSettings.language" placeholder="请选择语言">
                      <el-option label="Java" value="JAVA" />
                      <el-option label="Python" value="PYTHON" />
                      <el-option label="C/C++" value="CPP" />
                      <el-option label="JavaScript" value="JAVASCRIPT" />
                      <el-option label="文本" value="TEXT" />
                    </el-select>
                  </el-form-item>
                </div>
              </el-form>
            </section>

          </div>
        </section>
      </aside>
    </section>

    <el-dialog v-model="copyDialogVisible" width="640px" class="lab-step-copy-dialog" destroy-on-close>
      <div v-if="copyPreview" class="lab-step-copy-dialog__shell">
        <header class="lab-step-copy-dialog__header">
          <p class="lab-step-copy-dialog__eyebrow">实验题项 / 复制到题库</p>
          <h2>复制题项 {{ copyPreview.stepNo }} 到题库</h2>
          <p class="lab-step-copy-dialog__desc">预览基于已保存的题项内容，未保存的修改不会被复制。</p>
        </header>

        <dl class="lab-step-copy-dialog__list">
          <div>
            <dt>题型</dt>
            <dd>{{ copyPreview.typeLabel }}</dd>
          </div>
          <div>
            <dt>题干</dt>
            <dd>{{ copyPreview.stem || '未填写' }}</dd>
          </div>
          <div v-if="copyPreview.options.length">
            <dt>选项</dt>
            <dd>
              <span v-for="option in copyPreview.options" :key="option" class="lab-step-copy-dialog__option">{{ option }}</span>
            </dd>
          </div>
          <div>
            <dt>答案</dt>
            <dd>{{ copyPreview.answer }}</dd>
          </div>
          <div>
            <dt>分值</dt>
            <dd>{{ copyPreview.score }} 分</dd>
          </div>
          <div>
            <dt>难度</dt>
            <dd>进阶（固定 MEDIUM）</dd>
          </div>
          <div>
            <dt>解析</dt>
            <dd>空（复制后可在题库维护）</dd>
          </div>
        </dl>

        <label class="lab-step-copy-dialog__code">
          <span>题目编码</span>
          <el-input v-model="copyCode" maxlength="64" placeholder="留空使用默认编码" />
        </label>

        <footer class="lab-step-copy-dialog__footer">
          <el-button @click="copyDialogVisible = false">取消</el-button>
          <el-button type="primary" :loading="copying" @click="confirmCopyToBank">确认复制</el-button>
        </footer>
      </div>
    </el-dialog>

    <QuestionPickerDialog v-model:visible="pickerVisible" @confirm="applyPickedQuestion" />
  </div>
</template>

<script setup lang="ts">
import { inject } from 'vue';
import { LabStepsKey } from '@/composables/useLabSteps';
import AppListPagination from '@/components/ui/AppListPagination.vue';
const { ref, QuestionPickerDialog, FillBlankEditor, ObjectiveEditor, SubjectiveEditor, TypedEditorShell, getLabQuestionTypeLabel, normalizeLabQuestionType, loading, submitting, rows, activeExistingStepId, fillBlankEditorRef, fillBlankEditorPromptRef, typedEditor, form, subjectiveKeywords, subjectiveSettings, fillSettings, codeSettings, pickerVisible, copyDialogVisible, copying, copyCode, copyPreview, labSummaryTitle, sortedRows, totalScore, currentQuestionTypeLabel, allowPasteLabel, typedValidationMessages, contentLength, isReadyToSubmit, completionSummary, currentActionLabel, activeStepHeading, completionHint, summarizeText, openCreatePanel, selectStep, handleQuestionTypeChange, updateObjectiveOptionContent, updateBlankAnswer, removeBlank, triggerBlankInsert, insertBlankToken, addKeyword, removeKeyword, updateSubjectiveAnswer, isStepConfigured, submitForm, openCopyDialog, confirmCopyToBank, openQuestionBankPicker, applyPickedQuestion, remove, p } = inject(LabStepsKey)!;
const onSortByChange = (value: unknown) => {
  if (typeof value !== 'string') return;
  void p.onSortChange({ prop: value, order: p.sortDir.value === 'asc' ? 'ascending' : 'descending' });
};
</script>

<style scoped>
.lab-steps-console {
  display: flex;
  flex-direction: column;
  gap: 16px;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  box-sizing: border-box;
}

.lab-steps-console__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 20px;
  padding: 18px 20px;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 18px 36px rgba(15, 23, 42, 0.06);
  flex-shrink: 0;
}

.lab-steps-console__header-main,
.lab-steps-console__header-side {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.lab-steps-console__header-side {
  align-items: flex-end;
  min-width: 320px;
}

.lab-steps-console__section-kicker {
  margin: 0 0 8px;
  color: var(--color-brand-teacher);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
}

.lab-steps-console__title {
  margin: 0;
  color: var(--color-text-primary);
  font-size: var(--font-size-3xl);
  line-height: var(--line-height-tight);
  font-weight: var(--font-weight-bold);
}

.lab-steps-console__subtitle {
  margin: 8px 0 0;
  max-width: 780px;
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
}

.lab-steps-console__meta-row,
.lab-steps-console__header-actions,
.lab-steps-console__panel-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.lab-steps-console__header-actions {
  justify-content: flex-end;
}

.lab-steps-console__meta-chip,
.lab-steps-console__summary-chip,
.lab-steps-console__save-indicator {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.lab-steps-console__meta-chip,
.lab-steps-console__summary-chip {
  background: var(--color-brand-teacher-soft);
  color: var(--color-brand-teacher);
}

.lab-steps-console__meta-chip--accent {
  background: var(--color-brand-teacher);
  color: var(--color-text-inverse);
}

.lab-steps-console__save-indicator {
  background: var(--color-warning-soft);
  color: var(--color-warning-strong);
}

.lab-steps-console__save-indicator.is-ready {
  background: var(--color-status-active-soft);
  color: #047857;
}

.lab-steps-console__workspace {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr) 320px;
  gap: 16px;
  overflow: visible;
}

.lab-steps-console__column {
  min-width: 0;
  min-height: 0;
  display: flex;
  overflow: visible;
}

.lab-steps-console__panel {
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 18px 36px rgba(15, 23, 42, 0.06);
}

.lab-steps-console__panel--full {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.lab-steps-console__panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 18px;
  border-bottom: 1px solid var(--color-border);
}

.lab-steps-console__panel-header--editor {
  align-items: flex-start;
}

.lab-steps-console__section-title {
  margin: 0;
  color: var(--color-text-primary);
  font-size: var(--font-size-xl);
  font-weight: var(--font-weight-bold);
}

.lab-steps-console__panel-body {
  min-height: 0;
  overflow: auto;
}

.lab-steps-console__panel-body--steps {
  padding: 14px;
}

.lab-steps-console__panel-body--editor,
.lab-steps-console__panel-body--rail {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
}

.lab-steps-console__panel-body--editor {
  flex: 1;
  min-height: 0;
  align-items: stretch;
  padding-right: 16px;
  overflow: auto;
}

.lab-steps-console__panel-body--rail,
.lab-steps-console__panel-body--steps {
  padding-right: 10px;
}

.lab-steps-console__step-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.lab-steps-console__step-card,
.lab-steps-console__add-step {
  width: 100%;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
  cursor: pointer;
  transition: border-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease;
}

.lab-steps-console__step-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  text-align: left;
}

.lab-steps-console__step-card:hover,
.lab-steps-console__add-step:hover {
  border-color: #99f6e4;
  box-shadow: 0 12px 24px rgba(20, 184, 166, 0.12);
  transform: translateY(-1px);
}

.lab-steps-console__step-card.is-active {
  border-color: var(--color-brand-teacher-accent);
  background: var(--color-brand-teacher-soft);
}

.lab-steps-console__step-card-top,
.lab-steps-console__step-card-bottom {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  justify-content: space-between;
}

.lab-steps-console__step-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 12px;
  background: var(--color-border);
  color: var(--color-text-primary);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-bold);
  flex-shrink: 0;
}

.lab-steps-console__step-card.is-active .lab-steps-console__step-index {
  background: var(--color-brand-teacher);
  color: var(--color-text-inverse);
}

.lab-steps-console__step-copy {
  min-width: 0;
  flex: 1;
}

.lab-steps-console__step-topline {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 6px;
  color: var(--color-brand-teacher);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--letter-spacing-wide);
  text-transform: uppercase;
}

.lab-steps-console__step-copy strong {
  display: block;
  color: var(--color-text-primary);
  font-size: var(--font-size-md);
  line-height: var(--line-height-caption);
}

.lab-steps-console__step-copy p {
  margin: 6px 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.lab-steps-console__step-state {
  display: inline-flex;
  align-items: center;
  min-height: 26px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--color-warning-soft);
  color: var(--color-warning-strong);
  font-size: var(--font-size-xs);
  font-weight: 700;
}

.lab-steps-console__step-state.is-ready {
  background: var(--color-status-active-soft);
  color: #047857;
}

.lab-steps-console__inline-delete {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 12px;
  background: var(--color-bg-app);
  color: var(--color-danger);
  cursor: pointer;
}

.lab-steps-console__add-step {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 14px;
  border-style: dashed;
  color: var(--color-brand-teacher);
  font-size: var(--font-size-base);
  font-weight: 700;
}

.lab-steps-console__group--muted {
  background: var(--color-bg-app);
}

.lab-steps-console__check-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.lab-steps-console__check-card {
  padding: 12px 14px;
  border: 1px solid var(--color-border);
  border-radius: 16px;
  background: var(--color-surface);
}

.lab-steps-console__check-card span {
  display: block;
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-wide);
  text-transform: uppercase;
}

.lab-steps-console__check-card strong {
  display: block;
  margin-top: 6px;
  color: var(--color-text-primary);
  font-size: var(--font-size-md);
  line-height: var(--line-height-caption);
}

.lab-steps-console__hint,
.lab-steps-console__blank-summary,
.lab-steps-console__switch-row p {
  margin: 6px 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.lab-steps-console__switch-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--color-border);
  border-radius: 16px;
  background: var(--color-bg-app);
}

.lab-steps-console__switch-row--compact {
  margin-bottom: 10px;
}

.lab-steps-console__rule-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.lab-steps-console__rule-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
  align-items: center;
}

.lab-steps-console__step-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.lab-steps-console__inline-copy {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 30px;
  padding: 0 10px;
  border: 1px solid #ccfbf1;
  border-radius: 12px;
  background: var(--color-brand-teacher-soft);
  color: var(--color-brand-teacher);
  font-size: var(--font-size-xs);
  font-weight: 700;
  cursor: pointer;
}

.lab-steps-console__inline-copy:hover {
  border-color: var(--color-brand-teacher-accent);
  background: #ccfbf1;
}

.lab-steps-console__inline-copy .material-symbols-outlined {
  font-size: var(--font-size-lg);
}

.question-dialog__group,
.question-dialog__validation {
  border: 1px solid var(--color-border);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.96);
}

.question-dialog__group {
  padding: 16px;
}

.lab-steps-console__group--editor-core {
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 0 0 auto;
  min-height: 0;
}

.lab-steps-console__group--editor-core > .lab-steps-console__form {
  flex: 0 0 auto;
}

.lab-steps-console__group--editor-fill {
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  min-height: 0;
}

.lab-steps-console__group--editor-fill > .lab-steps-console__form,
.lab-steps-console__group--editor-fill > .question-dialog__group-title--row {
  flex: 0 0 auto;
}

.lab-steps-console__group--editor-fill > .typed-editor-shell {
  flex: 0 0 auto;
  min-height: 0;
}

.question-dialog__group-title {
  margin-bottom: 12px;
  color: var(--color-text-primary);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
}

.question-dialog__group-title--row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.question-dialog__group-actions {
  display: flex;
  gap: 8px;
}

.lab-steps-console__cta-button :deep(span) {
  display: inline-flex;
  align-items: center;
}

.lab-steps-console__cta-button :deep(.el-button) {
  font-weight: 700;
}

.question-dialog__group-actions :deep(.el-button--primary) {
  --el-button-bg-color: var(--color-brand-teacher);
  --el-button-border-color: var(--color-brand-teacher);
  --el-button-hover-bg-color: var(--color-brand-teacher-border);
  --el-button-hover-border-color: var(--color-brand-teacher-border);
  --el-button-active-bg-color: #115e59;
  --el-button-active-border-color: #115e59;
  min-height: 34px;
  padding-inline: 14px;
  border-radius: 999px;
  box-shadow: 0 10px 20px rgba(15, 118, 110, 0.18);
  font-weight: 700;
}

.question-dialog__group-actions :deep(.el-button--primary:hover) {
  transform: translateY(-1px);
}

.lab-steps-console__form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.question-dialog__grid {
  display: grid;
  gap: 14px;
}

.question-dialog__grid--step-base {
  grid-template-columns: 180px minmax(0, 1fr);
}

.question-dialog__grid--rail {
  grid-template-columns: 1fr;
}

.lab-steps-console__form :deep(.el-form-item) {
  margin-bottom: 0;
}

.lab-steps-console__form :deep(.el-form-item__label) {
  margin-bottom: 8px;
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.lab-steps-console__form :deep(.el-input__wrapper),
.lab-steps-console__form :deep(.el-select__wrapper),
.lab-steps-console__form :deep(.el-textarea__inner),
.lab-steps-console__form :deep(.el-input-number) {
  border-radius: 16px;
  box-shadow: 0 0 0 1px var(--color-border) inset;
  background: var(--color-bg-app);
}

.question-dialog__validation {
  padding: 14px 16px;
  border-color: #fed7aa;
  background: var(--color-warning-soft);
}

.question-dialog__validation-title {
  color: #9a3412;
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--letter-spacing-wide);
  text-transform: uppercase;
}

.lab-step-copy-dialog :deep(.el-dialog) {
  border-radius: 16px;
  overflow: hidden;
}

.lab-step-copy-dialog :deep(.el-dialog__header) {
  display: none;
}

.lab-step-copy-dialog :deep(.el-dialog__body) {
  padding: 0;
}

.lab-step-copy-dialog__shell {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px;
  background: linear-gradient(180deg, var(--color-surface), var(--color-bg-app));
}

.lab-step-copy-dialog__header {
  padding: 16px;
  border: 1px solid var(--color-border);
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(15, 118, 110, 0.08), rgba(240, 253, 250, 0.95));
}

.lab-step-copy-dialog__eyebrow {
  margin: 0;
  color: var(--color-brand-teacher);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
}

.lab-step-copy-dialog__header h2 {
  margin: 6px 0 0;
  color: var(--color-text-primary);}

.lab-step-copy-dialog__desc {
  margin: 6px 0 0;
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.lab-step-copy-dialog__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 16px;
  border: 1px solid var(--color-border);
  border-radius: 16px;
  background: var(--color-surface);
}

.lab-step-copy-dialog__list > div {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  gap: 12px;
  padding-bottom: 10px;
  border-bottom: 1px dashed var(--color-border);
}

.lab-step-copy-dialog__list > div:last-child {
  padding-bottom: 0;
  border-bottom: none;
}

.lab-step-copy-dialog__list dt {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.lab-step-copy-dialog__list dd {
  margin: 0;
  color: var(--color-text-primary);
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
  word-break: break-word;
}

.lab-step-copy-dialog__option {
  display: inline-flex;
  margin: 0 8px 6px 0;
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--color-brand-teacher-soft);
  color: var(--color-brand-teacher);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.lab-step-copy-dialog__code {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
  border: 1px solid var(--color-border);
  border-radius: 16px;
  background: var(--color-surface);
}

.lab-step-copy-dialog__code span {
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.lab-step-copy-dialog__code :deep(.el-input__wrapper) {
  border-radius: 16px;
  box-shadow: 0 0 0 1px var(--color-border) inset;
  background: var(--color-bg-app);
}

.lab-step-copy-dialog__footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

@media (max-width: 1280px) {
  .lab-steps-console__workspace {
    grid-template-columns: 260px minmax(0, 1fr) 280px;
  }
}

@media (max-width: 1024px) {
  .lab-steps-console__header-side {
    min-width: 0;
  }
}

@media (max-width: 768px) {
  .lab-steps-console__workspace {
    grid-template-columns: 180px minmax(0, 1fr);
    gap: 12px;
  }

  .lab-steps-console__column--rail {
    grid-column: 1 / -1;
  }

  .lab-steps-console__panel-body--editor,
  .lab-steps-console__panel-body--rail,
  .lab-steps-console__panel-body--steps {
    padding: 12px;
  }

  .lab-steps-console__panel-header {
    padding: 14px 16px;
  }

  .question-dialog__group {
    padding: 14px;
  }
}

@media (max-width: 640px) {
  .lab-steps-console,
  .lab-steps-console__workspace {
    overflow: visible;
    height: auto;
  }

  .lab-steps-console__header,
  .lab-steps-console__workspace,
  .question-dialog__group-title--row,
  .question-dialog__editor-toolbar {
    grid-template-columns: 1fr;
    flex-direction: column;
    align-items: stretch;
  }

  .lab-steps-console__header-side {
    min-width: 0;
    align-items: stretch;
  }

  .question-dialog__grid--step-base,
  .lab-steps-console__check-grid {
    grid-template-columns: 1fr;
  }
}
</style>
