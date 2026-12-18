<template>
  <section v-if="rows.length" class="exam-option-review">
    <div class="exam-option-review__title">选项明细</div>
    <ul class="exam-option-review__list">
      <li v-for="row in rows" :key="row.key" class="exam-option-review__row">
        <AppChoiceOptionCard
          :option-key="row.key"
          :label="row.label"
          :selected="row.selected"
          disabled
          tone="student"
          :state-text="row.selected ? selectedLabel : ''"
          :aria-label="`${row.key}，${row.label}`"
        />
        <span v-if="row.correct" class="exam-option-review__tag exam-option-review__tag--correct">{{ correctLabel }}</span>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import AppChoiceOptionCard from '@/components/ui/AppChoiceOptionCard.vue'
import { buildOptionReviewRows } from '@/utils/examAnswer'

const props = withDefaults(
  defineProps<{
    optionsJson?: string | Array<{ key: string; label: string }> | null
    questionType?: string | null
    studentAnswer?: string | null
    standardAnswer?: string | null
    selectedLabel?: string
    correctLabel?: string
  }>(),
  {
    optionsJson: null,
    questionType: null,
    studentAnswer: null,
    standardAnswer: null,
    selectedLabel: '你的答案',
    correctLabel: '正确答案',
  },
)

const rows = computed(() => buildOptionReviewRows(props))
</script>

<style scoped>
.exam-option-review__title {
  font-size: var(--font-size-sm);
  text-transform: uppercase;
  letter-spacing: var(--letter-spacing-caps);
  color: var(--color-text-muted);
  font-weight: var(--font-weight-bold);
}

.exam-option-review__list {
  margin: var(--space-2) 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.exam-option-review__row {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-1);
}

.exam-option-review__tag {
  flex: none;
  border-radius: var(--radius-pill);
  padding: var(--space-1) var(--space-2);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-bold);
  white-space: nowrap;
}

.exam-option-review__tag--correct {
  background: var(--color-success-soft);
  color: var(--color-success-strong);
}
</style>
