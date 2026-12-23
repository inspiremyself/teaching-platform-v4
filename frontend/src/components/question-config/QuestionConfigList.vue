<template>
  <div class="question-config-list">
    <div v-if="items.length" class="question-config-list__items app-list-table">
      <div class="app-list-head" role="row">
        <span class="app-list-index" role="columnheader">序号</span>
        <span role="columnheader">题目</span>
        <span role="columnheader">操作</span>
      </div>
      <article v-for="(item, index) in items" :key="item.localId" class="app-list-row" role="row">
        <span class="app-list-index">{{ plainIndex(index) }}</span>

        <div class="question-config-list__main" role="cell">
          <div class="question-config-list__topline">
            <div class="question-config-list__badges">
              <span class="question-config-list__badge question-config-list__badge--accent">
                {{ item.sourceType === 'BANK' ? '题库题目' : '内联题目' }}
              </span>
              <span class="question-config-list__badge">{{ typeLabelMap[item.questionType] ?? item.questionType }}</span>
              <span v-if="item.questionBankId" class="question-config-list__badge">#{{ item.questionBankId }}</span>
            </div>
            <div class="question-config-list__order">第 {{ item.sortOrder }} 题</div>
          </div>

          <h3 class="question-config-list__stem">{{ item.stem || '未填写题干' }}</h3>

          <div v-if="item.options?.length" class="question-config-list__options">
            <span v-for="option in item.options" :key="`${item.localId}-${option.key}`" class="question-config-list__option">
              {{ option.key }}. {{ option.label }}
            </span>
          </div>

          <p v-if="bankSnapshotHint && item.sourceType === 'BANK'" class="question-config-list__hint">
            修改仅作用于本作业快照，不同步题库。
          </p>
        </div>

        <div class="question-config-list__side" role="cell">
          <label class="question-config-list__score-field">
            <span>分值</span>
            <el-input-number
              :model-value="item.score"
              :min="1"
              :max="100"
              :precision="0"
              :step="1"
              :disabled="busy || contentLocked"
              @update:model-value="handleScoreChange(item.localId, $event)"
            />
          </label>

          <div class="question-config-list__actions">
            <el-button
              class="app-custom-button question-config-list__icon-button"
              :disabled="busy || reorderLocked || index === 0"
              @click="moveItem(index, -1)"
            >
              <span class="material-symbols-outlined">arrow_upward</span>
            </el-button>
            <el-button
              class="app-custom-button question-config-list__icon-button"
              :disabled="busy || reorderLocked || index === items.length - 1"
              @click="moveItem(index, 1)"
            >
              <span class="material-symbols-outlined">arrow_downward</span>
            </el-button>
            <el-button
              v-if="copyable && item.sourceType !== 'BANK'"
              class="app-custom-button question-config-list__icon-button"
              title="复制到题库"
              :disabled="busy"
              @click="$emit('copyToBank', item)"
            >
              <span class="material-symbols-outlined">bookmark_add</span>
            </el-button>
            <el-button
              class="app-custom-button question-config-list__icon-button"
              :disabled="busy || contentLocked"
              @click="$emit('edit', item)"
            >
              <span class="material-symbols-outlined">edit</span>
            </el-button>
            <el-button
              class="app-custom-button question-config-list__icon-button question-config-list__icon-button--danger"
              :disabled="busy || contentLocked"
              @click="$emit('remove', item.localId)"
             link type="danger">
              <span class="material-symbols-outlined">delete</span>
            </el-button>
          </div>
        </div>
      </article>
    </div>

    <div v-else class="question-config-list__empty">当前还没有可展示的题目配置。</div>
  </div>
</template>

<script setup lang="ts">
import { TYPED_EDITOR_LABELS } from '@/components/typed-editor/constants'
import type { ConfiguredQuestionItem } from '@/types/question-config'
import { plainIndex } from '@/utils/tableIndex'

