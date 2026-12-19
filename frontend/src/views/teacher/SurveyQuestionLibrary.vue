<template>
  <div class="survey-library-page workbench-page survey-compact-sticky" v-loading="loading">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header survey-library-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>题目库</h1>
            <p>维护本校本人的可复用题目，问卷引用后生成独立快照。</p>
          </div>
          <div class="workbench-header__actions">
            <el-button link type="primary" @click="openCreate">新增题目</el-button>
          </div>
        </div>
      </section>

      <AppToolbarCard>
        <div class="survey-library-filters">
          <el-input
            v-model="keyword"
            class="app-search-field"
            clearable
            placeholder="搜索题干"
            @keyup.enter="reload"
          />
          <el-select v-model="type" class="app-filter-field" clearable placeholder="全部题型" @change="reload">
            <el-option v-for="option in typeOptions" :key="option.value" :label="option.label" :value="option.value" />
          </el-select>
          <el-button type="primary" @click="reload">查询</el-button>
        </div>
      </AppToolbarCard>
    </div>

    <!-- D7 / U1：错误态不放入 AppTableCard，表格卡只承载表格 / 分页 / 表格空态 -->
    <div v-if="loadError" class="survey-library__error">
      <AppEmptyState tone="error" title="题目库加载失败" :description="loadError">
        <template #actions><el-button type="primary" @click="fetchData">重新加载</el-button></template>
      </AppEmptyState>
    </div>
    <AppTableCard v-else>
      <el-table :data="rows" empty-text="暂无题目库题目">
        <el-table-column type="index" label="序号" width="48" :index="indexWithPage(page, pageSize)" />
        <el-table-column prop="stem" label="题干" min-width="360" show-overflow-tooltip />
        <el-table-column label="题型" min-width="140">
          <template #default="{ row }">{{ typeLabel(row.type) }}</template>
        </el-table-column>
        <el-table-column label="选项数" min-width="140">
          <template #default="{ row }">{{ row.options?.length ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.surveyQuestionLibrary" align="left" fixed="right">
          <template #default="{ row }">
            <AppActionCell>
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button link type="danger" @click="remove(row.id)">删除</el-button>
            </AppActionCell>
          </template>
        </el-table-column>
      </el-table>
    </AppTableCard>

    <AppListPagination
      v-if="!loadError"
      :page="page"
      :page-size="pageSize"
      :total="total"
      @update:page="value => { page = value; void fetchData() }"
      @size-change="value => { pageSize = value; page = 1; void fetchData() }"
    />

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑题目' : '新增题目'" class="survey-question-library-dialog">
      <div class="survey-library-form">
        <label class="app-filter-field--wide">
          <span>题干</span>
          <el-input v-model="draft.stem" type="textarea" :rows="2" />
        </label>
        <label class="app-filter-field">
          <span>题型</span>
          <el-select v-model="draft.type">
            <el-option v-for="option in typeOptions" :key="option.value" :label="option.label" :value="option.value" />
          </el-select>
        </label>
        <label class="app-filter-field">
          <span>计分口径</span>
          <el-select v-model="draft.scoringMode">
            <el-option v-for="mode in scoringModes" :key="mode" :label="mode" :value="mode" />
          </el-select>
        </label>
        <label v-if="draft.type === SURVEY_QUESTION_TYPE.MULTI" class="app-filter-field">
          <span>最多可选</span>
          <el-input-number v-model="draft.maxSelect" :min="1" :max="Math.max(1, draft.options.length)" controls-position="right" />
        </label>
        <label v-if="draft.type === SURVEY_QUESTION_TYPE.MULTI" class="app-filter-field">
          <span>排他项</span>
          <el-select v-model="draft.exclusiveOptionKey" clearable placeholder="无">
            <el-option v-for="option in draft.options" :key="option.key" :label="option.label" :value="option.key" />
          </el-select>
        </label>

        <div class="survey-library-form__options">
          <div v-for="(option, index) in draft.options" :key="`${option.key}-${index}`" class="survey-library-form__option">
            <el-input v-model="option.key" placeholder="选项键" />
            <el-input v-model="option.label" placeholder="选项文案" />
            <el-input-number v-model="draft.optionScores[option.key]" :min="0" :max="7" controls-position="right" />
            <el-button link type="danger" @click="draft.options.splice(index, 1)">移除</el-button>
          </div>
          <el-button link type="primary" @click="addOption">新增选项</el-button>
        </div>
      </div>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ACTION_COLUMN_WIDTHS } from '@/utils/actionColumnWidth';
import { onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';
import {
  createSurveyLibraryQuestion,
  deleteSurveyLibraryQuestion,
  listSurveyLibraryQuestions,
  updateSurveyLibraryQuestion,
} from '@/api/surveys';
import { SURVEY_QUESTION_TYPE } from '@/types/enums';
import { indexWithPage } from '@/utils/tableIndex';
import type { LibraryQuestionItem, SaveLibraryQuestionPayload, SurveyScoringMode } from '@/types/survey';

const rows = ref<LibraryQuestionItem[]>([]);
const keyword = ref('');
const type = ref('');
const page = ref(1);
const pageSize = ref(10);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const loadError = ref('');
const dialogVisible = ref(false);
const editingId = ref<number | null>(null);

const typeOptions = [
  { label: '单选题', value: SURVEY_QUESTION_TYPE.SINGLE },
  { label: '多选题', value: SURVEY_QUESTION_TYPE.MULTI },
  { label: '文本题', value: SURVEY_QUESTION_TYPE.TEXT },
];
const scoringModes: SurveyScoringMode[] = ['NONE', 'LIKERT', 'CUSTOM'];

const createDraft = (): SaveLibraryQuestionPayload => ({
  type: SURVEY_QUESTION_TYPE.SINGLE,
  stem: '',
  options: [
    { key: 'A', label: '选项 A' },
    { key: 'B', label: '选项 B' },
  ],
  maxSelect: null,
  exclusiveOptionKey: null,
  scoringMode: 'NONE',
  optionScores: {},
});

const draft = reactive<SaveLibraryQuestionPayload>(createDraft());

const typeLabel = (value: string) => typeOptions.find(option => option.value === value)?.label ?? value;

const fetchData = async () => {
  loading.value = true;
  loadError.value = '';
  try {
    const result = await listSurveyLibraryQuestions({
      page: page.value,
      pageSize: pageSize.value,
      keyword: keyword.value || undefined,
      type: type.value || undefined,
    });
    rows.value = result.list;
    total.value = result.total;
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '题目库加载失败';
  } finally {
    loading.value = false;
  }
};

const reload = () => {
  page.value = 1;
  void fetchData();
};

const resetDraft = (item?: LibraryQuestionItem) => {
  Object.assign(draft, createDraft());
  editingId.value = item?.id ?? null;
  if (!item) return;
  Object.assign(draft, {
    type: item.type,
    stem: item.stem,
    options: item.options.map(option => ({ ...option })),
    maxSelect: item.maxSelect ?? null,
    exclusiveOptionKey: item.exclusiveOptionKey ?? null,
    scoringMode: item.scoringMode,
    optionScores: { ...item.optionScores },
  });
};

const openCreate = () => {
  resetDraft();
  dialogVisible.value = true;
};

const openEdit = (item: LibraryQuestionItem) => {
  resetDraft(item);
  dialogVisible.value = true;
};

const addOption = () => {
  const key = String.fromCharCode(65 + draft.options.length);
  draft.options.push({ key, label: `选项 ${key}` });
};

const save = async () => {
  saving.value = true;
  try {
    if (editingId.value) {
      await updateSurveyLibraryQuestion(editingId.value, { ...draft });
    } else {
      await createSurveyLibraryQuestion({ ...draft });
    }
    dialogVisible.value = false;
    ElMessage.success('题目已保存');
    await fetchData();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '保存失败');
  } finally {
    saving.value = false;
  }
};

const remove = async (id: number) => {
  await ElMessageBox.confirm('删除仅移除题库题目，不影响已加入问卷的题目。确认删除？', '提示', { type: 'warning' });
  try {
    await deleteSurveyLibraryQuestion(id);
    ElMessage.success('题目已删除');
    await fetchData();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '删除失败');
  }
};

onMounted(fetchData);
</script>

<style scoped>
.survey-library-filters {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.survey-library__error {
  padding: var(--space-4);
}

.survey-library-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.survey-library-form__option {
  display: grid;
  grid-template-columns: var(--survey-columns-library);
  gap: var(--space-2);
  align-items: center;
}

.survey-library-page :deep(.survey-question-library-dialog) {
  width: var(--survey-dialog-matrix);
}

@media (max-width: 640px) {
  .survey-library-page :deep(.survey-question-library-dialog) {
    width: calc(100vw - var(--space-7));
    max-width: var(--survey-dialog-matrix);
  }
}
</style>
