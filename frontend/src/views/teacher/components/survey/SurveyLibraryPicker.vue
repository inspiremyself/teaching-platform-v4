<template>
  <el-dialog
    :model-value="visible"
    title="从题目库选题"
    width="860px"
    @update:model-value="(value: unknown) => emit('update:visible', Boolean(value))"
  >
    <AppToolbarCard>
      <div class="survey-library-picker__filters">
        <el-input
          v-model="keyword"
          class="app-search-field"
          clearable
          placeholder="搜索题干或题型"
          @keyup.enter="reload"
        />
        <el-select v-model="type" class="app-filter-field" clearable placeholder="全部题型" @change="reload">
          <el-option v-for="option in typeOptions" :key="option.value" :label="option.label" :value="option.value" />
        </el-select>
        <el-button @click="reload">查询</el-button>
      </div>
    </AppToolbarCard>

    <AppTableCard>
      <el-table
        :data="rows"
        v-loading="loading"
        empty-text="暂无题目库题目"
        @selection-change="onSelectionChange"
      >
        <el-table-column type="selection" width="48" />
        <el-table-column prop="stem" label="题干" min-width="360" show-overflow-tooltip />
        <el-table-column label="题型" min-width="140">
          <template #default="{ row }">{{ typeLabel(row.type) }}</template>
        </el-table-column>
        <el-table-column label="维度提示" min-width="140">
          <template #default="{ row }">{{ row.dimensionHint || '—' }}</template>
        </el-table-column>
      </el-table>
      <AppListPagination
        :page="page"
        :page-size="pageSize"
        :total="total"
        @update:page="value => { page = value; void fetchData() }"
        @size-change="value => { pageSize = value; page = 1; void fetchData() }"
      />
    </AppTableCard>

    <div v-if="loadError" class="survey-library-picker__error">{{ loadError }}</div>

    <template #footer>
      <span class="survey-library-picker__count">已选 {{ selectedIds.length }} 题</span>
      <el-button @click="emit('update:visible', false)">取消</el-button>
      <el-button type="primary" :disabled="!selectedIds.length" @click="confirmSelection">加入问卷</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';
import { listSurveyLibraryQuestions } from '@/api/surveys';
import { SURVEY_QUESTION_TYPE } from '@/types/enums';
import type { LibraryQuestionItem } from '@/types/survey';

const props = defineProps<{ visible: boolean }>();
const emit = defineEmits<{
  'update:visible': [visible: boolean];
  select: [questionIds: number[]];
}>();

const rows = ref<LibraryQuestionItem[]>([]);
const selectedRows = ref<LibraryQuestionItem[]>([]);
const keyword = ref('');
const type = ref('');
const page = ref(1);
const pageSize = ref(10);
const total = ref(0);
const loading = ref(false);
const loadError = ref('');

const typeOptions = [
  { label: '单选题', value: SURVEY_QUESTION_TYPE.SINGLE },
  { label: '多选题', value: SURVEY_QUESTION_TYPE.MULTI },
  { label: '文本题', value: SURVEY_QUESTION_TYPE.TEXT },
];

const selectedIds = computed(() => selectedRows.value.map(row => row.id));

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

const onSelectionChange = (selection: LibraryQuestionItem[]) => {
  selectedRows.value = selection;
};

const confirmSelection = () => {
  // 只回传题目 ID，题目配置由后端 saveDesign 从题库快照生成。
  emit('select', [...selectedIds.value]);
  selectedRows.value = [];
  emit('update:visible', false);
};

watch(
  () => props.visible,
  visible => {
    if (!visible) return;
    keyword.value = '';
    type.value = '';
    selectedRows.value = [];
    reload();
  },
);
</script>

<style scoped>
.survey-library-picker__filters {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.survey-library-picker__count,
.survey-library-picker__error {
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
}

.survey-library-picker__error {
  color: var(--color-danger-strong);
}
</style>