const props = withDefaults(
  defineProps<{
    items: ConfiguredQuestionItem[]
    /** 内容锁定：禁用改分、编辑、删除，但仍允许调整顺序（已发布作业） */
    contentLocked?: boolean
    /** 排序锁定：连排序一并禁用（已关闭作业或加载中） */
    reorderLocked?: boolean
    /** 加载中：禁用全部操作 */
    busy?: boolean
    /** 是否渲染“复制到题库”按钮，题库题（BANK）始终不渲染 */
    copyable?: boolean
    /** BANK 行是否展示“仅作用于本作业快照”提示 */
    bankSnapshotHint?: boolean
  }>(),
  {
    contentLocked: false,
    reorderLocked: false,
    busy: false,
    copyable: false,
    bankSnapshotHint: false,
  },
)

const emit = defineEmits<{
  edit: [ConfiguredQuestionItem]
  remove: [string]
  reorder: [ConfiguredQuestionItem[]]
  scoreChange: [{ localId: string; score: number }]
  copyToBank: [ConfiguredQuestionItem]
}>()

const typeLabelMap = TYPED_EDITOR_LABELS as Record<string, string>

const resequence = (items: ConfiguredQuestionItem[]) =>
  items.map((item, index) => ({
    ...item,
    sortOrder: index + 1,
  }))

const moveItem = (index: number, direction: -1 | 1) => {
  if (props.busy || props.reorderLocked) {
    return
  }

  const targetIndex = index + direction
  if (targetIndex < 0 || targetIndex >= props.items.length) {
    return
  }

  const nextItems = [...props.items]
  const [current] = nextItems.splice(index, 1)
  nextItems.splice(targetIndex, 0, current)
  emit('reorder', resequence(nextItems))
}

const handleScoreChange = (localId: string, value: number | undefined) => {
  if (props.busy || props.contentLocked) {
    return
  }

  emit('scoreChange', {
    localId,
    score: value ?? 1,
  })
}
</script>

<style scoped>
.question-config-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.question-config-list__items {
  --app-list-columns: var(--list-columns-question-config);
}

.question-config-list__main,
.question-config-list__side {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
}

.question-config-list__side {
  align-items: stretch;
}

.question-config-list__topline,
.question-config-list__actions,
.question-config-list__badges {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.question-config-list__topline {
  justify-content: space-between;
  align-items: center;
}

.question-config-list__badge,
.question-config-list__order,
.question-config-list__option {
  display: inline-flex;
  align-items: center;
  min-height: var(--size-26);
  padding: 0 var(--space-2xl);
  border-radius: var(--radius-pill);
  font-size: var(--font-size-xs);
  font-weight: 800;
}

.question-config-list__badge {
  background: var(--color-bg-subtle);
  color: var(--color-text-secondary);
}

.question-config-list__badge--accent {
  background: var(--color-teal-100);
  color: var(--color-teal-800);
}

.question-config-list__order {
  background: var(--color-brand-student-soft);
  color: var(--color-info);
}

.question-config-list__stem {
  margin: 0;
  color: var(--color-text-primary);
  font-size: var(--font-size-base);
  line-height: 1.6;
  font-weight: 700;
}

.question-config-list__options {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.question-config-list__option {
  background: var(--color-surface);
  color: var(--color-text-secondary);
  border: 1px solid var(--color-border-soft);
}

.question-config-list__hint {
  margin: 0;
  color: var(--color-amber-700);
  font-size: var(--font-size-xs);
  line-height: 1.5;
}

.question-config-list__score-field {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.question-config-list__score-field :deep(.el-input-number) {
  width: 100%;
}

.question-config-list__actions {
  justify-content: flex-end;
}

.question-config-list__icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--control-height-row);
  height: var(--control-height-row);
  border: 1px solid var(--color-border-soft);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  color: var(--color-slate-600);
  cursor: pointer;
  transition: transform 0.18s ease, background 0.18s ease;
}

.question-config-list__icon-button:hover:not(:disabled) {
  transform: translateY(-1px);
  background: var(--color-surface-muted);
}

.question-config-list__icon-button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.question-config-list__icon-button--danger {
  border-color: var(--color-red-200);
  background: var(--color-rose-50);
  color: var(--color-danger-strong);
}

.question-config-list__empty {
  padding: var(--space-5xl);
  border: 1px dashed var(--color-slate-300);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: 1.6;
}

@media (max-width: 900px) {
  .app-list-head,
  .app-list-row {
    --app-list-columns: var(--list-columns-simple-narrow);
  }

  .question-config-list__actions {
    justify-content: flex-start;
  }
}
</style>
