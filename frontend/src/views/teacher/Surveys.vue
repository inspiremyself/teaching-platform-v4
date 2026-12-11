<template>
  <div class="teacher-surveys-page workbench-page survey-compact-sticky">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header survey-list-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>问卷管理</h1>
            <p>创建、发布并查看问卷统计，题目库入口不在侧栏重复展示。</p>
          </div>
          <div class="workbench-header__actions">
            <el-button @click="router.push('/teacher/survey-questions')">题目库</el-button>
            <el-button type="primary" @click="router.push('/teacher/surveys/new')">新建问卷</el-button>
          </div>
        </div>
      </section>

      <AppToolbarCard>
        <div class="survey-list-filters">
          <el-input
            v-model="keyword"
            class="app-search-field"
            clearable
            placeholder="搜索问卷标题"
            @keyup.enter="reload"
          />
          <el-select v-model="status" class="app-filter-field" clearable placeholder="全部状态" @change="reload">
            <el-option v-for="option in statusOptions" :key="option.value" :label="option.label" :value="option.value" />
          </el-select>
          <el-button type="primary" @click="reload">查询</el-button>
          <el-button link type="primary" @click="resetFilters">清空筛选</el-button>
        </div>
      </AppToolbarCard>
    </div>

    <AppTableCard>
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
        <el-table-column label="操作" width="260" align="left" fixed="right">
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

      <div v-if="loadError" class="survey-list__error">
        <AppEmptyState tone="error" title="问卷列表加载失败" :description="loadError">
          <template #actions><el-button type="primary" @click="fetchData">重新加载</el-button></template>
        </AppEmptyState>
      </div>
    </AppTableCard>

    <AppListPagination
      :page="page"
      :page-size="pageSize"
      :total="total"
      @update:page="value => { page = value; void fetchData() }"
      @size-change="value => { pageSize = value; page = 1; void fetchData() }"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import AppStatusTag from '@/components/ui/AppStatusTag.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';
import { closeSurvey, copySurvey, getSurveyDetail, listTeacherSurveys, publishSurvey } from '@/api/surveys';
import { SURVEY_STATUS, SURVEY_TARGET_TYPE } from '@/types/enums';
import { indexWithPage } from '@/utils/tableIndex';
import { formatDateTime } from '@/utils/format';
import { sortPayloadToQuery } from '@/utils/listQuery';
import { surveyStatusLabel, surveyStatusTone, validateSurveyForPublish } from '@/utils/surveyForm';
import type { SurveyListItem, SurveySectionDraft } from '@/types/survey';

const router = useRouter();
const rows = ref<SurveyListItem[]>([]);
const keyword = ref('');
const status = ref('');
const sortBy = ref('id');
const sortDir = ref<'asc' | 'desc'>('desc');
const page = ref(1);
const pageSize = ref(10);
const total = ref(0);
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
  try {
    const result = await listTeacherSurveys({
      page: page.value,
      pageSize: pageSize.value,
      keyword: keyword.value || undefined,
      status: status.value || undefined,
      sortBy: sortBy.value,
      sortDir: sortDir.value,
    });
    rows.value = result.list;
    total.value = result.total;
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '问卷列表加载失败';
  } finally {
    loading.value = false;
  }
};

const reload = () => {
  page.value = 1;
  void fetchData();
};

const resetFilters = () => {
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
    const summary = `《${detail.title}》将发布给 ${classCount} 个班级、${studentCount} 名学生，共 ${questionCount} 题。发布后题目结构将锁定。`;
    try {
      await ElMessageBox.confirm(summary, '确认发布问卷', {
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
</script>

<style scoped>
.survey-list-filters {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.survey-list__error {
  padding: var(--space-4);
}
</style>
