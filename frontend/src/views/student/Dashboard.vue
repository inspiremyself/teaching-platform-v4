<template>
  <div class="student-dashboard workbench-page">
    <section class="workbench-header student-dashboard__header">
      <div class="workbench-header__top">
        <div class="workbench-header__main">
          <h1>欢迎回来{{ displayNameSuffix }}。</h1>
          <p>优先看待完成任务与最近反馈。</p>
        </div>
        <div class="workbench-header__actions">
          <el-button type="primary" @click="loadDashboard" :loading="loading">刷新</el-button>
        </div>
      </div>

      <div class="workbench-meta" v-if="localizedSummaryCards.length">
        <span v-for="card in localizedSummaryCards" :key="card.key" class="workbench-meta__item">
          <strong>{{ card.value }}</strong> {{ card.title }}
        </span>
      </div>
    </section>

    <el-skeleton v-if="loading && !loaded" :rows="8" animated />

    <template v-else>
      <div v-if="loadError" class="state-card">
        <AppEmptyState tone="error" title="学生工作台加载失败" :description="loadError">
          <template #actions>
            <el-button type="primary" @click="loadDashboard">重新加载</el-button>
          </template>
        </AppEmptyState>
      </div>

      <div v-else class="student-grid">
        <section class="student-main-column">
          <el-card class="student-card" shadow="never">
            <template #header>
              <div class="card-head-row">
                <div>
                  <span class="section-title">待办任务</span>
                </div>
              </div>
            </template>
            <div v-if="upcomingTasks.length" class="task-stack">
              <button v-for="task in upcomingTasks" :key="`${task.type}-${task.title}`" type="button" class="student-task-card" @click="router.push(task.route)">
                <div class="student-task-card__icon">
                  <span class="material-symbols-outlined">task_alt</span>
                </div>
                <div>
                  <h3>{{ task.title }}</h3>
                  <p>{{ localizedTaskType(task.type) }} · {{ formatShortDateTime(task.dueAt, { fallback: '时间待定' }) }}</p>
                </div>
                <span class="material-symbols-outlined student-task-card__arrow">arrow_forward_ios</span>
              </button>
            </div>
            <AppEmptyState v-else description="当前没有待办任务" />
          </el-card>

          <el-card class="student-card" shadow="never">
            <template #header>
              <div class="card-head-row">
                  <span class="section-title">最近学习动态</span>
              </div>
            </template>
            <AppTableCard v-if="recentFeedback.length">
              <template #header><h2>最近反馈</h2></template>
              <el-table :data="recentFeedback" empty-text="暂时没有新的评分反馈">
                <el-table-column type="index" label="序号" width="48" align="left" fixed :index="plainIndex" />
                <el-table-column label="标题与说明" min-width="280">
                  <template #default="{ row }">
                    <strong class="app-table-title-cell" :title="row.businessName">{{ row.businessName }}</strong>
                    <p class="student-feedback-desc">{{ localizedTaskType(row.businessType) }} · 得分 {{ row.score }} · {{ formatShortDateTime(row.gradedAt, { fallback: '时间待定' }) }}</p>
                  </template>
                </el-table-column>
              </el-table>
            </AppTableCard>
            <AppEmptyState v-else description="暂时没有新的评分反馈" />
          </el-card>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { getStudentDashboard } from '@/api/student';
import { formatShortDateTime } from '@/utils/format';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import { plainIndex } from '@/utils/tableIndex';

type SummaryCard = {
  key: string;
  title: string;
  value: number | string;
  description: string;
};

type UpcomingTask = {
  type: string;
  title: string;
  dueAt: string | null;
  route: string;
};

type FeedbackItem = {
  businessType: string;
  businessName: string;
  score: number;
  gradedAt: string | null;
};

const authStore = useAuthStore();
const { user } = storeToRefs(authStore);
const router = useRouter();
const loading = ref(false);
const loaded = ref(false);
const loadError = ref('');
const summaryCards = ref<SummaryCard[]>([]);
const upcomingTasks = ref<UpcomingTask[]>([]);
const recentFeedback = ref<FeedbackItem[]>([]);
const displayNameSuffix = computed(() => (user.value?.displayName ? `，${user.value.displayName}` : ''));

const translateStudentText = (text: string) => {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return text;
  if (/[\u4e00-\u9fff]/.test(text)) return text;
  if (/lab/.test(normalized)) return '实验';
  if (/homework|assignment/.test(normalized)) return '作业';
  if (/exam|test|quiz/.test(normalized)) return '考试';
  if (/material|resource/.test(normalized)) return '资料';
  if (/task|todo/.test(normalized)) return '待办';
  if (/score|grade/.test(normalized)) return '成绩';
  if (/pending/.test(normalized)) return '待处理';
  if (/completed|finished/.test(normalized)) return '已完成';
  if (/upcoming/.test(normalized)) return '即将开始';
  return text;
};

const localizedSummaryCards = computed(() => summaryCards.value.map(card => ({
  ...card,
  title: translateStudentText(card.title),
  description: translateStudentText(card.description),
 })));

const localizedTaskType = (value: string) => translateStudentText(value);

const loadDashboard = async () => {
  loading.value = true;
  loadError.value = '';
  try {
    const data = await getStudentDashboard();
    summaryCards.value = data.summaryCards ?? [];
    upcomingTasks.value = data.upcomingTasks ?? [];
    recentFeedback.value = data.recentFeedback ?? [];
    loaded.value = true;
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '学生工作台加载失败';
  } finally {
    loading.value = false;
  }
};

onMounted(loadDashboard);
</script>

<style scoped>
.student-dashboard {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.student-dashboard h1 {
  margin: 0;
  color: #191c22;
}

.student-dashboard p {
  margin: var(--space-2) 0 0;
  color: #414753;
  font-size: var(--font-size-base);
}

.student-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-4);
}

.student-main-column {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.student-card {
  border: 1px solid rgba(193, 198, 214, 0.45);
  border-radius: var(--radius-xl);
  box-shadow: 0 8px 24px rgba(25, 28, 34, 0.05);
}

.card-head-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-head-row p {
  margin: var(--space-1) 0 0;
  color: #727785;
  font-size: var(--font-size-sm);
}

.section-title {
  font-size: var(--font-size-xl);
  font-weight: var(--font-weight-bold);
  color: #191c22;
}

.task-stack,
.feedback-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.student-task-card {
  border: none;
  text-align: left;
  display: flex;
  align-items: center;
  gap: var(--space-4);
  width: 100%;
  padding: var(--space-4);
  border-radius: var(--radius-xl);
  background: #f9f9ff;
  cursor: pointer;
}

.student-task-card__icon {
  width: 48px;
  height: 48px;
  border-radius: var(--radius-xl);
  display: flex;
  align-items: center;
  justify-content: center;
  background: #a0f399;
  color: #217128;
}

.student-task-card h3 {
  margin: 0;
  font-size: var(--font-size-lg);
  color: #191c22;
}

.student-task-card p,
.feedback-item p {
  margin: 0;
  color: #727785;
  line-height: var(--line-height-body);
  font-size: var(--font-size-base);
}

.student-task-card__arrow {
  margin-left: auto;
  color: #727785;
}

.feedback-item {
  display: flex;
  gap: var(--space-3);
  align-items: flex-start;
}

.feedback-item__dot {
  width: 12px;
  height: 12px;
  border-radius: var(--radius-pill);
  margin-top: var(--space-2);
  background: #005bbf;
}

.feedback-item strong {
  color: #191c22;
}

</style>
