<template>
  <div class="blank-batch-page">
    <section class="blank-batch-header sticky-page-header">
      <div class="blank-batch-header__top">
        <div>
          <h1>填空题重判总览</h1>
          <p>集中展示全部填空题的答案分布与可接受答案，支持逐题刷新、重判与跳转。</p>
        </div>
        <div class="blank-batch-actions">
          <el-button plain :disabled="!previousClassLab" @click="goLab(previousClassLab?.id)">上一个班级</el-button>
          <el-button plain :disabled="!nextClassLab" @click="goLab(nextClassLab?.id)">下一个班级</el-button>
          <el-button plain @click="goDetail()">回到详细重判</el-button>
          <el-button type="primary" :loading="loadingOverview" @click="refreshAllDistributions">刷新全部</el-button>
        </div>
      </div>
      <div class="blank-batch-meta">
        <span class="blank-batch-chip"><strong>{{ blankItems.length }}</strong> 个填空题项</span>
        <span class="blank-batch-chip blank-batch-chip--accent">{{ loadedDistributionCount }}/{{ blankItems.length }} 已加载</span>
      </div>
    </section>

    <section class="blank-batch-panel">
      <el-table
        v-loading="loadingItems || loadingOverview"
        :data="p.rows.value"
        :row-key="blankItemKey"
        class="blank-batch-table"
        @sort-change="onSortChange"
      >
        <el-table-column type="index" label="序号" width="48" align="left" fixed :index="indexWithPage(p.page.value, p.pageSize.value)" />
        <el-table-column prop="stepNo" label="题项" min-width="280" fixed sortable="custom">
          <template #default="scope">
            <button type="button" class="blank-batch-question-link" @click="goDetail(scope.row.id)">
              <span>第{{ scope.row.stepNo }}题 · {{ questionTypeLabel(scope.row.questionType) }}</span>
              <strong class="app-table-title-cell" :title="scope.row.title">{{ scope.row.title }}</strong>
              <small>{{ scope.row.content || '暂无题项说明' }}</small>
            </button>
          </template>
        </el-table-column>
        <el-table-column label="分值" width="90">
          <template #default="scope">{{ scope.row.stepScore }} 分</template>
        </el-table-column>
        <el-table-column label="答案分布" min-width="280">
          <template #default="scope">
            <div class="blank-batch-chip-list">
              <template v-if="distributionCount(scope.row.id)">
                <span
                  v-for="entry in distributionPreview(scope.row.id)"
                  :key="`${scope.row.id}-${entry.normalizedAnswer}`"
                  class="blank-batch-answer-chip"
                  :class="{ 'blank-batch-answer-chip--muted': !entry.accepted }"
                >
                  {{ entry.answerText }} × {{ entry.count }}
                </span>
              </template>
              <span v-else class="blank-batch-answer-chip blank-batch-answer-chip--muted">暂无分布</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="可接受答案" min-width="240">
          <template #default="scope">
            <div class="blank-batch-chip-list">
              <template v-if="acceptedAnswersOf(scope.row.id).length">
                <span v-for="answer in acceptedAnswersOf(scope.row.id)" :key="`${scope.row.id}-${answer}`" class="blank-batch-answer-chip">
                  {{ answer }}
                </span>
              </template>
              <span v-else class="blank-batch-answer-chip blank-batch-answer-chip--muted">尚未设置</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.labBlankRegradeBatch" align="left" fixed="right">
          <template #default="scope">
            <AppActionCell>
              <el-button link type="primary" @click="goDetail(scope.row.id)">详情</el-button>
              <el-button link type="primary" @click="refreshItemDistribution(scope.row.id)">刷新</el-button>
              <el-button
                link
                type="primary"
                :loading="savingItemId === scope.row.id"
                :disabled="!blankDistributionMap[scope.row.id]"
                @click="regradeItemWithExistingAnswers(scope.row.id)"
              >
                重判
              </el-button>
            </AppActionCell>
          </template>
        </el-table-column>
      </el-table>
      <AppListPagination
        :page="p.page.value"
        :page-size="p.pageSize.value"
        :total="p.total.value"
        @update:page="changePage"
        @size-change="changePageSize"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { ACTION_COLUMN_WIDTHS } from '@/utils/actionColumnWidth';
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import { usePagedList } from '@/composables/usePagedList';
import { indexWithPage } from '@/utils/tableIndex';
import {
  getTeacherLabBlankAnswerDistribution,
  listTeacherLabs,
  listTeacherLabBlankItems,
  saveTeacherLabBlankAcceptedAnswers,
} from '@/api/labs';
import type {
  LabItem,
  LabQuestionType,
  TeacherLabBlankAnswerDistribution,
  TeacherLabBlankItem,
} from '@/types/lab';

