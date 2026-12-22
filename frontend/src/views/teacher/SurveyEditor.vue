<template>
  <div class="survey-editor-page workbench-page survey-compact-sticky" v-loading="loading">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header survey-editor-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>{{ pageTitle }}</h1>
            <p>{{ form.title || '未命名问卷' }}</p>
          </div>
          <div class="workbench-header__actions">
            <template v-if="!restricted">
              <el-button type="primary" :loading="saving" @click="save">保存草稿</el-button>
              <el-button type="primary" :loading="publishing" @click="publish">发布</el-button>
              <el-button
                v-if="form.status === SURVEY_STATUS.PUBLISHED"
                link
                type="danger"
                :loading="closing"
                @click="close"
              >关闭</el-button>
            </template>
            <template v-else>
              <AppStatusTag
                class="survey-editor__view-status"
                :tone="surveyStatusTone(form.status)"
                :label="surveyStatusLabel(form.status)"
              />
              <el-button
                link
                type="primary"
                :loading="savingScreening"
                :disabled="savingScreening"
                @click="saveScreening"
              >保存核查配置</el-button>
            </template>
          </div>
        </div>
      </section>
    </div>

    <div v-if="loadError" class="survey-editor__error">
      <AppErrorState :description="loadError" @retry="loadDetail" />
    </div>

    <template v-else>
      <AppToolbarCard v-if="closed" class="survey-editor__view-tip-card">
        <div class="survey-editor__view-tip">问卷已结束，仅可修改质量核查配置；如需修改题目请在列表复制为新草稿。</div>
      </AppToolbarCard>
      <AppToolbarCard v-if="!restricted">
        <div class="survey-editor__basic">
          <label class="app-filter-field--wide">
            <span>问卷标题</span>
            <el-input v-model="form.title" placeholder="请输入问卷标题" />
          </label>
          <label class="app-filter-field">
            <span>开始时间</span>
            <el-date-picker
              v-model="form.startAt"
              type="datetime"
              clearable
              value-format="YYYY-MM-DDTHH:mm:ssZ"
              placeholder="选择开始时间"
            />
          </label>
          <label class="app-filter-field">
            <span>结束时间</span>
            <el-date-picker
              v-model="form.endAt"
              type="datetime"
              clearable
              value-format="YYYY-MM-DDTHH:mm:ssZ"
              placeholder="选择结束时间"
            />
          </label>
          <label class="app-filter-field--wide survey-editor__basic-description">
            <span>说明</span>
            <el-input v-model="form.description" type="textarea" :rows="2" placeholder="可选" />
          </label>
        </div>
      </AppToolbarCard>
      <AppToolbarCard v-else>
        <div class="survey-editor__basic">
          <div class="app-filter-field--wide"><span>问卷标题</span><strong>{{ form.title }}</strong></div>
          <div class="app-filter-field"><span>开始时间</span><strong>{{ form.startAt || '未设置' }}</strong></div>
          <div class="app-filter-field"><span>结束时间</span><strong>{{ form.endAt || '未设置' }}</strong></div>
          <div class="app-filter-field--wide survey-editor__basic-description"><span>说明</span><strong>{{ form.description || '无' }}</strong></div>
        </div>
      </AppToolbarCard>

      <AppSectionCard>
        <template #header><h2>质量核查（可选）</h2></template>
        <div class="survey-editor__screening">
          <label class="app-filter-field--wide">
            <span>核查题（仅单选题）</span>
            <el-select
              v-model="form.screeningQuestionId"
              clearable
              placeholder="不配置则不区分有效/无效"
              aria-label="核查题"
            >
              <el-option
                v-for="question in singleChoiceQuestions"
                :key="question.id"
                :label="question.stem"
                :value="question.id!"
              />
            </el-select>
          </label>
          <label class="app-filter-field--wide" v-if="form.screeningQuestionId != null">
            <span>有效选项（命中即有效）</span>
            <el-select
              v-model="form.screeningValidOptionKeys"
              multiple
              placeholder="请选择有效选项"
              aria-label="有效选项"
            >
              <el-option
                v-for="option in screeningOptions"
                :key="option.key"
                :label="option.label || option.key"
                :value="option.key"
              />
            </el-select>
          </label>
          <el-button
            v-if="form.screeningQuestionId != null"
            link
            type="danger"
            @click="clearScreeningConfig"
          >清除配置</el-button>
          <p class="survey-editor__screening-hint">
            未配置时结果页仅提供「全部答卷」口径；修改配置后历史统计将按新配置重算。
          </p>
        </div>
      </AppSectionCard>

      <AppSectionCard>
        <template #header><h2>发布目标</h2></template>
        <SurveyTargetSelector v-if="!restricted" v-model="form.targets" />
        <p v-else class="survey-editor__readonly-text">
          发布目标已锁定：{{ form.targets.length }} 项（{{ form.targets.map(t => t.targetName || (t.targetType === 'CLASS' ? '班级' : '学生')).join('、') || '无' }}）
        </p>
      </AppSectionCard>

      <AppToolbarCard v-if="!restricted">
        <div class="survey-editor__section-actions">
          <el-button link type="primary" @click="openLibraryPicker(activeSectionIndex)">从题库选题</el-button>
          <el-button link type="primary" @click="matrixDialogVisible = true">量表模板批量录入</el-button>
          <el-button link type="primary" @click="addSection(SURVEY_RENDER_MODE.LIST)">新增普通章节</el-button>
          <el-button link type="primary" @click="addSection(SURVEY_RENDER_MODE.MATRIX)">新增量表章节</el-button>
        </div>
        <AppReadonlyAnchor class="survey-editor__section-anchors">
          <el-button
            v-for="(section, index) in form.sections"
            :key="section.id ?? index"
            link
            type="primary"
            @click="goToSection(index)"
          >{{ section.title || `第 ${index + 1} 节` }}</el-button>
        </AppReadonlyAnchor>
      </AppToolbarCard>

      <AppEmptyState v-if="!restricted && !form.sections.length" :description="emptyDescription('noData', '章节')" />

      <AppSectionCard v-if="restricted">
        <template #header><h2>问卷内容</h2></template>
        <div class="survey-editor__preview">
          <p v-if="form.description" class="survey-editor__view-description">{{ form.description }}</p>
          <section
            v-for="(section, index) in previewSections"
            :key="section.id ?? index"
            class="survey-editor__view-section"
          >
            <template v-if="isMatrixSection(section.renderMode)">
              <h3>{{ section.title }}</h3>
              <MatrixSection :section="section" :answers="{}" :numbers="previewSectionNumbers[index] ?? []" readonly />
            </template>
            <template v-else>
              <h3>{{ section.title }}</h3>
              <div class="survey-editor__view-questions">
                <div
                  v-for="(question, questionIndex) in section.questions"
                  :key="question.id ?? question.stem"
                  class="survey-editor__view-question"
                >
                  <p>
                    <span
                      v-if="previewSectionNumbers[index]?.[questionIndex]"
                      class="survey-editor__view-index"
                    >{{ previewSectionNumbers[index]?.[questionIndex] }}.</span>
                    {{ question.stem }}
                  </p>
                  <component
                    :is="resolveRenderer(question.type)"
                    :question="question"
                    :model-value="question.type === 'MULTI' ? [] : ''"
                    readonly
                  />
                </div>
              </div>
            </template>
          </section>
          <AppEmptyState v-if="!previewSections.length" :description="emptyDescription('noData', '可查看题目')" />
        </div>
      </AppSectionCard>

      <el-collapse v-if="!restricted" v-model="expandedSections" class="survey-editor__sections">
        <div
          v-for="(section, sectionIndex) in form.sections"
          :id="`survey-editor-section-${sectionIndex}`"
          :key="section.id ?? sectionIndex"
          class="survey-editor__section-anchor"
        >
          <el-collapse-item :name="String(sectionIndex)">
            <template #title>
              <div class="survey-editor__section-summary">
                <strong>{{ section.title || `第 ${sectionIndex + 1} 节` }}</strong>
                <span>{{ section.questions.length }} 题</span>
                <el-button link type="primary" @click.stop="activeSectionIndex = sectionIndex; openLibraryPicker(sectionIndex)">从题库选题</el-button>
                <el-button link type="danger" @click.stop="form.sections.splice(sectionIndex, 1)">删除章节</el-button>
              </div>
            </template>
            <div class="survey-editor__section-head">
              <el-input v-model="section.title" class="survey-editor__section-title" placeholder="章节标题" />
              <el-select
                :model-value="section.renderMode"
                class="app-filter-field"
                @change="(value: unknown) => onRenderModeChange(sectionIndex, value as SurveyRenderMode)"
              >
                <el-option label="普通题目" :value="SURVEY_RENDER_MODE.LIST" />
                <el-option label="量表矩阵" :value="SURVEY_RENDER_MODE.MATRIX" />
              </el-select>
            </div>
            <div class="survey-editor__section-body">
              <SurveyQuestionEditor
                v-for="(question, questionIndex) in section.questions"
                :key="question.id ?? question.sourceQuestionId ?? questionIndex"
                :question="question"
                :render-mode="section.renderMode"
                @update:question="value => updateQuestion(sectionIndex, questionIndex, value)"
                @remove="section.questions.splice(questionIndex, 1)"
              />
              <AppEmptyState v-if="!section.questions.length" :description="emptyDescription('noData', '章节题目')" />
              <el-button link type="primary" @click="addQuestion(sectionIndex)">添加题目</el-button>
            </div>
          </el-collapse-item>
        </div>
      </el-collapse>
    </template>

    <SurveyMatrixTemplateDialog
      v-model:visible="matrixDialogVisible"
      @confirm="onMatrixGenerated"
    />
    <SurveyLibraryPicker v-model:visible="libraryDialogVisible" @select="onLibrarySelected" />
  </div>
