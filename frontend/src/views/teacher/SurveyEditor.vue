<template>
  <div class="survey-editor-page workbench-page" v-loading="loading">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header survey-editor-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>{{ isNew ? '新建问卷' : '编辑问卷' }}</h1>
            <p>{{ form.title || '未命名问卷' }}</p>
          </div>
          <div class="workbench-header__actions">
            <el-button @click="openPreview">预览</el-button>
            <el-button :loading="saving" @click="save">保存草稿</el-button>
            <el-button type="primary" :loading="publishing" @click="publish">发布</el-button>
            <el-button v-if="form.status === SURVEY_STATUS.PUBLISHED" :loading="closing" @click="close">关闭</el-button>
          </div>
        </div>
      </section>
    </div>

    <div v-if="loadError" class="survey-editor__error">
      <AppEmptyState tone="error" title="问卷加载失败" :description="loadError">
        <template #actions><el-button type="primary" @click="loadDetail">重新加载</el-button></template>
      </AppEmptyState>
    </div>

    <template v-else>
      <AppToolbarCard>
        <div class="survey-editor__basic">
          <label class="app-filter-field--wide">
            <span>问卷标题</span>
            <el-input v-model="form.title" placeholder="请输入问卷标题" />
          </label>
          <label class="app-filter-field--wide">
            <span>说明</span>
            <el-input v-model="form.description" type="textarea" :rows="2" placeholder="可选" />
          </label>
          <label class="app-filter-field">
            <span>开始时间</span>
            <el-input v-model="form.startAt" placeholder="ISO 时间，可空" />
          </label>
          <label class="app-filter-field">
            <span>结束时间</span>
            <el-input v-model="form.endAt" placeholder="ISO 时间，可空" />
          </label>
        </div>
      </AppToolbarCard>

      <AppTableCard>
        <template #header><h2>发布目标</h2></template>
        <SurveyTargetSelector v-model="form.targets" />
      </AppTableCard>

      <AppTableCard>
        <template #header><h2>维度与质检规则</h2></template>
        <div class="survey-editor__dimensions">
          <div v-for="(dimension, index) in form.dimensions" :key="`${dimension.code}-${index}`" class="survey-editor__dimension">
            <el-input v-model="dimension.code" placeholder="维度代码" />
            <el-input v-model="dimension.name" placeholder="维度名称" />
            <el-button link type="danger" @click="form.dimensions.splice(index, 1)">移除</el-button>
          </div>
          <el-button link type="primary" @click="addDimension">新增维度</el-button>
        </div>
        <div class="survey-editor__rules">
          <div v-for="(rule, index) in form.rules" :key="index" class="survey-editor__rule">
            <el-select
              :model-value="rule.ruleType"
              @change="(value: unknown) => updateRule(index, { ruleType: value as SurveyRuleType })"
            >
              <el-option v-for="option in ruleTypeOptions" :key="option.value" :label="option.label" :value="option.value" />
            </el-select>
            <el-input-number
              :model-value="rule.questionId ?? undefined"
              placeholder="题目 ID"
              :min="1"
              controls-position="right"
              @change="(value: number | undefined) => updateRule(index, { questionId: value ?? null })"
            />
            <el-input :model-value="rule.optionKey ?? ''" placeholder="选项键" @update:model-value="(value: string) => updateRule(index, { optionKey: value || null })" />
            <el-input-number
              :model-value="rule.consecutiveCount ?? undefined"
              placeholder="连续题数"
              :min="2"
              controls-position="right"
              @change="(value: number | undefined) => updateRule(index, { consecutiveCount: value ?? null })"
            />
            <el-input-number
              :model-value="rule.compareQuestionId ?? undefined"
              placeholder="对比题 ID"
              :min="1"
              controls-position="right"
              @change="(value: number | undefined) => updateRule(index, { compareQuestionId: value ?? null })"
            />
            <el-input :model-value="rule.compareOptionKey ?? ''" placeholder="对比选项" @update:model-value="(value: string) => updateRule(index, { compareOptionKey: value || null })" />
            <el-button link type="danger" @click="form.rules.splice(index, 1)">移除</el-button>
          </div>
          <el-button link type="primary" @click="addRule">新增规则</el-button>
        </div>
      </AppTableCard>

      <AppToolbarCard>
        <div class="survey-editor__section-actions">
          <el-button @click="openLibraryPicker(activeSectionIndex)">从题库选题</el-button>
          <el-button @click="matrixDialogVisible = true">量表模板批量录入</el-button>
          <el-button type="primary" @click="addSection(SURVEY_RENDER_MODE.LIST)">新增普通章节</el-button>
          <el-button @click="addSection(SURVEY_RENDER_MODE.MATRIX)">新增量表章节</el-button>
        </div>
      </AppToolbarCard>

      <AppEmptyState v-if="!form.sections.length" description="尚未添加章节" />

      <AppTableCard v-for="(section, sectionIndex) in form.sections" :key="section.id ?? sectionIndex">
        <template #header>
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
            <span v-if="isMatrixSection(section.renderMode)" class="survey-editor__matrix-summary">
              {{ section.questions.length }} 题量表（{{ matrixGroupCount(section) }} 组）
            </span>
            <el-button link type="primary" @click="activeSectionIndex = sectionIndex; openLibraryPicker(sectionIndex)">从题库选题</el-button>
            <el-button link type="danger" @click="form.sections.splice(sectionIndex, 1)">删除章节</el-button>
          </div>
        </template>

        <div class="survey-editor__section-body">
          <SurveyQuestionEditor
            v-for="(question, questionIndex) in section.questions"
            :key="question.id ?? question.sourceQuestionId ?? questionIndex"
            :question="question"
            :render-mode="section.renderMode"
            :dimensions="form.dimensions"
            @update:question="value => updateQuestion(sectionIndex, questionIndex, value)"
            @remove="section.questions.splice(questionIndex, 1)"
          />
          <AppEmptyState v-if="!section.questions.length" description="该章节暂无题目" />
          <el-button link type="primary" @click="addQuestion(sectionIndex)">新增题目</el-button>
        </div>
      </AppTableCard>
    </template>

    <SurveyMatrixTemplateDialog
      v-model:visible="matrixDialogVisible"
      :dimensions="form.dimensions"
      @confirm="onMatrixGenerated"
    />
    <SurveyLibraryPicker v-model:visible="libraryDialogVisible" @select="onLibrarySelected" />

    <el-dialog v-model="previewVisible" title="学生视图预览" width="820px">
      <div class="survey-editor__preview">
        <template v-for="(section, index) in previewSections" :key="section.id ?? index">
          <MatrixSection
            v-if="isMatrixSection(section.renderMode)"
            :section="section"
            :answers="{}"
            readonly
          />
          <div v-else class="survey-editor__preview-list">
            <h2>{{ section.title }}</h2>
            <div v-for="question in section.questions" :key="question.id ?? question.stem" class="survey-editor__preview-question">
              <p>{{ question.stem }}</p>
              <component
                :is="resolveRenderer(question.type)"
                :question="question"
                :model-value="question.type === 'MULTI' ? [] : ''"
                readonly
              />
            </div>
          </div>
        </template>
        <AppEmptyState v-if="!previewSections.length" description="暂无可预览题目" />
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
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
  updateSurvey,
} from '@/api/surveys';
import {
  SURVEY_IDENTITY_MODE,
  SURVEY_QUESTION_TYPE,
  SURVEY_RENDER_MODE,
  SURVEY_RULE_TYPE,
  SURVEY_STATUS,
} from '@/types/enums';
import type { SurveyRenderMode, SurveyRuleType } from '@/types/enums';
import {
  createLibraryQuestionDrafts,
  isMatrixSection,
  normalizeSections,
  validateSurveyForPublish,
} from '@/utils/surveyForm';
import type {
  CreateSurveyPayload,
  SurveyDetailView,
  SurveyDimension,
  SurveyQuestionDraft,
  SurveySectionDraft,
  SurveyValidationRule,
} from '@/types/survey';

