<template>
  <div class="page question-console workbench-page">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header question-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1 class="question-console__title">题库管理台</h1>
            <p class="question-console__subtitle">统一检索、维护和校验题库资产。</p>
          </div>
          <div class="workbench-header__actions question-console__hero-actions">
            <el-button class="question-console__ghost-button" @click="openPickerDialog">挑选题目配置</el-button>
            <el-button link type="primary" @click="resetFilters">清空筛选</el-button>
            <el-button class="question-console__ghost-button" @click="importVisible = true">批量导入</el-button>
            <el-button type="primary" class="question-console__primary-button" @click="openCreateDialog">
              新增题目
            </el-button>
          </div>
        </div>

        <div class="workbench-meta question-meta">
          <span class="workbench-meta__item"><strong>{{ p.total.value }}</strong> 题库总量</span>
          <span class="workbench-meta__item"><strong>{{ hardQuestionCount }}</strong> 高难度</span>
          <span class="workbench-meta__item workbench-meta__item--accent"><strong>{{ incompleteQuestionCount }}</strong> 待完善</span>
        </div>
      </section>

      <AppToolbarCard>
        <div class="question-console__filter-header">
          <div>
            <p class="question-console__section-kicker">高级筛选</p>
            <h2 class="question-console__section-title">题目资产筛选台</h2>
          </div>
          <div class="question-console__filter-summary">
            <span class="question-console__summary-text">{{ filterSummaryText }}</span>
          </div>
        </div>

        <div class="question-console__filters-grid">
          <label class="question-console__field">
            <span class="question-console__field-label">关键词检索</span>
            <el-input :model-value="filterText('keyword')" clearable placeholder="按编码、题干、解析内容搜索" @input="onKeywordInput" />
          </label>

          <label class="question-console__field">
            <span class="question-console__field-label">题型</span>
            <el-select :model-value="filterText('type')" clearable placeholder="全部题型" @change="onTypeChange">
              <el-option v-for="item in typeOptions" :key="item" :label="typeLabelMap[item]" :value="item" />
            </el-select>
          </label>

          <label class="question-console__field">
            <span class="question-console__field-label">难度</span>
            <el-select :model-value="filterText('difficulty')" clearable placeholder="全部难度" @change="onDifficultyChange">
              <el-option v-for="item in difficultyOptions" :key="item" :label="difficultyLabelMap[item]" :value="item" />
            </el-select>
          </label>

          <label class="question-console__field">
            <span class="question-console__field-label">来源</span>
            <el-select :model-value="filterText('source')" clearable placeholder="全部来源" @change="onSourceChange">
              <el-option v-for="item in sourceFilterOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
          </label>

          <div class="question-console__quick-tags">
            <span class="question-console__field-label">快捷视图</span>
            <div class="question-console__quick-tag-list">
              <button
                v-for="view in quickViews"
                :key="view.key"
                type="button"
                class="question-console__quick-tag"
                :class="{ 'is-active': activeQuickView === view.key }"
                @click="applyQuickView(view.key)"
              >
                {{ view.label }}
              </button>
            </div>
          </div>
        </div>
      </AppToolbarCard>
    </div>

    <section class="question-console__config-shell">
      <div class="question-console__config-header">
        <div>
          <p class="question-console__section-kicker">题目配置暂存区</p>
          <h2 class="question-console__section-title">当前页选题与配置清单</h2>
          <p class="question-console__config-subtitle">
            这里承接“挑选题目配置”对话框带回的题目，继续在当前题库页微调顺序与分值；若要改题干或答案，可直接回到本页编辑对应题目资产。
          </p>
        </div>
        <div class="question-console__table-meta">
          <span class="question-console__table-count">已暂存 {{ configuredQuestions.length }} 题</span>
          <span class="question-console__summary-chip">页面内真实复用 QuestionConfigList</span>
        </div>
      </div>

      <QuestionConfigList
        :items="configuredQuestions"
        @edit="editConfiguredQuestion"
        @remove="removeConfiguredQuestion"
        @reorder="handleConfiguredQuestionsReorder"
        @score-change="handleConfiguredQuestionScoreChange"
      />
    </section>

    <AppTableCard>
      <div class="question-console__table-header">
        <div>
          <p class="question-console__section-kicker">资产目录</p>
          <h2 class="question-console__section-title">题目资产目录</h2>
        </div>
        <div class="question-console__table-meta">
          <span class="question-console__table-count">显示 {{ p.rows.value.length }} / {{ p.total.value }}</span>
          <span class="question-console__summary-chip">高密度教师视图</span>
          <span class="question-console__summary-chip">保留真实新增/编辑/删除链路</span>
        </div>
      </div>

      <el-table
        :data="p.rows.value"
        v-loading="loading"
        empty-text="暂无题目数据"
        class="question-console__table"
        :header-cell-style="headerCellStyle"
        @sort-change="p.onSortChange"
      >
        <el-table-column prop="code" label="资产标识" min-width="220" sortable="custom">
          <template #default="{ row }">
            <div class="question-row__identity">
              <div class="question-row__identity-main">{{ row.code }}</div>
              <div class="question-row__identity-tags">
                <span class="question-chip question-chip--type">{{ getTypeLabel(row.type) }}</span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="来源" width="140">
          <template #default="{ row }">
            <span class="question-chip question-chip--source">{{ getSourceLabel(row.sourceType) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="题干内容" min-width="360">
          <template #default="{ row }">
            <div class="question-row__stem">
              <p class="question-row__stem-text">{{ row.stem }}</p>
              <p class="question-row__stem-subtext">
                {{ row.analysisText?.trim() ? `解析摘要：${summarizeText(row.analysisText, 56)}` : '当前未填写题目解析，建议补全教师讲评与评分依据。' }}
              </p>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="校验指标" min-width="240">
          <template #default="{ row }">
            <div class="question-row__metrics">
              <div class="question-row__difficulty">
                <span class="question-row__difficulty-label">难度 {{ getDifficultyLabel(row.difficulty) }}</span>
                <div class="question-row__difficulty-stars">
                  <span
                    v-for="star in 3"
                    :key="star"
                    class="question-row__difficulty-star"
                    :class="{ 'is-filled': star <= getDifficultyLevel(row.difficulty) }"
                  >
                    ★
                  </span>
                </div>
              </div>
              <div class="question-row__metric-list">
                <span class="question-row__metric-pill">{{ getOptionsCount(row) }} 选项</span>
                <span class="question-row__metric-pill">{{ getAnswerCount(row) }} 答案项</span>
                <span class="question-row__metric-pill">{{ row.analysisText?.trim() ? '含解析' : '缺解析' }}</span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="健康状态" min-width="180">
          <template #default="{ row }">
            <div class="question-row__health">
              <div class="question-row__health-line">
                <span class="question-row__health-dot" :class="getHealthStatus(row).dotClass"></span>
                <span class="question-row__health-text" :class="getHealthStatus(row).textClass">{{ getHealthStatus(row).label }}</span>
              </div>
              <div class="question-row__health-bar">
                <span class="question-row__health-bar-fill" :class="getHealthStatus(row).barClass" :style="{ width: `${getHealthStatus(row).progress}%` }"></span><!-- 动态值：按题目健康度分值计算宽度 -->
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="180" align="right" fixed="right">
          <template #default="{ row }">
            <div class="question-row__actions">
              <button type="button" class="question-row__icon-button" title="编辑题目" @click="openEditDialog(row)">
                <span class="material-symbols-outlined">edit</span>
              </button>
              <button type="button" class="question-row__icon-button question-row__icon-button--neutral" title="复制编码" @click="copyCode(row.code)">
                <span class="material-symbols-outlined">content_copy</span>
              </button>
              <button type="button" class="question-row__icon-button question-row__icon-button--danger" title="删除题目" @click="remove(row.id)">
                <span class="material-symbols-outlined">delete</span>
              </button>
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
    </AppTableCard>

    <QuestionEditorDialog
      v-model:visible="dialogVisible"
      class="question-dialog"
      :initial-question="currentEditorQuestion"
      :loading="submitting"
      :editing="Boolean(editingId)"
      :description="editorDescription"
      :submit-text="editingId ? '保存题目' : '创建题目'"
      :show-asset-fields="true"
      :show-config-fields="false"
      :subject-options="subjectOptions"
      v-model:subject-id="subjectId"
      @saved="submit"
    />

    <QuestionPickerDialog v-model:visible="pickerVisible" @confirm="applyPickedQuestions" />

    <QuestionImportDialog v-model:visible="importVisible" :subject-id="importSubjectId" @imported="fetchData" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { createQuestion, deleteQuestion, listQuestions, updateQuestion } from '@/api/questions';
import { listSubjects } from '@/api/admin';
import type { AdminSubject } from '@/types/admin';
import QuestionConfigList from '@/components/question-config/QuestionConfigList.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { usePagedList } from '@/composables/usePagedList';
import { isQuestionType, type CreateQuestionPayload, type QuestionDifficulty, type QuestionItem, type QuestionType } from '@/types/question';
import type { ConfiguredQuestionItem } from '@/types/question-config';
import { buildQuestionPayloadFromDraft, normalizeQuestionType } from '@/components/typed-editor/adapters/questionAdapter';
import { defaultScoreByType } from '@/constants/questionScoreDefaults';
import { parseQuestionAnswerArray } from '@/components/typed-editor/hydrators/fromQuestion';
import { resequenceConfiguredQuestions } from '@/utils/questionConfig';
import { QUESTION_TYPED_EDITOR_KIND_OPTIONS, TYPED_EDITOR_LABELS } from '@/components/typed-editor/constants';
import QuestionEditorDialog, {
  type QuestionEditorDialogSubmitPayload,
  type QuestionEditorDialogValue,
} from '@/components/question-config/QuestionEditorDialog.vue';
import QuestionPickerDialog from '@/components/question-config/QuestionPickerDialog.vue';
import QuestionImportDialog from '@/components/question-config/QuestionImportDialog.vue';

type QuickViewKey = 'ALL' | 'INCOMPLETE' | 'HARD' | 'OBJECTIVE';
type SourceFilterKey = 'MANUAL' | 'HOMEWORK_INLINE' | 'LAB_STEP' | 'UNKNOWN';

interface HealthStatus {
  label: string;
  progress: number;
  dotClass: string;
  textClass: string;
  barClass: string;
}

interface QuestionFormState {
  code: string;
  type: QuestionType;
  stem: string;
  difficulty: QuestionDifficulty;
  analysisText: string;
}

const typeOptions: QuestionType[] = [...QUESTION_TYPED_EDITOR_KIND_OPTIONS];
const difficultyOptions: QuestionDifficulty[] = ['EASY', 'MEDIUM', 'HARD'];
const typeLabelMap: Record<QuestionType, string> = TYPED_EDITOR_LABELS;

const difficultyLabelMap: Record<QuestionDifficulty, string> = {
  EASY: '基础',
  MEDIUM: '进阶',
  HARD: '挑战',
};

/** 题目来源文案：MANUAL/HOMEWORK_INLINE/LAB_STEP，空值视为历史或未知来源 */
const sourceLabelMap: Record<string, string> = {
  MANUAL: '手工创建',
  HOMEWORK_INLINE: '作业内联题',
  LAB_STEP: '实验题项',
};

const sourceFilterOptions: Array<{ value: SourceFilterKey; label: string }> = [
  { value: 'MANUAL', label: '手工创建' },
  { value: 'HOMEWORK_INLINE', label: '作业内联题' },
  { value: 'LAB_STEP', label: '实验题项' },
  { value: 'UNKNOWN', label: '历史/未知' },
];

const loading = ref(false);
const submitting = ref(false);
const dialogVisible = ref(false);
const pickerVisible = ref(false);
const importVisible = ref(false);
const editingId = ref<number | null>(null);
const rows = ref<QuestionItem[]>([]);
const configuredQuestions = ref<ConfiguredQuestionItem[]>([]);
const form = reactive<QuestionFormState>({
  code: '',
  type: 'SINGLE',
  stem: '',
  difficulty: 'EASY',
  analysisText: '',
});
const p = usePagedList<QuestionItem>({
  fetch: async query => {
    const result = await listQuestions(query);
    rows.value = result.list;
    return result;
  },
  defaultSortBy: 'code',
  defaultSortDir: 'asc',
});
const filterText = (key: string): string => {
  const value = p.filters.value[key];
  return typeof value === 'string' ? value : '';
};

const subjectOptions = ref<AdminSubject[]>([]);
const subjectId = ref(0);
// 导入是独立的新建动作，编辑态把 subjectId 置 0（保持原值）不影响导入
const importSubjectId = computed(() => subjectId.value || subjectOptions.value[0]?.id || 0);
const fetchSubjects = async () => {
  subjectOptions.value = await listSubjects('ACTIVE');
  subjectId.value = subjectOptions.value[0]?.id ?? 0;
};

const headerCellStyle = {
  background: '#f8fafc',
  color: '#64748b',
  fontWeight: '700',
  textTransform: 'uppercase',
  fontSize: '12px',
  letterSpacing: '0.08em',
};

const quickViews: Array<{ key: QuickViewKey; label: string }> = [
  { key: 'ALL', label: '全部资产' },
  { key: 'INCOMPLETE', label: '待完善' },
  { key: 'HARD', label: '高难度' },
  { key: 'OBJECTIVE', label: '客观题' },
];

const hardQuestionCount = computed(() => rows.value.filter(item => item.difficulty === 'HARD').length);
const incompleteQuestionCount = computed(
  () => rows.value.filter(item => !item.analysisText?.trim() || !hasRequiredAnswerStructure(item)).length,
);
const currentEditorQuestion = computed<QuestionEditorDialogValue | null>(() => {
  if (!dialogVisible.value) {
    return null;
  }

  return {
    localId: editingId.value ? `question-${editingId.value}` : 'question-new',
    questionBankId: editingId.value,
    sourceType: 'INLINE',
    questionType: form.type,
    stem: form.stem,
    sortOrder: 1,
    score: defaultScoreByType(form.type),
    options: editingId.value
      ? parseQuestionAnswerArray(rows.value.find(item => item.id === editingId.value)?.optionsJson ?? null).map((option, index) => {
          if (option && typeof option === 'object') {
            const record = option as Record<string, unknown>;
            return {
              key: String(record.key ?? String.fromCharCode(65 + index)),
              label: String(record.content ?? record.label ?? record.text ?? ''),
            };
          }

          return {
            key: String.fromCharCode(65 + index),
            label: String(option ?? ''),
          };
        })
      : null,
    answerJson: editingId.value ? rows.value.find(item => item.id === editingId.value)?.answerJson ?? '[]' : '[]',
    scoringConfigJson: null,
    code: form.code,
    difficulty: form.difficulty,
    analysisText: form.analysisText,
  };
});

/** 编辑弹窗顶部说明：区分新建与编辑，编辑时明确快照影响范围 */
const editorDescription = computed(() =>
  editingId.value
    ? '修改仅影响后续新引用，已生成的作业/考试/实验快照不受影响。'
    : '按题型直接维护题干、答案和结构数据，保存时统一组装 API 所需字段。',
);

const filterSummaryText = computed(() => {
  const parts: string[] = [];
  const type = filterText('type');
  const difficulty = filterText('difficulty');
  const source = filterText('source');
  const keyword = filterText('keyword');
  const quickView = filterText('quickView');
  if (type) {
    parts.push(`题型 ${getTypeLabel(type)}`);
  }
  if (difficulty) {
    parts.push(`难度 ${getDifficultyLabel(difficulty)}`);
  }
  if (source) {
    const matchedSource = sourceFilterOptions.find(option => option.value === source);
    if (matchedSource) {
      parts.push(`来源 ${matchedSource.label}`);
    }
  }
  if (keyword.trim()) {
    parts.push(`关键词“${keyword.trim()}”`);
  }
  if (quickView && quickView !== 'ALL') {
    const currentQuickView = quickViews.find(view => view.key === quickView);
    if (currentQuickView) {
      parts.push(currentQuickView.label);
    }
  }

  return parts.length ? `已应用：${parts.join(' / ')}` : '未启用附加筛选';
});

const activeQuickView = computed<QuickViewKey>(() => {
  const value = filterText('quickView');
  return (quickViews.some(view => view.key === value) ? value : 'ALL') as QuickViewKey;
});

const resetForm = () => {
  form.code = '';
  form.type = 'SINGLE';
  form.stem = '';
  form.difficulty = 'EASY';
  form.analysisText = '';
  editingId.value = null;
  // 新建态恢复默认学科，编辑态的「保持原值」0 不残留
  subjectId.value = subjectOptions.value[0]?.id ?? 0;
};

const resetFilters = () => {
  p.setFilter('type', undefined);
  p.setFilter('difficulty', undefined);
  p.setFilter('keyword', '');
  p.setFilter('source', undefined);
  p.setFilter('quickView', undefined);
  void p.onFilterChange();
};

const fetchData = async () => {
  loading.value = true;
  try {
    await p.load();
    rows.value = p.rows.value;
  } finally {
    loading.value = false;
  }
};

const onFilterInput = (key: string, value: unknown) => {
  p.setFilter(key, typeof value === 'string' && value ? value : undefined);
  void p.onFilterChange();
};
const onKeywordInput = (value: string) => onFilterInput('keyword', value);
const onTypeChange = (value: unknown) => onFilterInput('type', value);
const onDifficultyChange = (value: unknown) => onFilterInput('difficulty', value);
const onSourceChange = (value: unknown) => onFilterInput('source', value);

const openCreateDialog = () => {
  resetForm();
  dialogVisible.value = true;
};

const openPickerDialog = () => {
  pickerVisible.value = true;
};

const openEditDialog = (row: QuestionItem) => {
  editingId.value = row.id;
  form.code = row.code;
  form.type = normalizeQuestionType(row.type);
  form.stem = row.stem;
  form.difficulty = isQuestionDifficulty(row.difficulty) ? row.difficulty : 'EASY';
  form.analysisText = row.analysisText;
  // 详情不含 subjectId；编辑态默认「保持原值」，用户主动改选才提交新值
  subjectId.value = 0;
  dialogVisible.value = true;
};

const applyPickedQuestions = (items: ConfiguredQuestionItem[]) => {
  configuredQuestions.value = resequenceConfiguredQuestions(items);
  ElMessage.success(`已带入 ${items.length} 道题目配置`);
};

const handleConfiguredQuestionsReorder = (items: ConfiguredQuestionItem[]) => {
  configuredQuestions.value = items;
};

const handleConfiguredQuestionScoreChange = ({ localId, score }: { localId: string; score: number }) => {
  configuredQuestions.value = configuredQuestions.value.map(item => (item.localId === localId ? { ...item, score } : item));
};

const removeConfiguredQuestion = (localId: string) => {
  configuredQuestions.value = resequenceConfiguredQuestions(
    configuredQuestions.value.filter(item => item.localId !== localId),
  );
};

const editConfiguredQuestion = (item: ConfiguredQuestionItem) => {
  if (!item.questionBankId) {
    ElMessage.info('当前配置未绑定题库题目，暂不能跳转编辑。');
    return;
  }

  const matchedRow = rows.value.find(row => row.id === item.questionBankId);
  if (!matchedRow) {
    ElMessage.warning('未在当前题库列表中找到该题目，请先刷新后重试。');
    return;
  }

  openEditDialog(matchedRow);
};

const buildPayload = (editorPayload: QuestionEditorDialogSubmitPayload): CreateQuestionPayload => ({
  ...buildQuestionPayloadFromDraft(editorPayload.draft, {
    code: editorPayload.code,
    type: editorPayload.type,
    difficulty: editorPayload.difficulty,
    analysisText: editorPayload.analysisText,
  }),
  subjectId: subjectId.value,
});

const submit = async (editorPayload: QuestionEditorDialogSubmitPayload) => {
  // 新建必填：学科列表为空或加载失败时本地拦截，不带 subjectId=0 提交
  if (!editingId.value && !subjectId.value) {
    ElMessage.warning('请先在学科管理中启用至少一个 ACTIVE 学科');
    return;
  }

  submitting.value = true;
  try {
    const payload = buildPayload(editorPayload);

    if (editingId.value) {
      // 编辑态选中「保持原值」时省略 subjectId，避免覆盖历史 NULL / 原学科
      const { subjectId: _omitted, ...rest } = payload;
      await updateQuestion(editingId.value, subjectId.value ? payload : rest);
      ElMessage.success('题目更新成功');
    } else {
      await createQuestion(payload);
      ElMessage.success('题目创建成功');
    }
    dialogVisible.value = false;
    resetForm();
    await fetchData();
  } finally {
    submitting.value = false;
  }
};

const remove = async (id: number) => {
  await ElMessageBox.confirm('删除题目后无法恢复；已生成的作业/考试/实验快照不受影响，是否继续？', '删除确认', { type: 'warning' });
  await deleteQuestion(id);
  ElMessage.success('题目删除成功');
  await fetchData();
};

const applyQuickView = (view: QuickViewKey) => {
  p.setFilter('quickView', activeQuickView.value === view ? undefined : view);
  void p.onFilterChange();
};

const copyCode = async (code: string) => {
  try {
    await navigator.clipboard.writeText(code);
    ElMessage.success('题目编码已复制');
  } catch {
    ElMessage.warning('当前环境不支持复制，请手动复制题目编码');
  }
};

const getTypeLabel = (type: string) => (isQuestionType(type) ? typeLabelMap[type] : type);

const getSourceLabel = (sourceType?: string | null) =>
  (sourceType ? sourceLabelMap[sourceType] ?? sourceType : '历史/未知');

const getDifficultyLabel = (difficulty: string) =>
  isQuestionDifficulty(difficulty) ? difficultyLabelMap[difficulty] : difficulty;

const getDifficultyLevel = (difficulty: string) => {
  if (difficulty === 'HARD') {
    return 3;
  }
  if (difficulty === 'MEDIUM') {
    return 2;
  }
  return 1;
};

const summarizeText = (text: string, limit: number) => {
  const normalized = text.trim();
  return normalized.length > limit ? `${normalized.slice(0, limit)}…` : normalized;
};

const requiresOptions = (item: QuestionItem) => ['SINGLE', 'MULTI', 'JUDGE'].includes(item.type) && getOptionsCount(item) === 0;

const hasFillAnswers = (item: QuestionItem) => {
  if (item.type !== 'FILL') {
    return true;
  }

  const blanks = parseQuestionAnswerArray(item.answerJson);
  return blanks.length > 0 && blanks.every(blank => {
    if (!blank || typeof blank !== 'object') {
      return false;
    }
    const record = blank as Record<string, unknown>;
    const answers = Array.isArray(record.answers) ? record.answers : [];
    return answers.some(answer => String(answer ?? '').trim().length > 0);
  });
};

const hasSubjectiveAnswer = (item: QuestionItem) => {
  if (item.type !== 'SHORT') {
    return true;
  }

  return parseQuestionAnswerArray(item.answerJson).some(answer => String(answer ?? '').trim().length > 0);
};

const hasRequiredAnswerStructure = (item: QuestionItem) => {
  if (requiresOptions(item)) {
    return false;
  }

  if (!hasFillAnswers(item)) {
    return false;
  }

  if (!hasSubjectiveAnswer(item)) {
    return false;
  }

  return true;
};

const getOptionsCount = (item: QuestionItem) => parseQuestionAnswerArray(item.optionsJson).length;

const getAnswerCount = (item: QuestionItem) => parseQuestionAnswerArray(item.answerJson).length;

const getHealthStatus = (item: QuestionItem): HealthStatus => {
  const hasAnalysis = Boolean(item.analysisText?.trim());
  const hasRequiredAnswerData = hasRequiredAnswerStructure(item);

  if (hasAnalysis && hasRequiredAnswerData) {
    return {
      label: '结构完整',
      progress: 100,
      dotClass: 'is-complete',
      textClass: 'is-complete',
      barClass: 'is-complete',
    };
  }

  if (hasAnalysis || hasRequiredAnswerData) {
    return {
      label: '待补充',
      progress: 66,
      dotClass: 'is-warning',
      textClass: 'is-warning',
      barClass: 'is-warning',
    };
  }

  return {
    label: '草稿结构',
    progress: 36,
    dotClass: 'is-draft',
    textClass: 'is-draft',
    barClass: 'is-draft',
  };
};

const isQuestionDifficulty = (value: string): value is QuestionDifficulty =>
  difficultyOptions.includes(value as QuestionDifficulty);

onMounted(() => {
  resetForm();
  void fetchSubjects().catch(() => { subjectOptions.value = []; });
  void fetchData();
});
</script>

<style scoped>
.question-console {
  gap: 16px;
}

.question-console__config-shell {
  border: 1px solid var(--color-border);
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(248, 250, 252, 0.96));
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.06);
}

