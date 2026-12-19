<template>
  <WorkbenchShell
    title="问卷"
    description="创建、发布并查看问卷统计，题目库入口不在侧栏重复展示。"
    sticky-header
  >
    <template #actions>
      <ActionButton label="题目库" tone="ghost" @click="router.push('/teacher/survey-questions')" />
      <ActionButton label="新建问卷" tone="primary" @click="router.push('/teacher/surveys/new')" />
    </template>
    <template #meta>
      <span class="workbench-meta__item"><strong>{{ summary.total }}</strong> 问卷总数</span>
      <span class="workbench-meta__item"><strong>{{ summary.filtered }}</strong> 筛选结果</span>
      <span class="workbench-meta__item"><strong>{{ summary.inProgress }}</strong> 进行中</span>
      <span class="workbench-meta__item workbench-meta__item--accent"><strong>{{ summary.closed }}</strong> 已关闭</span>
    </template>
    <template #toolbar>
      <div class="toolbar-row">
        <div class="toolbar-search app-search-field">
          <span class="material-symbols-outlined">search</span>
          <el-input
            :model-value="keyword"
            clearable
            placeholder="搜索问卷标题"
            @input="onKeywordInput"
          />
        </div>
        <el-select
          class="app-filter-field"
          :model-value="status"
          clearable
          placeholder="全部状态"
          @change="onStatusChange"
        >
          <el-option v-for="option in statusOptions" :key="option.value" :label="option.label" :value="option.value" />
        </el-select>
        <el-button link type="primary" @click="resetFilters">清空筛选</el-button>
      </div>
    </template>

    <!-- D7 / U1：错误态不放入 AppTableCard，表格卡只承载表格 / 分页 / 表格空态 -->
    <div v-if="loadError">
      <AppEmptyState tone="error" title="问卷列表加载失败" :description="loadError">
        <template #actions><el-button type="primary" @click="fetchData">重新加载</el-button></template>
      </AppEmptyState>
    </div>
    <AppTableCard v-else>
      <el-table :data="rows" v-loading="loading" empty-text="暂无问卷" @sort-change="onSortChange">
        <el-table-column type="index" label="序号" width="48" :index="indexWithPage(page, pageSize)" />
        <el-table-column prop="title" label="问卷标题" min-width="240" sortable="custom" show-overflow-tooltip />
        <el-table-column label="状态" min-width="100">
          <template #default="{ row }">
            <AppStatusTag :tone="surveyStatusTone(row.status)" :label="surveyStatusLabel(row.status)" />
          </template>
        </el-table-column>
        <el-table-column label="答卷数" min-width="100">
          <template #default="{ row }">{{ row.responseCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="创建时间" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.surveys" align="left" fixed="right">
          <template #default="{ row }">
            <AppActionCell>
              <el-button
                v-if="row.status === SURVEY_STATUS.DRAFT"
                link
                type="primary"
                @click="router.push(`/teacher/surveys/${row.id}/edit`)"
              >编辑</el-button>
              <el-button
                v-else
                link
                type="primary"
                @click="router.push(`/teacher/surveys/${row.id}/edit?mode=view`)"
              >查看</el-button>
              <el-button link type="primary" @click="router.push(`/teacher/surveys/${row.id}/results`)">结果</el-button>
              <el-button link type="primary" @click="router.push(`/teacher/surveys/${row.id}/responses`)">逐份查看</el-button>
              <el-button link type="primary" :loading="copyingId === row.id" @click="copy(row.id)">复制</el-button>
              <el-button
                v-if="row.status === SURVEY_STATUS.DRAFT"
                type="primary"
                :loading="publishingId === row.id"
                :disabled="publishingId !== null"
                @click="publishRow(row.id)"
              >发布</el-button>
              <el-button
                v-else-if="row.status === SURVEY_STATUS.PUBLISHED"
                link
                type="danger"
                :loading="closingId === row.id"
                :disabled="closingId !== null"
                @click="closeRow(row.id)"
              >关闭</el-button>
            </AppActionCell>
          </template>
        </el-table-column>
      </el-table>
    </AppTableCard>

    <AppListPagination
      v-if="!loadError"
      :page="page"
      :page-size="pageSize"
      :total="total"
      @update:page="value => { page = value; void fetchData() }"
      @size-change="value => { pageSize = value; page = 1; void fetchData() }"
    />
  </WorkbenchShell>
</template>