type EditorForm = Omit<SurveyDetailView, 'sections'> & { sections: SurveySectionDraft[] };

const createEmptyForm = (): EditorForm => ({
  id: 0,
  title: '',
  description: '',
  status: SURVEY_STATUS.DRAFT,
  identityMode: SURVEY_IDENTITY_MODE.BIND_LOGIN,
  dimensions: [],
  rules: [],
  sections: [],
  targets: [],
});

const route = useRoute();
const router = useRouter();
const form = ref<EditorForm>(createEmptyForm());
const loading = ref(false);
const saving = ref(false);
const publishing = ref(false);
const closing = ref(false);
const loadError = ref('');
const activeSectionIndex = ref(0);
const matrixDialogVisible = ref(false);
const libraryDialogVisible = ref(false);
const previewVisible = ref(false);

const isNew = computed(() => !route.params.id);
const ruleTypeOptions = [
  { label: '必选指定选项', value: SURVEY_RULE_TYPE.REQUIRED_OPTION },
  { label: '连续同选项', value: SURVEY_RULE_TYPE.STRAIGHT_LINE },
  { label: '跨题矛盾', value: SURVEY_RULE_TYPE.CONSISTENCY },
];
const previewSections = computed(() => normalizeSections(form.value.sections));

const loadDetail = async () => {
  if (isNew.value) {
    form.value = createEmptyForm();
    loadError.value = '';
    return;
  }
  loading.value = true;
  loadError.value = '';
  try {
    const detail = await getSurveyDetail(route.params.id as string);
    form.value = { ...detail, sections: detail.sections as SurveySectionDraft[] };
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
    dimensionCode: null,
  });
};

