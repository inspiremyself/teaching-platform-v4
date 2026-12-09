<template>
  <div class="survey-question-editor">
    <div class="survey-question-editor__head">
      <el-select
        class="app-filter-field"
        :model-value="question.type ?? SURVEY_QUESTION_TYPE.SINGLE"
        placeholder="题型"
        @change="(value: unknown) => patch({ type: value as SurveyQuestionType })"
      >
        <el-option :label="'单选题'" :value="SURVEY_QUESTION_TYPE.SINGLE" />
        <el-option :label="'多选题'" :value="SURVEY_QUESTION_TYPE.MULTI" />
        <el-option :label="'文本题'" :value="SURVEY_QUESTION_TYPE.TEXT" />
      </el-select>
      <el-input
        class="survey-question-editor__stem"
        :model-value="question.stem ?? ''"
        placeholder="题干"
        @update:model-value="(value: string) => patch({ stem: value })"
      />
      <el-checkbox
        :model-value="isMatrixSection(renderMode) ? true : question.required ?? false"
        :disabled="isMatrixRequiredLocked(renderMode)"
        @update:model-value="(value: boolean) => patch({ required: Boolean(value) })"
      >
        必填
      </el-checkbox>
      <el-button link type="danger" @click="emit('remove')">删除</el-button>
    </div>

    <div v-if="question.sourceQuestionId" class="survey-question-editor__source">
      来自题目库
      <span v-if="question.sourceDeleted">来源已删除</span>
    </div>

    <template v-if="question.type !== SURVEY_QUESTION_TYPE.TEXT">
      <div class="survey-question-editor__options">
        <div v-for="(option, index) in options" :key="`${option.key}-${index}`" class="survey-question-editor__option">
          <el-input :model-value="option.key" placeholder="选项键" @update:model-value="(value: string) => updateOption(index, 'key', value)" />
          <el-input
            class="survey-question-editor__option-label"
            :model-value="option.label"
            placeholder="选项文案"
            @update:model-value="(value: string) => updateOption(index, 'label', value)"
          />
          <el-input-number
            :model-value="scores[option.key] ?? 0"
            :min="0"
            :max="7"
            controls-position="right"
            @update:model-value="(value: number | undefined) => updateScore(option.key, value)"
          />
          <el-button link type="danger" class="survey-question-editor__option-remove" @click="removeOption(index)">移除</el-button>
        </div>
        <el-button link type="primary" @click="addOption">新增选项</el-button>
      </div>

      <div v-if="question.type === SURVEY_QUESTION_TYPE.MULTI" class="survey-question-editor__multi">
        <label class="app-filter-field">
          <span>最多可选</span>
          <el-input-number
            :model-value="question.maxSelect ?? 1"
            :min="1"
            :max="Math.max(1, options.length)"
            controls-position="right"
            @update:model-value="(value: number | undefined) => patch({ maxSelect: Number(value ?? 0) })"
          />
        </label>
        <label class="app-filter-field">
          <span>排他项</span>
          <el-select
            :model-value="question.exclusiveOptionKey ?? ''"
            clearable
            placeholder="无"
            @change="(value: unknown) => patch({ exclusiveOptionKey: value ? String(value) : null })"
          >
            <el-option v-for="option in options" :key="option.key" :label="option.label" :value="option.key" />
          </el-select>
        </label>
      </div>
    </template>

    <div class="survey-question-editor__meta">
      <label class="app-filter-field">
        <span>计分口径</span>
        <el-select
          :model-value="question.scoringMode ?? 'NONE'"
          @change="(value: unknown) => patch({ scoringMode: value as SurveyScoringMode })"
        >
          <el-option v-for="mode in scoringModes" :key="mode" :label="mode" :value="mode" />
        </el-select>
      </label>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { SURVEY_QUESTION_TYPE } from '@/types/enums';
import type { SurveyQuestionType, SurveyRenderMode } from '@/types/enums';
import { isMatrixRequiredLocked, isMatrixSection } from '@/utils/surveyForm';
import type {
  SurveyQuestionDraft,
  SurveyQuestionOption,
  SurveyScoringMode,
} from '@/types/survey';

const props = defineProps<{
  question: SurveyQuestionDraft;
  renderMode: SurveyRenderMode;
}>();

const emit = defineEmits<{
  'update:question': [question: SurveyQuestionDraft];
  remove: [];
}>();

const scoringModes: SurveyScoringMode[] = ['NONE', 'LIKERT', 'CUSTOM'];
const options = computed<SurveyQuestionOption[]>(() => props.question.options ?? []);
const scores = computed<Record<string, number>>(() => props.question.optionScores ?? {});

const patch = (partial: Partial<SurveyQuestionDraft>) => {
  emit('update:question', { ...props.question, ...partial });
};

const updateOption = (index: number, field: keyof SurveyQuestionOption, value: string) => {
  const next = options.value.map((option, optionIndex) =>
    optionIndex === index ? { ...option, [field]: value } : option,
  );
  patch({ options: next });
};

const addOption = () => {
  const key = String.fromCharCode(65 + options.value.length);
  patch({ options: [...options.value, { key, label: `选项 ${key}` }] });
};

const removeOption = (index: number) => {
  patch({ options: options.value.filter((_, optionIndex) => optionIndex !== index) });
};

const updateScore = (key: string, value: number | undefined) => {
  patch({ optionScores: { ...scores.value, [key]: Number(value ?? 0) } });
};
</script>

<style scoped>
.survey-question-editor {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface-muted);
}

.survey-question-editor__head {
  display: grid;
  grid-template-columns: var(--survey-columns-question-head);
  align-items: center;
  gap: var(--space-3);
}

.survey-question-editor__multi {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
}

.survey-question-editor__meta {
  display: grid;
  grid-template-columns: var(--survey-columns-question-meta);
  align-items: center;
  gap: var(--space-3);
}

.survey-question-editor__head .el-button--danger {
  justify-self: end;
}

.survey-question-editor__stem {
  flex: 2 1 calc(var(--space-4) * 15);
  width: auto;
  max-width: var(--survey-max-title);
}

.survey-question-editor__source {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.survey-question-editor__options {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.survey-question-editor__option {
  display: grid;
  grid-template-columns: var(--survey-columns-question-head);
  gap: var(--space-2);
  align-items: center;
}

.survey-question-editor__option-label {
  max-width: var(--survey-max-option);
}

.survey-question-editor__option .el-input-number {
  width: 100%;
}

.survey-question-editor__option-remove {
  justify-self: end;
  white-space: nowrap;
}

@media (max-width: 640px) {
  .survey-question-editor__head,
  .survey-question-editor__meta,
  .survey-question-editor__option {
    grid-template-columns: minmax(0, 1fr) auto;
  }
}
</style>