const route = useRoute();
const router = useRouter();

const loadingItems = ref(false);
const loadingOverview = ref(false);
const savingItemId = ref<number | null>(null);
const labs = ref<LabItem[]>([]);
const blankItems = ref<TeacherLabBlankItem[]>([]);
const blankDistributionMap = reactive<Record<number, TeacherLabBlankAnswerDistribution>>({});

const labId = computed(() => Number(route.params.id));
const p = usePagedList<TeacherLabBlankItem>({
  fetch: query => listTeacherLabBlankItems(labId.value, query),
  defaultSortBy: 'stepNo',
  defaultSortDir: 'asc',
});
const loadedDistributionCount = computed(() => blankItems.value.filter((item) => Boolean(blankDistributionMap[item.id])).length);
const currentLab = computed(() => labs.value.find((item) => item.id === labId.value) || null);
const relatedLabs = computed(() => sortLabs(labs.value.filter((item) => {
  if (!currentLab.value) return false;
  return item.title === currentLab.value.title || item.id === currentLab.value.id;
})));
const currentLabIndex = computed(() => relatedLabs.value.findIndex((item) => item.id === labId.value));
const previousClassLab = computed(() => currentLabIndex.value > 0 ? relatedLabs.value[currentLabIndex.value - 1] : null);
const nextClassLab = computed(() => currentLabIndex.value >= 0 ? relatedLabs.value[currentLabIndex.value + 1] || null : null);

const sortLabs = (items: LabItem[]) => [...items].sort((left, right) => {
  const leftClass = left.className || String(left.classId ?? '');
  const rightClass = right.className || String(right.classId ?? '');
  return leftClass.localeCompare(rightClass, 'zh-CN', { numeric: true });
});

const blankItemKey = (item: TeacherLabBlankItem) => item.id;
const acceptedAnswersOf = (experimentItemId: number) => blankDistributionMap[experimentItemId]?.acceptedAnswers || [];
const distributionCount = (experimentItemId: number) => blankDistributionMap[experimentItemId]?.answerDistribution.length || 0;
const distributionPreview = (experimentItemId: number) =>
  (blankDistributionMap[experimentItemId]?.answerDistribution || []).slice(0, 4);

const questionTypeLabel = (type?: LabQuestionType) => {
  if (type === 'FILL_BLANK') return '填空题';
  if (type === 'SHORT_ANSWER') return '简答题';
  if (type === 'TEXT') return '文本题';
  if (type === 'CODE') return '代码题';
  if (type === 'SINGLE_CHOICE') return '单选题';
  if (type === 'MULTIPLE_CHOICE') return '多选题';
  if (type === 'TRUE_FALSE') return '判断题';
  return type || '未标注题型';
};

const fetchBlankItems = async () => {
  loadingItems.value = true;
  try {
    await p.load();
    blankItems.value = p.rows.value;
  } finally {
    loadingItems.value = false;
  }
};

const onSortChange = (payload: { prop: string; order: 'ascending' | 'descending' | null }) => {
  void p.onSortChange(payload).then(() => {
    blankItems.value = p.rows.value;
    void refreshAllDistributions();
  });
};
const changePage = (value: number) => {
  p.page.value = value;
  void p.load().then(() => {
    blankItems.value = p.rows.value;
    void refreshAllDistributions();
  });
};
const changePageSize = (value: number) => {
  void p.onPageSizeChange(value).then(() => {
    blankItems.value = p.rows.value;
    void refreshAllDistributions();
  });
};

const fetchOverviewDistribution = async (experimentItemId: number) => {
  blankDistributionMap[experimentItemId] = await getTeacherLabBlankAnswerDistribution(labId.value, experimentItemId);
};

const refreshAllDistributions = async () => {
  if (!blankItems.value.length) {
    return;
  }
  loadingOverview.value = true;
  try {
    await Promise.all(blankItems.value.map((item) => fetchOverviewDistribution(item.id)));
  } finally {
    loadingOverview.value = false;
  }
};

