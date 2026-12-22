<template>
  <AppDialog
    v-model="dialogVisible"
    size="xl"
    title="从题库挑选题目"
    description="批量挑选题目，确认后在目标页面配置顺序与分值。"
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
          :data="p.rows.value"
          v-loading="p.loading.value"
          row-key="id"
          :empty-text="emptyDescription('noData', '可选题目')"
          class="question-picker-dialog__table"
        >
          <el-table-column width="56">
            <template #header>
              <el-checkbox
                :model-value="allCurrentPageSelected"
                :indeterminate="someCurrentPageSelected"
                @change="onHeaderCheckboxChange"
              />
            </template>
            <template #default="{ row }">
              <el-checkbox
                :model-value="selectedIds.has(row.id)"
                @change="onRowCheckboxChange(row, $event)"
              />
            </template>
          </el-table-column>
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
    </div>
    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" :disabled="!selectedConfigs.length" @click="confirmSelection">确认带入</el-button>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { computed, ref, watch } from 'vue'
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
import { mergePageSelection } from '@/utils/questionConfig'

const props = withDefaults(defineProps<{ visible: boolean; validateJudgeFormat?: boolean }>(), {
  validateJudgeFormat: false,
})

const emit = defineEmits<{
  'update:visible': [boolean]
  confirm: [ConfiguredQuestionItem[]]
}>()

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

const selectedRows = ref<QuestionItem[]>([])
const selectedIds = computed(() => new Set(selectedRows.value.map(row => row.id)))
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

// 放在 syncSelectedConfigs 之后：勾选集合变化时统一重建配置清单
watch(selectedRows, rows => syncSelectedConfigs(rows))

const setSelection = (next: QuestionItem[]) => {
  selectedRows.value = next
}

const allCurrentPageSelected = computed(
  () => p.rows.value.length > 0 && p.rows.value.every(row => selectedIds.value.has(row.id)),
)
const someCurrentPageSelected = computed(
  () => !allCurrentPageSelected.value && p.rows.value.some(row => selectedIds.value.has(row.id)),
)

const warnIncompatible = () => ElMessage.warning('该判断题格式不兼容，请重新导入该题')

const onToggleRow = (row: QuestionItem, checked: boolean) => {
  const nextIds = new Set(selectedIds.value)
  if (!checked) {
    nextIds.delete(row.id)
    setSelection(mergePageSelection(selectedRows.value, [row], nextIds))
    return
  }
  if (props.validateJudgeFormat && !isJudgeFormatCompatible(row)) {
    warnIncompatible()
    return
  }
  nextIds.add(row.id)
  setSelection(mergePageSelection(selectedRows.value, [row], nextIds))
}

const onToggleCurrentPage = (checked: boolean) => {
  const nextIds = new Set(selectedIds.value)
  const invalidRows = props.validateJudgeFormat
    ? p.rows.value.filter(row => !isJudgeFormatCompatible(row))
    : []
  if (checked && invalidRows.length) warnIncompatible()
  const pageRows = checked ? p.rows.value.filter(row => !invalidRows.includes(row)) : p.rows.value
  for (const row of pageRows) {
    if (checked) nextIds.add(row.id)
    else nextIds.delete(row.id)
  }
  setSelection(mergePageSelection(selectedRows.value, pageRows, nextIds))
}

const onHeaderCheckboxChange = (value: boolean | string | number) => onToggleCurrentPage(Boolean(value))
const onRowCheckboxChange = (row: QuestionItem, value: boolean | string | number) =>
  onToggleRow(row, Boolean(value))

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

.question-picker-dialog__panel {
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}

.question-picker-dialog__filters-grid {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr;
  gap: var(--space-4xl);
}

.question-picker-dialog__field {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.question-picker-dialog__field-label {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
}

.question-picker-dialog__table {
  margin-top: var(--space-4);
}

.question-picker-dialog__cell-main {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.question-picker-dialog__cell-main strong {
  color: var(--color-brand-teacher);
  font-size: var(--font-size-sm);
}

.question-picker-dialog__cell-main span {
  color: var(--color-text-secondary);
  line-height: var(--line-height-body);
}

@media (max-width: 900px) {
  .question-picker-dialog__filters-grid {
    grid-template-columns: 1fr;
  }
}
</style>