</template>

<script setup lang="ts">
import AppErrorState from '@/components/ui/AppErrorState.vue';
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { computed, nextTick, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { resolveBreadcrumbTrail } from '@/router/breadcrumb';
import { ElMessage, ElMessageBox } from 'element-plus';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppReadonlyAnchor from '@/components/ui/AppReadonlyAnchor.vue';
import AppSectionCard from '@/components/ui/AppSectionCard.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';
import MatrixSection from '@/components/survey/MatrixSection.vue';
import { resolveRenderer } from '@/components/survey/renderers';
import SurveyLibraryPicker from '@/views/teacher/components/survey/SurveyLibraryPicker.vue';
import SurveyMatrixTemplateDialog from '@/views/teacher/components/survey/SurveyMatrixTemplateDialog.vue';
import SurveyQuestionEditor from '@/views/teacher/components/survey/SurveyQuestionEditor.vue';
import SurveyTargetSelector from '@/views/teacher/components/survey/SurveyTargetSelector.vue';
import {
  closeSurvey,
  createSurvey,
  getSurveyDetail,
  publishSurvey,
  saveScreeningConfig,
  updateSurvey,
} from '@/api/surveys';
import {
  SURVEY_IDENTITY_MODE,
  SURVEY_QUESTION_TYPE,
  SURVEY_RENDER_MODE,
  SURVEY_STATUS,
} from '@/types/enums';
import type { SurveyRenderMode } from '@/types/enums';
import {
  createLibraryQuestionDrafts,
  isMatrixSection,
  normalizeSections,
  questionMeta,
  surveyStatusLabel,
  surveyStatusTone,
  validateSurveyForPublish,
} from '@/utils/surveyForm';
import type {
  CreateSurveyPayload,
  SurveyDetailView,
  SurveyQuestionDraft,
  SurveySectionDraft,
} from '@/types/survey';

type EditorForm = Omit<SurveyDetailView, 'sections'> & { sections: SurveySectionDraft[] };

const createEmptyForm = (): EditorForm => ({
  id: 0,
  title: '',
  description: '',
  status: SURVEY_STATUS.DRAFT,
  identityMode: SURVEY_IDENTITY_MODE.BIND_LOGIN,
  sections: [],
  targets: [],
  screeningQuestionId: null,
  screeningValidOptionKeys: [],
});

const loadedScreening = ref<string>('');
const screeningSnapshot = () => JSON.stringify({
  id: form.value.screeningQuestionId ?? null,
  keys: form.value.screeningValidOptionKeys ?? [],
});

const route = useRoute();
const router = useRouter();
const form = ref<EditorForm>(createEmptyForm());
const loading = ref(false);
const saving = ref(false);
const publishing = ref(false);
const closing = ref(false);
const savingScreening = ref(false);
const loadError = ref('');
const activeSectionIndex = ref(0);
const matrixDialogVisible = ref(false);
const libraryDialogVisible = ref(false);
const expandedSections = ref<string[]>(['0']);

const isNew = computed(() => !route.params.id);
const closed = computed(() => form.value.status === SURVEY_STATUS.CLOSED);
const restricted = computed(() => !isNew.value && (
  form.value.status === SURVEY_STATUS.PUBLISHED || form.value.status === SURVEY_STATUS.CLOSED));
const pageTitle = computed(() => resolveBreadcrumbTrail(route, undefined, '').at(-1)?.label ?? '编辑问卷');
const previewSections = computed(() => normalizeSections(form.value.sections));
const singleChoiceQuestions = computed(() =>
  form.value.sections.flatMap(section => section.questions).filter(q => q.type === SURVEY_QUESTION_TYPE.SINGLE),
);
const screeningOptions = computed(() => {
  const selected = singleChoiceQuestions.value.find(q => q.id === form.value.screeningQuestionId);
  return selected?.options ?? [];
});
const previewSectionNumbers = computed(() => {
  const groups: number[][] = [];
  for (const meta of questionMeta(previewSections.value)) {
    (groups[meta.sectionIndex] ??= []).push(meta.globalIndex);
  }
  return groups;
});

const goToSection = async (index: number) => {
  const name = String(index);
  if (!expandedSections.value.includes(name)) {
    expandedSections.value = [...expandedSections.value, name];
  }
  await nextTick();
  document.getElementById(`survey-editor-section-${index}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
};

const loadDetail = async () => {
  expandedSections.value = ['0'];
  if (isNew.value) {
    form.value = createEmptyForm();
    loadedScreening.value = screeningSnapshot();
    loadError.value = '';
    return;
  }
  loading.value = true;
  loadError.value = '';
  try {
    const detail = await getSurveyDetail(route.params.id as string);
    form.value = { ...detail, sections: detail.sections as SurveySectionDraft[] };
    loadedScreening.value = screeningSnapshot();
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '问卷加载失败';
  } finally {
    loading.value = false;
  }
};

const addSection = (renderMode: SurveyRenderMode) => {
  form.value.sections.push({
    title: renderMode === SURVEY_RENDER_MODE.MATRIX ? '量表章节' : '普通章节',
    description: '',
    sortOrder: form.value.sections.length + 1,
    renderMode,
    questions: [],
  });
  activeSectionIndex.value = form.value.sections.length - 1;
};

const onRenderModeChange = (sectionIndex: number, value: unknown) => {
  const renderMode = value as SurveyRenderMode;
  form.value.sections[sectionIndex].renderMode = renderMode;
  if (isMatrixSection(renderMode)) {
    form.value.sections[sectionIndex].questions.forEach(question => {
      question.required = true;
    });
  }
};

const addQuestion = (sectionIndex: number) => {
  const section = form.value.sections[sectionIndex];
  if (!section) return;
  section.questions.push({
    type: SURVEY_QUESTION_TYPE.SINGLE,
    stem: '',
    options: [
      { key: 'A', label: '选项 A' },
      { key: 'B', label: '选项 B' },
    ],
    required: isMatrixSection(section.renderMode),
    scoringMode: 'NONE',
    optionScores: {},
  });
};

const updateQuestion = (sectionIndex: number, questionIndex: number, question: SurveyQuestionDraft) => {
  const section = form.value.sections[sectionIndex];
  if (!section) return;
  section.questions[questionIndex] = isMatrixSection(section.renderMode)
    ? { ...question, required: true }
    : question;
};

const onMatrixGenerated = (questions: SurveyQuestionDraft[]) => {
  let sectionIndex = form.value.sections.findIndex(section => isMatrixSection(section.renderMode));
  if (sectionIndex < 0) {
    addSection(SURVEY_RENDER_MODE.MATRIX);
    sectionIndex = activeSectionIndex.value;
  }
  const section = form.value.sections[sectionIndex];
  section.questions.push(...questions.map(question => ({ ...question, required: true })));
};

const openLibraryPicker = (sectionIndex: number) => {
  activeSectionIndex.value = Math.max(0, sectionIndex);
  libraryDialogVisible.value = true;
};

const onLibrarySelected = (questionIds: number[]) => {
  let section = form.value.sections[activeSectionIndex.value];
  if (!section) {
    addSection(SURVEY_RENDER_MODE.LIST);
    section = form.value.sections[activeSectionIndex.value];
  }
  section.questions.push(...createLibraryQuestionDrafts(questionIds));
};

const clearScreeningConfig = () => {
  form.value.screeningQuestionId = null;
  form.value.screeningValidOptionKeys = [];
};

const buildPayload = () => {
  const sections = normalizeSections(form.value.sections);
  const base = {
    title: form.value.title,
    description: form.value.description ?? null,
    startAt: form.value.startAt ?? null,
    endAt: form.value.endAt ?? null,
    sections,
    targets: form.value.targets,
    screeningQuestionId: form.value.screeningQuestionId ?? null,
    screeningValidOptionKeys: form.value.screeningValidOptionKeys ?? [],
  };
  return base;
};

/** 核查配置变化时先确认历史重算；取消返回 false，确认或不变返回 true。 */
const confirmScreeningChange = async (): Promise<boolean> => {
  if (isNew.value || screeningSnapshot() === loadedScreening.value) return true;
  return await ElMessageBox.confirm(
    '修改后历史统计将按新配置重算，是否继续？',
    '提示',
    { confirmButtonText: '继续', cancelButtonText: '取消', type: 'warning' },
  ).then(() => true).catch(() => false);
};

const persist = async (): Promise<number> => {
  const payload = buildPayload();
  const saved = isNew.value
    ? await createSurvey({ ...payload, identityMode: form.value.identityMode } as CreateSurveyPayload)
    : await updateSurvey(route.params.id as string, payload);
  form.value = { ...saved, sections: saved.sections as SurveySectionDraft[] };
  loadedScreening.value = screeningSnapshot();
  return saved.id;
};

const save = async () => {
  if (restricted.value) return;
  if (!(await confirmScreeningChange())) return;
  saving.value = true;
  try {
    await persist();
    ElMessage.success('草稿已保存');
    if (isNew.value) await router.replace(`/teacher/surveys/${form.value.id}/edit`);
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '保存失败');
  } finally {
    saving.value = false;
  }
};

const publish = async () => {
  if (restricted.value) return;
  const problems = validateSurveyForPublish(form.value);
  if (problems.length) {
    ElMessage.error(problems.join('；'));
    return;
  }
  if (!(await confirmScreeningChange())) return;
  publishing.value = true;
  try {
    const id = await persist();
    const published = await publishSurvey(id);
    form.value = { ...published, sections: published.sections as SurveySectionDraft[] };
    ElMessage.success('问卷已发布');
    if (isNew.value) await router.replace(`/teacher/surveys/${id}/edit`);
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '发布失败');
  } finally {
    publishing.value = false;
  }
};

const close = async () => {
  if (restricted.value) return;
  closing.value = true;
  try {
    const result = await closeSurvey(form.value.id);
    form.value = { ...result, sections: result.sections as SurveySectionDraft[] };
    ElMessage.success('问卷已关闭');
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '关闭失败');
  } finally {
    closing.value = false;
  }
};

const saveScreening = async () => {
  if (!restricted.value || savingScreening.value) return;
  if (screeningSnapshot() === loadedScreening.value) return;
  savingScreening.value = true;
  try {
    const saved = await saveScreeningConfig(form.value.id, {
      screeningQuestionId: form.value.screeningQuestionId ?? null,
      screeningValidOptionKeys: form.value.screeningValidOptionKeys ?? [],
    });
    form.value = { ...saved, sections: saved.sections as SurveySectionDraft[] };
    loadedScreening.value = screeningSnapshot();
    ElMessage.success('核查配置已保存');
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '核查配置保存失败');
  } finally {
    savingScreening.value = false;
  }
};

onMounted(loadDetail);
</script>

<style scoped>
.survey-editor__error {
  padding: var(--space-5);
}

.survey-editor__view-tip {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.survey-editor__view-description {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
}

.survey-editor__view-status {
  align-self: center;
}

.survey-editor__basic {
  display: grid;
  grid-template-columns: var(--survey-columns-basic);
  gap: var(--space-3);
}

.survey-editor__basic-description {
  grid-column: 1 / -1;
}

.survey-editor__basic strong {
  display: block;
  margin-top: var(--space-1);
  font-weight: var(--font-weight-medium);
}

.survey-editor__readonly-text {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
}

.survey-editor__screening {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.survey-editor__screening-hint {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  margin: 0;
}

.survey-editor__section-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.survey-editor__add-row {
  grid-column: 1 / -1;
}

.survey-editor__section-anchors {
  display: flex;
  flex-wrap: wrap;
}

.survey-editor__sections {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.survey-editor__section-anchor {
  scroll-margin-top: var(--sticky-page-offset);
}

.survey-editor__section-anchor :deep(.el-collapse-item__header) {
  padding-left: var(--space-4);
  padding-right: var(--space-4);
}

.survey-editor__section-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
}

.survey-editor__section-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  padding-left: var(--space-4);
  padding-right: var(--space-4);
}

.survey-editor__section-title {
  flex: 2 1 calc(var(--space-4) * 15);
  width: auto;
  max-width: var(--survey-max-title);
}

.survey-editor__section-head :deep(.el-select) {
  max-width: var(--survey-max-select);
}

.survey-editor__matrix-summary {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.survey-editor__section-body {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: 0 var(--space-4) var(--space-4);
}

.survey-editor__preview {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.survey-editor__view-section {
  padding: 0;
}

.survey-editor__view-section h3 {
  margin: 0;
}

.survey-editor__view-questions {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.survey-editor__view-question {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.survey-editor__view-section :deep(.survey-matrix) {
  padding: 0;
  background: transparent;
}

@media (max-width: 900px) {
  .survey-editor__basic {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .survey-editor__basic {
    grid-template-columns: minmax(0, 1fr);
  }
}

.survey-editor-page :deep(.survey-library-picker-dialog) {
  width: var(--survey-dialog-library);
}

.survey-editor-page :deep(.survey-matrix-template-dialog) {
  width: var(--survey-dialog-matrix);
}

@media (max-width: 640px) {
  .survey-editor-page :deep(.survey-library-picker-dialog),
  .survey-editor-page :deep(.survey-matrix-template-dialog) {
    width: calc(100vw - var(--space-7));
    max-width: var(--survey-dialog-matrix);
  }
}
</style>
