<template>
  <el-dialog
    :model-value="visible"
    title="量表模板批量录入"
    width="720px"
    @update:model-value="(value: unknown) => emit('update:visible', Boolean(value))"
  >
    <div class="survey-matrix-template">
      <p class="survey-matrix-template__hint">按维度分组粘贴题干，每行一题；编号按维度代码与组内顺序生成。</p>

      <div class="survey-matrix-template__options">
        <span class="survey-matrix-template__label">统一选项</span>
        <div v-for="(option, index) in options" :key="option.key" class="survey-matrix-template__option">
          <el-input :model-value="option.key" @update:model-value="(value: string) => updateOptionKey(index, value)" />
          <el-input :model-value="option.label" @update:model-value="(value: string) => updateOptionLabel(index, value)" />
        </div>
        <el-button link type="primary" @click="addOption">新增档位</el-button>
      </div>

      <div v-for="(group, index) in groups" :key="index" class="survey-matrix-template__group">
        <el-input
          v-model="group.dimensionCode"
          class="app-filter-field"
          placeholder="维度代码，例如 D"
        />
        <el-input
          v-model="group.stems"
          type="textarea"
          :rows="5"
          placeholder="每行一道题干"
        />
        <el-button link type="danger" :disabled="groups.length === 1" @click="groups.splice(index, 1)">移除组</el-button>
      </div>

      <el-button link type="primary" @click="addGroup">新增维度组</el-button>
      <p class="survey-matrix-template__summary">{{ generatedCount }} 题量表（{{ groups.length }} 组）</p>
      <p v-if="dimensions.length" class="survey-matrix-template__hint">
        当前维度：{{ dimensions.map(item => item.code).join('、') }}
      </p>
    </div>

    <template #footer>
      <el-button @click="emit('update:visible', false)">取消</el-button>
      <el-button type="primary" :disabled="generatedCount === 0" @click="confirmGenerate">生成题目</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { generateMatrixQuestions } from '@/utils/surveyForm';
import type {
  SurveyDimension,
  SurveyMatrixTemplateGroup,
  SurveyQuestionDraft,
  SurveyQuestionOption,
} from '@/types/survey';

const props = withDefaults(
  defineProps<{
    visible: boolean;
    dimensions?: SurveyDimension[];
  }>(),
  { dimensions: () => [] },
);

const emit = defineEmits<{
  'update:visible': [visible: boolean];
  confirm: [questions: SurveyQuestionDraft[]];
}>();

const defaultOptions = (): SurveyQuestionOption[] =>
  ['A', 'B', 'C', 'D', 'E'].map(key => ({ key, label: `档位 ${key}` }));

const createGroup = (): SurveyMatrixTemplateGroup => ({
  dimensionCode: props.dimensions[0]?.code ?? 'D',
  stems: '',
});

const options = ref<SurveyQuestionOption[]>(defaultOptions());
const groups = ref<SurveyMatrixTemplateGroup[]>([createGroup()]);

watch(
  () => props.visible,
  visible => {
    if (!visible) return;
    options.value = defaultOptions();
    groups.value = [createGroup()];
  },
);

const generatedCount = computed(() =>
  groups.value.reduce(
    (total, group) => total + group.stems.split('\n').map(stem => stem.trim()).filter(Boolean).length,
    0,
  ),
);

const updateOptionKey = (index: number, value: string) => {
  options.value = options.value.map((option, optionIndex) =>
    optionIndex === index ? { ...option, key: value } : option,
  );
};

const updateOptionLabel = (index: number, value: string) => {
  options.value = options.value.map((option, optionIndex) =>
    optionIndex === index ? { ...option, label: value } : option,
  );
};

const addOption = () => {
  const key = String.fromCharCode(65 + options.value.length);
  options.value = [...options.value, { key, label: `档位 ${key}` }];
};

const addGroup = () => {
  groups.value = [...groups.value, { dimensionCode: '', stems: '' }];
};

const confirmGenerate = () => {
  emit('confirm', generateMatrixQuestions(groups.value, options.value, 'LIKERT'));
  emit('update:visible', false);
};
</script>

<style scoped>
.survey-matrix-template {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.survey-matrix-template__hint,
.survey-matrix-template__summary,
.survey-matrix-template__label {
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
}

.survey-matrix-template__options,
.survey-matrix-template__group {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3);
  border-radius: var(--radius-md);
  background: var(--color-surface-muted);
}

.survey-matrix-template__option {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr);
  gap: var(--space-2);
}
</style>