const updateQuestion = (sectionIndex: number, questionIndex: number, question: SurveyQuestionDraft) => {
  const section = form.value.sections[sectionIndex];
  if (!section) return;
  section.questions[questionIndex] = isMatrixSection(section.renderMode)
    ? { ...question, required: true }
    : question;
};

const addDimension = () => {
  form.value.dimensions.push({ code: '', name: '' } as SurveyDimension);
};

const addRule = () => {
  form.value.rules.push({ ruleType: SURVEY_RULE_TYPE.REQUIRED_OPTION } as SurveyValidationRule);
};

const updateRule = (index: number, patch: Partial<SurveyValidationRule>) => {
  form.value.rules[index] = { ...form.value.rules[index], ...patch };
};

const matrixGroupCount = (section: SurveySectionDraft): number =>
  new Set(section.questions.map(question => question.dimensionCode).filter(Boolean)).size || 1;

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

const buildPayload = () => {
  const sections = normalizeSections(form.value.sections);
  const base = {
    title: form.value.title,
    description: form.value.description ?? null,
    startAt: form.value.startAt ?? null,
    endAt: form.value.endAt ?? null,
    dimensions: form.value.dimensions,
    rules: form.value.rules,
    sections,
    targets: form.value.targets,
  };
  return base;
};

const persist = async (): Promise<number> => {
  const payload = buildPayload();
  const saved = isNew.value
    ? await createSurvey({ ...payload, identityMode: form.value.identityMode } as CreateSurveyPayload)
    : await updateSurvey(route.params.id as string, payload);
  form.value = { ...saved, sections: saved.sections as SurveySectionDraft[] };
  return saved.id;
};

const save = async () => {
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
  const problems = validateSurveyForPublish(form.value);
  if (problems.length) {
    ElMessage.error(problems.join('；'));
    return;
  }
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
  closing.value = true;
  try {
    const closed = await closeSurvey(form.value.id);
    form.value = { ...closed, sections: closed.sections as SurveySectionDraft[] };
    ElMessage.success('问卷已关闭');
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '关闭失败');
  } finally {
    closing.value = false;
  }
};

const openPreview = () => {
  previewVisible.value = true;
};

onMounted(loadDetail);
</script>

<style scoped>
.survey-editor__error {
  padding: var(--space-5);
}

.survey-editor__basic,
.survey-editor__dimensions,
.survey-editor__rules,
.survey-editor__section-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.survey-editor__dimension,
.survey-editor__rule {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}

.survey-editor__section-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
}

.survey-editor__section-title {
  flex: 2 1 240px;
  width: auto;
}

.survey-editor__matrix-summary {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}

.survey-editor__section-body {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.survey-editor__preview {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.survey-editor__preview-list,
.survey-editor__preview-question {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}
</style>
