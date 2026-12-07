<template>
  <AppDialog
    v-model="dialogVisible"
    size="xl"
    title="从题库挑选题目"
    description="批量挑选题目并配置顺序与分值。"
    destroy-on-close
  >
    <template #meta>
      <AppMetaChip :value="String(selectedRows.length)" label="已选" />
    </template>

    <div class="question-picker-dialog__shell">
      <section class="question-picker-dialog__panel">
        <div class="question-picker-dialog__filters-grid">
          <label class="question-picker-dialog__field">
            <span class="question-picker-dialog__field-label">关键词</span>
            <el-input :model-value="filterText('keyword')" clearable placeholder="按编码、题干、解析内容搜索" @input="onKeywordInput" />
          </label>

          <label class="question-picker-dialog__field">
            <span class="question-picker-dialog__field-label">题型</span>
            <el-select :model-value="filterText('type')" clearable placeholder="全部题型" @change="onTypeChange">
              <el-option v-for="item in typeOptions" :key="item" :label="typeLabelMap[item]" :value="item" />
            </el-select>
          </label>

          <label class="question-picker-dialog__field">
            <span class="question-picker-dialog__field-label">难度</span>
            <el-select :model-value="filterText('difficulty')" clearable placeholder="全部难度" @change="onDifficultyChange">
              <el-option v-for="item in difficultyOptions" :key="item" :label="difficultyLabelMap[item]" :value="item" />
            </el-select>
          </label>
        </div>

        <el-table
          ref="tableRef"
          :data="p.rows.value"
          v-loading="p.loading.value"
          row-key="id"
          empty-text="暂无可选题目"
          class="question-picker-dialog__table"
          @selection-change="handleSelectionChange"
        >
          <el-table-column type="selection" width="56" reserve-selection />
          <el-table-column
            type="index"
            label="序号"
            width="48"
            align="left"
            :index="indexWithPage(p.page.value, p.pageSize.value)"
          />
          <el-table-column label="题目" min-width="280">
            <template #default="{ row }">
              <div class="question-picker-dialog__cell-main">
                <strong>{{ row.code }}</strong>
                <span class="app-table-title-cell" :title="row.stem">{{ row.stem }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="题型" width="120">
            <template #default="{ row }">{{ typeLabelMap[row.type] ?? row.type }}</template>
          </el-table-column>
          <el-table-column label="难度" width="120">
            <template #default="{ row }">{{ getDifficultyLabel(row.difficulty) }}</template>
          </el-table-column>
        </el-table>
        <AppListPagination
          :page="p.page.value"
          :page-size="p.pageSize.value"
          :total="p.total.value"
          @update:page="value => { p.page.value = value; void p.load() }"
          @size-change="value => { void p.onPageSizeChange(value) }"
        />
      </section>

      <section class="question-picker-dialog__selected-panel">
        <div class="question-picker-dialog__selected-head">
          <div>
            <p class="question-picker-dialog__eyebrow">已选题目</p>
            <h3>配置分值与顺序</h3>
          </div>
        </div>

        <QuestionConfigList
          :items="selectedConfigs"
          @edit="noopEdit"
          @remove="removeSelected"
          @reorder="selectedConfigs = $event"
          @score-change="updateSelectedScore"
        />
      </section>
    </div>
    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" :disabled="!selectedConfigs.length" @click="confirmSelection">确认带入</el-button>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { listQuestions } from '@/api/questions'
import type { ConfiguredQuestionItem } from '@/types/question-config'
import type { QuestionDifficulty, QuestionItem, QuestionType } from '@/types/question'
import { usePagedList } from '@/composables/usePagedList'
import AppListPagination from '@/components/ui/AppListPagination.vue'
import AppDialog from '@/components/ui/AppDialog.vue'
import AppMetaChip from '@/components/ui/AppMetaChip.vue'
import { QUESTION_TYPED_EDITOR_KIND_OPTIONS, TYPED_EDITOR_LABELS } from '@/components/typed-editor/constants'
import { parseQuestionAnswerArray } from '@/components/typed-editor/hydrators/fromQuestion'
import { defaultScoreByType } from '@/constants/questionScoreDefaults'
import { indexWithPage } from '@/utils/tableIndex'
import QuestionConfigList from './QuestionConfigList.vue'

const props = withDefaults(defineProps<{ visible: boolean; validateJudgeFormat?: boolean }>(), {
  validateJudgeFormat: false,
})

const emit = defineEmits<{
  'update:visible': [boolean]
  confirm: [ConfiguredQuestionItem[]]
}>()

interface TableLike {
  toggleRowSelection?: (row: QuestionItem, selected?: boolean) => void
}

const typeOptions: QuestionType[] = [...QUESTION_TYPED_EDITOR_KIND_OPTIONS]
const difficultyOptions: QuestionDifficulty[] = ['EASY', 'MEDIUM', 'HARD']
const typeLabelMap: Record<string, string> = TYPED_EDITOR_LABELS
const difficultyLabelMap: Record<QuestionDifficulty, string> = {
  EASY: '基础',
  MEDIUM: '进阶',
  HARD: '挑战',
}

const dialogVisible = computed({
  get: () => props.visible,
  set: value => emit('update:visible', value),
})

const tableRef = ref<TableLike | null>(null)
const selectedRows = ref<QuestionItem[]>([])
const selectedConfigs = ref<ConfiguredQuestionItem[]>([])
const p = usePagedList<QuestionItem>({
  fetch: query => listQuestions(query),
  defaultSortBy: 'code',
  defaultSortDir: 'asc',
})

const filterText = (key: string): string => {
  const value = p.filters.value[key]
  return typeof value === 'string' ? value : ''
}

const onFilterInput = (key: string, value: unknown) => {
  p.setFilter(key, typeof value === 'string' && value ? value : undefined)
  void p.onFilterChange()
}

const onKeywordInput = (value: string) => onFilterInput('keyword', value)
const onTypeChange = (value: unknown) => onFilterInput('type', value)
const onDifficultyChange = (value: unknown) => onFilterInput('difficulty', value)

const getDifficultyLabel = (difficulty: QuestionItem['difficulty']) =>
  typeof difficulty === 'string' && difficulty in difficultyLabelMap
    ? difficultyLabelMap[difficulty as QuestionDifficulty]
    : String(difficulty ?? '')

const buildConfiguredQuestion = (row: QuestionItem, index: number): ConfiguredQuestionItem => ({
  localId: `bank-${row.id}`,
  questionBankId: row.id,
  sourceType: 'BANK',
  questionType: row.type,
  stem: row.stem,
  sortOrder: index + 1,
  score: defaultScoreByType(row.type),
  options: parseQuestionAnswerArray(row.optionsJson).map((option, optionIndex) => {
    if (option && typeof option === 'object') {
      const record = option as Record<string, unknown>
      return {
        key: String(record.key ?? String.fromCharCode(65 + optionIndex)),
        label: String(record.content ?? record.label ?? record.text ?? ''),
      }
    }

    return {
      key: String.fromCharCode(65 + optionIndex),
      label: String(option ?? ''),
    }
  }),
  answerJson: row.answerJson,
  scoringConfigJson: null,
})

const syncSelectedConfigs = (selection: QuestionItem[]) => {
  const existingMap = new Map(selectedConfigs.value.map(item => [item.questionBankId, item]))

  selectedConfigs.value = selection.map((row, index) => {
    const existing = existingMap.get(row.id)
    return {
      ...(existing ?? buildConfiguredQuestion(row, index)),
      sortOrder: index + 1,
    }
  })
}

/**
 * 判断题格式兼容性：选项 key 必须恰为 T/F，答案必须为非空的 T/F 列表。
 * 仅当调用方开启 validateJudgeFormat 时生效（考试组卷场景）。
 */
const isJudgeFormatCompatible = (row: QuestionItem): boolean => {
  if (row.type !== 'JUDGE') return true
  try {
    const options = JSON.parse(row.optionsJson || '[]')
    if (!Array.isArray(options)) return false
    const keys = options
      .filter((item: unknown) => item !== null && typeof item === 'object')
      .map((item: any) => String(item.key ?? '').trim().toUpperCase())
    if (keys.length !== 2 || !keys.includes('T') || !keys.includes('F')) return false
    const answer = JSON.parse(row.answerJson || '[]')
    if (!Array.isArray(answer) || answer.length === 0) return false
    return answer.every((item: unknown) => {
      const value = String(item ?? '').trim().toUpperCase()
      return value === 'T' || value === 'F'
    })
  } catch {
    return false
  }
}

const handleSelectionChange = (selection: QuestionItem[]) => {
  if (!props.validateJudgeFormat) {
    selectedRows.value = selection
    syncSelectedConfigs(selection)
    return
  }

  const validRows = selection.filter(row => isJudgeFormatCompatible(row))
  const invalidRows = selection.filter(row => !isJudgeFormatCompatible(row))
  selectedRows.value = validRows
  syncSelectedConfigs(validRows)

  if (invalidRows.length) {
    ElMessage.warning('该判断题格式不兼容，请重新导入该题')
    // 在事件回调内同步取消勾选会触发重入，放到下一帧统一对齐视觉状态
    nextTick(() => {
      invalidRows.forEach(row => tableRef.value?.toggleRowSelection?.(row, false))
    })
  }
}

const updateSelectedScore = ({ localId, score }: { localId: string; score: number }) => {
  selectedConfigs.value = selectedConfigs.value.map(item => (item.localId === localId ? { ...item, score } : item))
}

const removeSelected = (localId: string) => {
  const row = selectedRows.value.find(item => `bank-${item.id}` === localId)
  if (row) {
    tableRef.value?.toggleRowSelection?.(row, false)
  }
}

const noopEdit = () => {
  ElMessage.info('题库题目请在题库管理台中编辑题干与答案。')
}

const confirmSelection = () => {
  emit('confirm', selectedConfigs.value)
  dialogVisible.value = false
}

watch(
  () => props.visible,
  value => {
    if (value) {
      p.page.value = 1
      void p.load()
      return
    }
    selectedRows.value = []
    selectedConfigs.value = []
    p.setFilter('keyword', undefined)
    p.setFilter('type', undefined)
    p.setFilter('difficulty', undefined)
  },
)
</script>

<style scoped>
.question-picker-dialog__shell {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.question-picker-dialog__panel,
.question-picker-dialog__selected-panel {
  padding: 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}

.question-picker-dialog__eyebrow {
  margin: 0;
  color: var(--color-brand-teacher);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
}

.question-picker-dialog__selected-head h3 {
  margin: 4px 0 0;
  color: var(--color-text-primary);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
}

.question-picker-dialog__filters-grid {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr;
  gap: 14px;
}

.question-picker-dialog__field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.question-picker-dialog__field-label {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
}

.question-picker-dialog__table {
  margin-top: 16px;
}

.question-picker-dialog__cell-main {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.question-picker-dialog__cell-main strong {
  color: var(--color-brand-teacher);
  font-size: var(--font-size-sm);
}

.question-picker-dialog__cell-main span {
  color: var(--color-text-secondary);
  line-height: var(--line-height-body);
}

.question-picker-dialog__selected-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  margin-bottom: 14px;
}

@media (max-width: 900px) {
  .question-picker-dialog__filters-grid {
    grid-template-columns: 1fr;
  }
}
</style>
