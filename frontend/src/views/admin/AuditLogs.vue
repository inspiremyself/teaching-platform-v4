<template>
  <div class="page admin-audit-logs workbench-page">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>操作日志</h1>
          </div>
          <div class="workbench-header__actions">
            <el-button link type="primary" :loading="loading" @click="loadLogs">刷新</el-button>
          </div>
        </div>
      </section>

      <AppToolbarCard>
        <div class="toolbar-row">
          <el-select v-model="actionFilter" clearable placeholder="操作类型" class="app-filter-field--wide" @change="onFilterChange">
            <el-option v-for="item in actionOptions" :key="item" :label="item" :value="item" />
          </el-select>
          <el-date-picker
            v-model="dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
            @change="onFilterChange"
          />
        </div>
      </AppToolbarCard>
    </div>

    <AppTableCard>
      <el-table :data="rows" v-loading="loading" :empty-text="emptyDescription('noData', '操作日志')">
        <el-table-column type="index" label="序号" width="48" align="left" :index="indexWithPage(page, pageSize)" />
        <el-table-column label="时间" min-width="160">
          <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作者" min-width="280">
          <template #default="{ row }">
            <div class="identity-cell">
              <strong class="app-table-title-cell" :title="row.displayName || '—'">{{ row.displayName || '—' }}</strong>
              <span v-if="row.username">账号 {{ row.username }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="action" label="操作" width="160" />
        <el-table-column label="资源" min-width="280">
          <template #default="{ row }">
            <div class="identity-cell">
              <strong class="app-table-title-cell" :title="row.resourceType || '—'">{{ row.resourceType || '—' }}</strong>
              <span v-if="row.resourceId">ID {{ row.resourceId }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="详情" min-width="160">
          <template #default="{ row }">
            <AppActionCell v-if="row.detailJson">
              <el-popover placement="left" width="360" trigger="click">
                <template #reference>
                  <el-button link type="primary">查看 JSON</el-button>
                </template>
                <pre class="audit-json">{{ formatJson(row.detailJson) }}</pre>
              </el-popover>
            </AppActionCell>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <el-table-column prop="traceId" label="Trace" min-width="160" show-overflow-tooltip />
      </el-table>

      <AppListPagination
        :page="page"
        :page-size="pageSize"
        :total="total"
        @update:page="onPageChange"
        @size-change="onPageSizeChange"
      />
    </AppTableCard>
  </div>
</template>

<script setup lang="ts">
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { onMounted, ref } from 'vue';
import { indexWithPage } from '@/utils/tableIndex';
import { listAuditLogs } from '@/api/admin';
import type { AuditLogListItem } from '@/types/admin';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import AppListPagination from '@/components/ui/AppListPagination.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue';

const loading = ref(false);
const rows = ref<AuditLogListItem[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);
const actionFilter = ref<string | undefined>();
const dateRange = ref<[string, string] | null>(null);

const actionOptions = [
  'LOGIN_SUCCESS',
  'LOGIN_FAILURE',
  'STUDENT_CREATE',
  'STUDENT_UPDATE',
  'STUDENT_STATUS',
  'STUDENT_PASSWORD_RESET',
  'CLASS_UPDATE',
  'TEACHER_CREATE',
  'QUESTION_DELETE',
];

function formatTime(value: string) {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}

function formatJson(raw: string) {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

function onFilterChange() {
  page.value = 1;
  void loadLogs();
}

function onPageChange(value: number) {
  page.value = value;
  void loadLogs();
}

function onPageSizeChange(size: number) {
  pageSize.value = size;
  page.value = 1;
  void loadLogs();
}

async function loadLogs() {
  loading.value = true;
  try {
    const params: Record<string, string | number | undefined> = {
      page: page.value,
      pageSize: pageSize.value,
    };
    if (actionFilter.value) params.action = actionFilter.value;
    if (dateRange.value?.[0]) params.from = dateRange.value[0];
    if (dateRange.value?.[1]) params.to = dateRange.value[1];
    const data = await listAuditLogs(params);
    rows.value = data.list;
    total.value = data.total;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadLogs();
});
</script>

<style scoped>
.audit-json {
  margin: 0;
  font-size: var(--font-size-sm);
  white-space: pre-wrap;
  word-break: break-all;
}
</style>