.question-console__section-kicker {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
}

.question-console__filter-header,
.question-console__config-header,
.question-console__table-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 20px;
}

.question-console__title {
  margin: 0;
  font-size: var(--font-size-3xl);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
  letter-spacing: var(--letter-spacing-tight);
}

.question-console__subtitle {
  margin: 8px 0 0;
  max-width: 720px;
  color: var(--color-text-secondary);
  font-size: var(--font-size-md);
  line-height: var(--line-height-body);
}

.question-console__hero-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
}

.question-console__ghost-button,
.question-console__primary-button {
  min-height: 42px;
  padding-inline: 18px;
  font-weight: 700;
}

.question-console__ghost-button {
  border-color: var(--color-border-strong);
  color: #334155;
  background: var(--color-surface);
}

.question-console__primary-button {
  border-color: var(--color-brand-teacher);
  background: linear-gradient(135deg, var(--color-brand-teacher), #115e59);
}

.question-console__config-shell {
  padding: 18px 20px;
}

.question-console__config-subtitle {
  margin: 8px 0 0;
  max-width: 760px;
  color: var(--color-text-secondary);
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
}

.question-console__section-title {
  margin: 6px 0 0;
  color: var(--color-text-primary);
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--letter-spacing-tight);
}

.question-console__filter-summary,
.question-console__table-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}

