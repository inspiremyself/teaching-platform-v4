<template>
  <section class="participation-panel">
    <article v-for="row in overview" :key="row.businessType" class="participation-panel__type">
      <header class="participation-panel__header">
        <div>
          <span class="participation-panel__eyebrow">参与与完成情况</span>
          <h2 class="participation-panel__title">{{ row.label }}</h2>
        </div>
        <div class="participation-panel__rates">
          <span>参与率 {{ formatScore(row.participationRate) }}%</span>
          <span>完成率 {{ formatScore(row.completionRate) }}%</span>
        </div>
      </header>

      <div class="participation-panel__metrics">
        <span>应参加 {{ row.expectedCount }}</span>
        <span>已参与 {{ row.participatedCount }}</span>
        <span>已完成 {{ row.completedCount }}</span>
        <span>未开始 {{ row.notStartedCount }}</span>
      </div>

      <el-table v-if="row.activities.length" :data="row.activities" size="small" border>
        <el-table-column type="index" label="序号" width="48" align="left" :index="plainIndex" fixed />
        <el-table-column prop="businessTitle" label="活动" min-width="280" fixed>
          <template #default="scope">
            <span class="app-table-title-cell" :title="scope.row.businessTitle">{{ scope.row.businessTitle }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="expectedCount" label="应参加" width="90" />
        <el-table-column prop="participatedCount" label="已参与" width="90" />
        <el-table-column prop="completedCount" label="已完成" width="90" />
        <el-table-column prop="notStartedCount" label="未开始" width="90" />
        <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.participation" align="left" fixed="right">
          <template #default="scope">
            <AppActionCell>
              <el-button link type="primary" @click="openDetail(row.businessType, scope.row.businessId)">
                查看名单
              </el-button>
            </AppActionCell>
          </template>
        </el-table-column>
      </el-table>
      <AppEmptyState v-else :description="emptyDescription('noData', '活动数据')" />
    </article>

    <AppDialog v-model="dialogVisible" size="lg" title="未开始名单" @closed="closeDetail">
      <el-alert v-if="error" :title="error" type="error" show-icon />
      <el-table v-if="detail" :data="detail.students" size="small" border v-loading="loading">
        <el-table-column type="index" label="序号" width="48" align="left" :index="plainIndex" />
        <el-table-column label="学生" min-width="280">
          <template #default="scope">
            <div class="participation-student-cell">
              <strong class="app-table-title-cell" :title="scope.row.studentName">{{ scope.row.studentName }}</strong>
              <span>{{ scope.row.studentNo }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="参与状态" min-width="140">
          <template #default="scope">{{ participationLabel(scope.row.participation) }}</template>
        </el-table-column>
        <el-table-column label="完成情况" min-width="140">
          <template #default="scope">{{ completionLabel(scope.row.completion) }}</template>
        </el-table-column>
        <el-table-column label="提交时间" min-width="180">
          <template #default="scope">{{ scope.row.submittedAt || '-' }}</template>
        </el-table-column>
      </el-table>
      <AppEmptyState v-else-if="!error" :description="emptyDescription('noData', '学生名单')" />
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
      </template>
    </AppDialog>
  </section>
</template>

<script setup lang="ts">
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { ACTION_COLUMN_WIDTHS } from '@/utils/actionColumnWidth';
import { useTeacherParticipation } from '@/composables/useTeacherParticipation';
import type { TeacherParticipationOverview } from '@/types/analysis';
import { formatScore } from '@/utils/format';
import { plainIndex } from '@/utils/tableIndex';
import AppActionCell from '@/components/ui/AppActionCell.vue';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppDialog from '@/components/ui/AppDialog.vue';

withDefaults(defineProps<{ overview: TeacherParticipationOverview }>(), { overview: () => [] });

const { detail, loading, error, dialogVisible, openDetail, closeDetail } = useTeacherParticipation();

const participationLabel = (value: 'NOT_STARTED' | 'PARTICIPATED') =>
  value === 'NOT_STARTED' ? '未开始' : '已参与';

const completionLabel = (value: 'COMPLETED' | 'IN_PROGRESS') =>
  value === 'COMPLETED' ? '已完成' : '进行中';
</script>

<style scoped>
.participation-panel {
  display: grid;
  gap: var(--space-4);
  min-width: 0;
}

.participation-panel__type {
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
  padding: var(--space-4);
  border: 1px solid var(--el-border-color-lighter, var(--color-ep-fill));
  border-radius: var(--radius-md);
  background: var(--color-surface);
}

.participation-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.participation-panel__eyebrow {
  color: var(--el-color-info);
  font-size: var(--font-size-sm);
}

.participation-panel__title {
  margin: var(--space-1) 0 0;
  font-size: var(--font-size-lg);
}

.participation-panel__rates {
  display: flex;
  gap: var(--space-3);
  color: var(--color-ep-primary);
  font-size: var(--font-size-base);
}

.participation-panel__metrics {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4);
  margin: var(--space-3) 0;
  color: var(--color-slate-500);
  font-size: var(--font-size-base);
}

.participation-student-cell {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.participation-student-cell span {
  color: var(--el-color-info);
  font-size: var(--font-size-sm);
}
</style>