const refreshItemDistribution = async (experimentItemId: number) => {
  await fetchOverviewDistribution(experimentItemId);
  ElMessage.success('题项答案分布已刷新');
};

const regradeItemWithExistingAnswers = async (experimentItemId: number) => {
  const state = blankDistributionMap[experimentItemId];
  if (!state) {
    ElMessage.warning('请先刷新该题项的答案分布');
    return;
  }

  savingItemId.value = experimentItemId;
  try {
    const result = await saveTeacherLabBlankAcceptedAnswers(labId.value, {
      experimentItemId,
      acceptedAnswers: state.acceptedAnswers,
    });
    ElMessage.success(`题项 ${state.item.stepNo} 已重判 ${result.regradedCount} 条作答`);
    await fetchOverviewDistribution(experimentItemId);
  } finally {
    savingItemId.value = null;
  }
};

const goDetail = (itemId?: number) => {
  router.push({
    path: `/teacher/labs/${labId.value}/blank-regrade`,
    query: itemId ? { itemId: String(itemId) } : undefined,
  });
};

const goLab = (targetLabId?: number) => {
  if (!targetLabId) return;
  router.push(`/teacher/labs/${targetLabId}/blank-regrade/batch`);
};

const initialize = async () => {
  Object.keys(blankDistributionMap).forEach((key) => delete blankDistributionMap[Number(key)]);
  labs.value = (await listTeacherLabs()).list;
  await fetchBlankItems();
  await refreshAllDistributions();
};

watch(() => route.params.id, () => initialize());
initialize();
</script>

<style scoped>
.blank-batch-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.blank-batch-header,
.blank-batch-panel {
  border: 1px solid var(--color-border-soft);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.05);
}

.blank-batch-header {
  padding: var(--space-4) var(--space-5) var(--space-4);
  background: linear-gradient(180deg, rgba(236, 254, 255, 0.82), rgba(255, 255, 255, 0.98));
}

.blank-batch-question-link {
  border: none;
  background: transparent;
  cursor: pointer;
}

.blank-batch-header__top {
  display: flex;
  justify-content: space-between;
  gap: var(--space-4);
  align-items: flex-start;
  margin-top: var(--space-3);
}

.blank-batch-header h1 {
  margin: 0;
  color: var(--color-text-primary);
  font-family: 'DM Sans', sans-serif;}

.blank-batch-header p {
  color: var(--color-text-muted);
  line-height: var(--line-height-caption);
}

.blank-batch-actions,
.blank-batch-meta,
.blank-batch-chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.blank-batch-actions {
  justify-content: flex-end;
}

.blank-batch-meta {
  margin-top: var(--space-3);
}

.blank-batch-chip,
.blank-batch-answer-chip {
  display: inline-flex;
  align-items: center;
  border-radius: var(--radius-pill);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.blank-batch-chip {
  min-height: 28px;
  padding: 0 var(--space-3);
  background: var(--color-bg-app);
  color: var(--color-text-secondary);
}

.blank-batch-chip strong {
  margin-right: var(--space-1);
  color: var(--color-text-primary);
}

.blank-batch-chip--accent {
  background: var(--color-brand-teacher-soft);
  color: var(--color-brand-teacher);
}

.blank-batch-panel {
  padding: var(--space-4);
}

.blank-batch-table {
  width: 100%;
}

.blank-batch-question-link {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  width: 100%;
  padding: 0;
  text-align: left;
}

.blank-batch-question-link span {
  color: var(--color-brand-teacher);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.blank-batch-question-link strong {
  color: var(--color-text-primary);
  font-size: var(--font-size-base);
  line-height: var(--line-height-heading);
}

.blank-batch-question-link small {
  color: var(--color-text-muted);
  line-height: var(--line-height-caption);
}

.blank-batch-answer-chip {
  min-height: 24px;
  padding: 0 var(--space-2);
  background: var(--color-success-soft);
  color: #166534;
}

.blank-batch-answer-chip--muted {
  background: var(--color-bg-app);
  color: var(--color-text-muted);
}

@media (max-width: 900px) {
  .blank-batch-header__top {
    flex-direction: column;
  }

  .blank-batch-actions {
    justify-content: flex-start;
  }
}
</style>