.question-console__summary-chip {
  display: inline-flex;
  align-items: center;
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--color-border);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--letter-spacing-wide);
  text-transform: uppercase;
}

.question-console__summary-text,
.question-console__table-count {
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
  font-weight: 600;
}

.question-console__filters-grid {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: var(--space-3);
  margin-top: var(--space-4);
}

.question-console__field,
.question-console__quick-tags {
  display: flex;
  flex: 0 0 140px;
  width: 140px;
  min-width: 0;
  flex-direction: column;
  gap: var(--space-3);
}

.question-console__filters-grid > .question-console__field:first-child {
  flex: 0 0 260px;
  width: 260px;
}

.question-console__field :deep(.el-select),
.question-console__field :deep(.el-input) {
  width: 100%;
}

.question-console__field-label {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
}

.question-console__quick-tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.question-console__quick-tag {
  min-height: 40px;
  padding: 0 14px;
  border: 1px solid var(--color-border-strong);
  border-radius: 12px;
  background: var(--color-surface);
  color: #334155;
  font-size: var(--font-size-sm);
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s ease;
}

.question-console__quick-tag.is-active {
  border-color: #99f6e4;
  background: #ccfbf1;
  color: #115e59;
}

.question-console__table {
  margin-top: 14px;
}

.question-row__identity {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.question-row__identity-main {
  color: var(--color-brand-teacher);
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-bold);
  font-family: 'DM Sans', 'Inter', sans-serif;
  letter-spacing: var(--letter-spacing-wide);
}

