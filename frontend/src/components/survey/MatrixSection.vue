<template>
  <section class="survey-matrix">
    <div v-if="section.description" class="survey-matrix__caption">
      <p>{{ section.description }}</p>
    </div>

    <div v-if="!options.length" class="survey-matrix__placeholder">该量表章节未配置选项</div>
    <div v-else class="survey-matrix__table" role="table" :style="{ '--survey-option-count': String(options.length) }">
      <div class="survey-matrix__head" role="row">
        <span role="columnheader">题目</span>
        <span v-for="option in options" :key="option.key" role="columnheader">{{ option.label }}</span>
      </div>
      <div
        v-for="(question, index) in section.questions"
        :id="`survey-question-${question.id ?? index}`"
        :key="question.id ?? index"
        class="survey-matrix__row"
        role="row"
      >
        <div class="survey-matrix__stem" role="cell">
          <span v-if="numbers[index]" class="survey-matrix__index">{{ numbers[index] }}.</span> {{ question.stem }}
        </div>
        <div class="survey-matrix__choice" role="cell">
          <component
            :is="renderer"
            :question="question"
            :model-value="answers[question.id ?? -1]"
            :readonly="readonly"
            :stacked="true"
            @update:model-value="(value: string | string[] | undefined) => onAnswer(question, value)"
          />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { resolveRenderer } from '@/components/survey/renderers';
import type { SurveyAnswerMap, SurveyAnswerValue, SurveyQuestionView, SurveySectionView } from '@/types/survey';

const props = withDefaults(
  defineProps<{
    section: SurveySectionView;
    answers: SurveyAnswerMap;
    readonly?: boolean;
    numbers?: number[];
  }>(),
  { readonly: false, numbers: () => [] },
);

const emit = defineEmits<{
  'update:answer': [questionId: number, value: SurveyAnswerValue];
}>();

const renderer = resolveRenderer('SINGLE');
const options = computed(() =>
  props.section.questions.find(question => question.options.length > 0)?.options ?? [],
);

const onAnswer = (question: SurveyQuestionView, value: SurveyAnswerValue) => {
  if (question.id === undefined) return;
  emit('update:answer', question.id, value);
};
</script>

<style scoped>
.survey-matrix {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
}

.survey-matrix__caption {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.survey-matrix__caption p {
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
}

.survey-matrix__placeholder {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}

.survey-matrix__table {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  overflow-x: auto;
}

.survey-matrix__head,
.survey-matrix__row {
  display: grid;
  grid-template-columns: minmax(var(--survey-stem-min-width), 2fr) repeat(var(--survey-option-count, 1), minmax(var(--survey-option-min-width), 1fr));
  min-width: calc(var(--survey-option-count, 1) * (var(--survey-option-min-width) + var(--space-3)) + var(--survey-stem-min-width));
  gap: var(--space-3);
  align-items: center;
}

.survey-matrix__head {
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
}

.survey-matrix__row {
  padding: var(--space-3) 0;
  border-top: 1px solid var(--color-border);
  scroll-margin-top: var(--sticky-page-offset);
}

.survey-matrix__stem {
  font-size: var(--font-size-sm);
}

.survey-matrix__choice {
  grid-column: 2 / -1;
}

@media (max-width: 768px) {
  .survey-matrix__head {
    display: none;
  }

  .survey-matrix__row {
    grid-template-columns: 1fr;
    min-width: 0;
    gap: var(--space-2);
  }

  .survey-matrix__choice {
    grid-column: auto;
  }

  .survey-matrix__choice :deep(.survey-single__options) {
    display: flex;
    overflow-x: auto;
    gap: var(--space-2);
  }

  .survey-matrix__choice :deep(.app-choice-option-card) {
    flex: 0 0 var(--survey-option-min-width);
    width: var(--survey-option-min-width);
  }
}
</style>