<script setup lang="ts">
import { ACTION_COLUMN_WIDTHS } from '@/utils/actionColumnWidth';
import { onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import ActionButton from './components/workbench/ActionButton.vue';
import WorkbenchShell from './components/workbench/WorkbenchShell.vue';
import { closeSurvey, copySurvey, getSurveyDetail, getTeacherSurveySummary, listTeacherSurveys, publishSurvey } from '@/api/surveys';
import { SURVEY_STATUS, SURVEY_TARGET_TYPE } from '@/types/enums';
import { indexWithPage } from '@/utils/tableIndex';
import { formatDateTime } from '@/utils/format';
import { sortPayloadToQuery } from '@/utils/listQuery';
import { surveyStatusLabel, surveyStatusTone, validateSurveyForPublish } from '@/utils/surveyForm';
import type { SurveyListItem, SurveySectionDraft, SurveyTeacherSummary } from '@/types/survey';

const DEBOUNCE_MS = 300;

const router = useRouter();
const rows = ref<SurveyListItem[]>([]);
const keyword = ref('');
const status = ref('');
const sortBy = ref('id');
const sortDir = ref<'asc' | 'desc'>('desc');
const page = ref(1);
const pageSize = ref(10);
const total = ref(0);
const summary = ref<SurveyTeacherSummary>({ total: 0, filtered: 0, inProgress: 0, closed: 0 });
const loading = ref(false);
const loadError = ref('');
const copyingId = ref<number | null>(null);
const closingId = ref<number | null>(null);
const publishingId = ref<number | null>(null);

const statusOptions = [
  { label: '草稿', value: SURVEY_STATUS.DRAFT },
  { label: '进行中', value: SURVEY_STATUS.PUBLISHED },
  { label: '已结束', value: SURVEY_STATUS.CLOSED },
];

const fetchData = async () => {
  loading.value = true;
  loadError.value = '';
  const params = {
    page: page.value,
    pageSize: pageSize.value,
    keyword: keyword.value || undefined,
    status: status.value || undefined,
    sortBy: sortBy.value,
    sortDir: sortDir.value,
  };
  try {
    const [result, counts] = await Promise.all([
      listTeacherSurveys(params),
      getTeacherSurveySummary(params),
    ]);
    rows.value = result.list;
    total.value = result.total;
    summary.value = counts;
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '问卷列表加载失败';
    summary.value = { total: 0, filtered: 0, inProgress: 0, closed: 0 };
  } finally {
    loading.value = false;
  }
};

const reload = () => {
  page.value = 1;
  void fetchData();
};

let keywordTimer: ReturnType<typeof setTimeout> | undefined;
const onKeywordInput = (value: string) => {
  keyword.value = value;
  if (keywordTimer) clearTimeout(keywordTimer);
  keywordTimer = setTimeout(() => {
    keywordTimer = undefined;
    reload();
  }, DEBOUNCE_MS);
};

const onStatusChange = (value: string) => {
  status.value = value;
  reload();
};

const resetFilters = () => {
  if (keywordTimer) clearTimeout(keywordTimer);
  keywordTimer = undefined;
  keyword.value = '';
  status.value = '';
  reload();
};

const onSortChange = (payload: { prop: string; order: 'ascending' | 'descending' | null }) => {
  const next = sortPayloadToQuery(payload, 'id', 'desc');
  sortBy.value = next.sortBy;
  sortDir.value = next.sortDir;
  reload();
};

const closeRow = async (id: number) => {
  if (closingId.value !== null) return;
  closingId.value = id;
  try {
    await closeSurvey(id);
    ElMessage.success('问卷已关闭');
    await reload();
  } finally {
    closingId.value = null;
  }
};

const copy = async (id: number) => {
  copyingId.value = id;
  try {
    const created = await copySurvey(id);
    ElMessage.success('已复制为草稿');
    await router.push(`/teacher/surveys/${created.id}/edit`);
  } finally {
    copyingId.value = null;
  }
};

const publishRow = async (id: number) => {
  if (publishingId.value !== null) return;
  publishingId.value = id;
  let stage: 'load' | 'route' | 'publish' = 'load';
  try {
    const detail = await getSurveyDetail(id);
    const problems = validateSurveyForPublish({
      ...detail,
      sections: detail.sections as SurveySectionDraft[],
    });
    if (problems.length) {
      try {
        await ElMessageBox.alert(problems.join('；'), '发布前检查未通过', {
          type: 'warning',
          confirmButtonText: '去编辑',
        });
      } catch {
        return;
      }
      stage = 'route';
      await router.push(`/teacher/surveys/${id}/edit`);
      return;
    }
    const classCount = detail.targets.filter(target => target.targetType === SURVEY_TARGET_TYPE.CLASS).length;
    const studentCount = detail.targets.filter(target => target.targetType === SURVEY_TARGET_TYPE.STUDENT).length;
    const questionCount = detail.sections.reduce((sum, section) => sum + (section.questions?.length ?? 0), 0);
    const publishSummary = `《${detail.title}》将发布给 ${classCount} 个班级、${studentCount} 名学生，共 ${questionCount} 题。发布后题目结构将锁定。`;
    try {
      await ElMessageBox.confirm(publishSummary, '确认发布问卷', {
        type: 'warning',
        confirmButtonText: '确认发布',
        cancelButtonText: '取消',
      });
    } catch {
      return;
    }
    stage = 'publish';
    await publishSurvey(id);
    ElMessage.success('问卷已发布');
    await reload();
  } catch (error) {
    const fallback = stage === 'load' ? '加载问卷失败' : stage === 'route' ? '跳转编辑页失败' : '发布失败';
    ElMessage.error(error instanceof Error ? error.message : fallback);
  } finally {
    publishingId.value = null;
  }
};

onMounted(fetchData);
onUnmounted(() => {
  if (keywordTimer) clearTimeout(keywordTimer);
});
</script>