.question-row__identity-tags,
.question-row__metric-list,
.question-row__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.question-chip,
.question-row__metric-pill {
  display: inline-flex;
  align-items: center;
  min-height: 24px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
}

.question-chip--type {
  background: #dbeafe;
  color: var(--color-info);
}

.question-chip--score {
  background: #ecfeff;
  color: var(--color-brand-teacher);
}

.question-chip--source {
  background: var(--color-bg-subtle);
  color: var(--color-text-secondary);
}

.question-row__stem {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.question-row__stem-text {
  margin: 0;
  color: #1e293b;
  font-size: var(--font-size-md);
  line-height: var(--line-height-body);
  font-weight: 600;
}

.question-row__stem-subtext {
  margin: 0;
  color: var(--color-text-placeholder);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.question-row__metrics,
.question-row__health {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.question-row__difficulty {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.question-row__difficulty-label {
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.question-row__difficulty-stars {
  display: flex;
  gap: 4px;
}

.question-row__difficulty-star {
  color: var(--color-border-strong);
  font-size: var(--font-size-md);
}

.question-row__difficulty-star.is-filled {
  color: var(--color-warning);
}

.question-row__metric-pill {
  background: var(--color-bg-app);
  color: var(--color-text-secondary);
  border: 1px solid var(--color-border);
}

.question-row__health-line {
  display: flex;
  align-items: center;
  gap: 8px;
}

.question-row__health-dot {
  width: 9px;
  height: 9px;
  border-radius: 999px;
}

.question-row__health-text {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-bold);
}

.question-row__health-dot.is-complete,
.question-row__health-bar-fill.is-complete {
  background: #10b981;
}

.question-row__health-text.is-complete {
  color: #047857;
}

.question-row__health-dot.is-warning,
.question-row__health-bar-fill.is-warning {
  background: var(--color-warning);
}

.question-row__health-text.is-warning {
  color: #b45309;
}

.question-row__health-dot.is-draft,
.question-row__health-bar-fill.is-draft {
  background: var(--color-text-placeholder);
}

.question-row__health-text.is-draft {
  color: var(--color-text-muted);
}

.question-row__health-bar {
  width: 100%;
  height: 6px;
  border-radius: 999px;
  overflow: hidden;
  background: var(--color-border);
}

.question-row__health-bar-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
}

.question-row__actions {
  justify-content: flex-end;
}

.question-row__icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 1px solid #ccfbf1;
  border-radius: 12px;
  background: var(--color-brand-teacher-soft);
  color: var(--color-brand-teacher);
  cursor: pointer;
  transition: all 0.2s ease;
}

.question-row__icon-button:hover {
  transform: translateY(-1px);
  background: #ccfbf1;
}

.question-row__icon-button--neutral {
  border-color: var(--color-border);
  background: var(--color-surface);
  color: var(--color-text-secondary);
}

.question-row__icon-button--danger {
  border-color: #fecaca;
  background: #fff1f2;
  color: var(--color-danger-strong);
}

@media (max-width: 1280px) {
  .question-console__filters-grid {
    flex-wrap: wrap;
  }
}

@media (max-width: 768px) {
  .question-console__filter-header,
  .question-console__config-header,
  .question-console__table-header,
  .question-console__hero-actions {
    flex-direction: column;
    align-items: stretch;
  }

  .question-console__filter-summary,
  .question-console__table-meta {
    justify-content: flex-start;
  }

  .question-console__filters-grid {
    flex-wrap: wrap;
  }
}
</style>
