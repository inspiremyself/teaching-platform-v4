<template>
  <div class="scores-page workbench-page">
    <section class="workbench-header scores-header sticky-page-header">
      <div class="workbench-header__top">
        <div class="workbench-header__main">
          <div class="scores-header__title-row">
            <h1>成绩反馈</h1>
          </div>
        </div>
        <div class="workbench-header__actions scores-hero__actions">
          <el-button link type="primary" @click="loadScores" :loading="loading">刷新</el-button>
        </div>
      </div>

      <div class="workbench-meta scores-meta" v-if="summaryCards.length">
        <span v-for="card in summaryCards" :key="card.key" class="workbench-meta__item">
          <strong>{{ card.value }}</strong> {{ card.title }}
        </span>
      </div>
    </section>

    <el-skeleton v-if="loading && !loaded" :rows="10" animated />

    <template v-else>
      <div v-if="loadError" class="state-card">
        <AppErrorState :description="loadError" @retry="loadScores" />
      </div>

      <template v-else>
        <section class="overview-grid overview-grid--flat">
          <article class="overall-card overall-card--flat">
            <div class="overall-card__flat-topline">
              <div>
                <div class="overall-card__label">总评</div>
                <h2>{{ primarySummaryCard?.title ?? '当前成绩总览' }}</h2>
              </div>
              <div class="overall-card__badge">{{ scoreLevelLabel }}</div>
            </div>

            <div class="overall-card__flat-main">
              <div class="overall-card__flat-score">
                <span class="overall-card__flat-score-label">平均成绩</span>
                <strong>{{ primarySummaryCard?.value ?? '--' }}</strong>
              </div>

              <div class="overall-card__flat-stats">
                <div class="overall-stat overall-stat--compact">
                  <span>已评分任务</span>
                  <strong>{{ completedItemsDisplay }}</strong>
                </div>
                <div class="overall-stat overall-stat--compact">
                  <span>当前最强板块</span>
                  <strong>{{ strongestGroup?.label ?? '待形成判断' }}</strong>
                </div>
              </div>
            </div>

            <p class="overall-card__desc overall-card__desc--flat">{{ overallInterpretation }}</p>
          </article>

          <div class="metric-stack metric-stack--flat">
            <article v-for="(card, index) in secondarySummaryCards" :key="card.key" class="metric-card metric-card--compact">
              <div :class="['metric-card__icon', `metric-card__icon--${index}`]">
                <span class="material-symbols-outlined app-icon--sm">{{ secondaryMetricIcon(index) }}</span>
              </div>
              <div>
                <div class="metric-card__label app-table-title-cell" :title="card.title">{{ card.title }}</div>
                <div class="metric-card__value">{{ card.value }}</div>
              </div>
            </article>

            <article class="metric-card metric-card--progress">
              <div class="metric-card__header">
                <div>
                  <div class="metric-card__label">完成率</div>
                  <div class="metric-card__value">{{ completionRateDisplay }}</div>
                </div>
                <span class="metric-card__pill">{{ groupedScores.length }} 个成绩分组</span>
              </div>
              <el-progress :percentage="completionRateNumeric" :stroke-width="10" :show-text="false" color="var(--color-brand-teacher-border)" />
            </article>
          </div>
        </section>

        <div class="workspace-grid">
          <section class="workspace-main">
            <!-- D7 / U2：外层去卡片外观，避免 AppTableCard 卡中卡与双缩进 -->
            <section class="scores-card">
              <div class="card-header-row card-header-row--tight">
                <div>
                  <span class="section-title">成绩构成与分组表现</span>
                  <p>按实验、作业、考试分组查看当前均分和最近记录。</p>
                </div>
                <div class="header-meta">共 {{ recentRecords.length }} 条已评分记录</div>
              </div>

              <div v-if="groupSections.length" class="group-section-list">
                <section v-for="section in groupSections" :key="section.businessType" class="group-section">
                  <div class="group-section__header">
                    <div class="group-section__title-wrap">
                      <div :class="['group-section__icon', `group-section__icon--${section.businessType.toLowerCase()}`]">
                        <span class="material-symbols-outlined app-icon--sm">{{ section.icon }}</span>
                      </div>
                      <div>
                        <h3 class="app-table-title-cell" :title="section.label">{{ section.label }}</h3>
                        <p>{{ section.scoreCount }} 条记录 · {{ section.performanceLabel }}</p>
                      </div>
                    </div>
                    <div class="group-section__meta">
                      <strong>{{ formatScore(section.avgScore) }}</strong>
                      <small>组内均分</small>
                    </div>
                  </div>

                  <AppTableCard v-if="section.records.length" class="group-section__body">
                    <template #header><h2>{{ section.label }}记录</h2></template>
                    <el-table :data="section.records" :empty-text="emptyDescription('noData', '分组最近评分记录')">
                      <el-table-column type="index" label="序号" width="48" align="left" fixed :index="plainIndex" />
                      <el-table-column label="项目" min-width="280" fixed>
                        <template #default="{ row }">
                          <span class="app-table-title-cell" :title="row.businessName">{{ row.businessName }}</span>
                        </template>
                      </el-table-column>
                      <el-table-column label="类型" min-width="140">
                        <template #default="{ row }">{{ typeLabel(row.businessType) }}</template>
                      </el-table-column>
                      <el-table-column label="成绩" min-width="120">
                        <template #default="{ row }">{{ scoreText(row.score) }}</template>
                      </el-table-column>
                      <el-table-column label="时间" min-width="180">
                        <template #default="{ row }">{{ formatDateTime(row.gradedAt) }}</template>
                      </el-table-column>
                    </el-table>
                  </AppTableCard>
                  <AppEmptyState v-else :description="emptyDescription('noData', '分组最近评分记录')" />
                </section>
              </div>

              <AppEmptyState v-else :description="emptyDescription('noData', '分组表现数据')" />
            </section>

            <section class="scores-card">
              <div class="card-header-row card-header-row--tight">
                <div>
                  <span class="section-title">最近评分动态</span>
                  <p>按最近评分时间回看最新成绩变化。</p>
                </div>
              </div>

              <AppTableCard v-if="recentHighlights.length">
                <template #header><h2>评分记录明细</h2></template>
                <el-table :data="recentHighlights" :empty-text="emptyDescription('noData', '最近评分记录')">
                  <el-table-column type="index" label="序号" width="48" align="left" fixed :index="plainIndex" />
                  <el-table-column label="项目" min-width="280" fixed>
                    <template #default="{ row }">
                      <span class="app-table-title-cell" :title="row.businessName">{{ row.businessName }}</span>
                    </template>
                  </el-table-column>
                  <el-table-column label="类型" min-width="140">
                    <template #default="{ row }">{{ typeLabel(row.businessType) }}</template>
                  </el-table-column>
                  <el-table-column label="成绩" min-width="120">
                    <template #default="{ row }">{{ scoreText(row.score) }}</template>
                  </el-table-column>
                  <el-table-column label="时间" min-width="180">
                    <template #default="{ row }">{{ formatDateTime(row.gradedAt) }}</template>
                  </el-table-column>
                </el-table>
              </AppTableCard>

              <AppEmptyState v-else :description="emptyDescription('noData', '最近评分记录')" />
            </section>
          </section>

          <aside class="workspace-side">
            <section id="feedback-panel" class="scores-card">
              <div class="card-header-row card-header-row--tight">
                <div>
                  <span class="section-title">反馈说明</span>
                  <p>提炼教师反馈和系统提示。</p>
                </div>
              </div>

              <div v-if="feedbackNotes.length" class="feedback-panel">
                <div class="feedback-hero">
                  <div class="feedback-hero__avatar">
                    <span class="material-symbols-outlined app-icon--md">chat</span>
                  </div>
                  <div>
                    <div class="feedback-hero__label">重点反馈</div>
                    <h3 class="app-table-title-cell" :title="feedbackNotes[0]?.title">{{ feedbackNotes[0]?.title }}</h3>
                    <p>{{ feedbackNotes[0]?.description }}</p>
                  </div>
                </div>

                <AppTableCard>
                  <template #header><h2>反馈清单</h2></template>
                  <el-table :data="feedbackNotes" :empty-text="emptyDescription('noData', '反馈说明')">
                    <el-table-column type="index" label="序号" width="48" align="left" fixed :index="plainIndex" />
                    <el-table-column label="标题与说明" min-width="280">
                      <template #default="{ row }">
                        <strong class="app-table-title-cell" :title="row.title">{{ row.title }}</strong>
                        <p class="scores-table-desc">{{ row.description }}</p>
                      </template>
                    </el-table-column>
                  </el-table>
                </AppTableCard>
              </div>

              <AppEmptyState v-else :description="emptyDescription('noData', '反馈说明')" />
            </section>

            <section class="scores-card">
              <div class="card-header-row card-header-row--tight">
                <div>
                  <span class="section-title">成绩解读与下一步</span>
                  <p>给出当前最值得优先处理的学习方向。</p>
                </div>
              </div>

              <AppTableCard>
                <template #header><h2>改进建议</h2></template>
                <el-table :data="actionableInsights" :empty-text="emptyDescription('noData', '改进建议')">
                  <el-table-column type="index" label="序号" width="48" align="left" fixed :index="plainIndex" />
                  <el-table-column label="标题与说明" min-width="280">
                    <template #default="{ row }">
                      <strong class="app-table-title-cell" :title="row.title">{{ row.title }}</strong>
                      <p class="scores-table-desc">{{ row.description }}</p>
                    </template>
                  </el-table-column>
                </el-table>
              </AppTableCard>
            </section>
          </aside>
        </div>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import AppErrorState from '@/components/ui/AppErrorState.vue';
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { inject } from 'vue';
import { ScoresKey } from '@/composables/useScores';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
import AppTableCard from '@/components/ui/AppTableCard.vue';
import { formatDateTime, formatScore } from '@/utils/format';
import { plainIndex } from '@/utils/tableIndex';
const { loading, loaded, loadError, summaryCards, groupedScores, recentRecords, feedbackNotes, primarySummaryCard, secondarySummaryCards, completionRateNumeric, completionRateDisplay, completedItemsDisplay, strongestGroup, scoreLevelLabel, overallInterpretation, recentHighlights, performanceLabel, groupSections, actionableInsights, loadScores, secondaryMetricIcon, typeLabel } = inject(ScoresKey)!;

const scoreText = (value: number) => `${formatScore(value, { stripTrailingZero: true })} 分`;
</script>

<style scoped>
.scores-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.scores-header {
  padding: var(--space-2xl) var(--space-3) var(--space-md);
}
.scores-header__title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}
.scores-hero {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--space-5);
  padding: var(--space-9xl) var(--space-7);
  border-radius: var(--radius-xl);
  background: radial-gradient(circle at top right, rgba(45, 212, 191, 0.16), transparent 30%),
    linear-gradient(135deg, rgba(255, 255, 255, 0.96), rgba(240, 253, 250, 0.92));
  border: 1px solid rgba(153, 246, 228, 0.6);
  box-shadow: 0 20px 44px rgba(15, 23, 42, 0.08);
}
.scores-hero__eyebrow {
  font-size: var(--font-size-sm);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
  color: var(--color-brand-teacher);
}
.scores-hero__subtitle {
  margin: var(--space-3) 0 0;
  max-width: var(--size-820);
  color: var(--color-text-secondary);
  line-height: var(--line-height-body);
}
.scores-hero__actions {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex-shrink: 0;
}
.overview-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(var(--size-320), 0.92fr);
  gap: var(--space-6xl);
}
.overall-card {
  position: relative;
  overflow: hidden;
  min-height: var(--size-320);
  padding: var(--space-9xl);
  border-radius: var(--radius-xl);
  background: linear-gradient(135deg, var(--color-brand-teacher-border), var(--color-brand-teacher-accent) 58%, var(--color-teal-300));
  color: var(--color-text-inverse);
  box-shadow: 0 24px 54px rgba(13, 148, 136, 0.28);
}
.overall-card__content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: var(--space-8xl);
}
.overall-card__header {
  display: flex;
  justify-content: space-between;
  gap: var(--space-4);
}
.overall-card__label {
  font-size: var(--font-size-base);
  font-weight: 700;
  color: rgba(255, 255, 255, 0.82);
}
.overall-card h2 {
  margin: var(--space-2xl) 0 0;}
.overall-card__badge {
  align-self: flex-start;
  padding: var(--space-2) var(--space-4xl);
  border-radius: var(--radius-pill);
  background: rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(10px);
  font-size: var(--font-size-sm);
  font-weight: 700;
}
.overall-card__metric-row {
  display: flex;
  justify-content: space-between;
  gap: var(--space-5);
  align-items: flex-end;
}
.overall-card__value {
  font-size: var(--font-size-6xl);
  line-height: var(--line-height-tight);
  font-weight: var(--font-weight-bold);
}
.overall-card__desc {
  margin: var(--space-4xl) 0 0;
  max-width: var(--size-540);
  color: rgba(255, 255, 255, 0.84);
  line-height: var(--line-height-body);
}
.overall-card__trend {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2xl);
  padding: var(--space-3) var(--space-4xl);
  border-radius: var(--radius-xl);
  background: rgba(15, 23, 42, 0.14);
  color: rgba(255, 255, 255, 0.88);
  max-width: var(--size-240);
  line-height: var(--line-height-body);
}
.overall-card__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-4xl);
}
.overall-stat {
  padding: var(--space-4) var(--space-5xl);
  border-radius: var(--radius-xl);
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.18);
}
.overall-stat span {
  display: block;
  font-size: var(--font-size-sm);
  color: rgba(255, 255, 255, 0.76);
}
.overall-stat strong {
  display: block;
  margin-top: var(--space-2);
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-bold);
}
.overall-card__halo {
  position: absolute;
  right: -70px;
  bottom: -84px;
  width: var(--size-260);
  height: var(--size-260);
  border-radius: var(--radius-pill);
  background: rgba(255, 255, 255, 0.1);
}
.metric-stack {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.metric-card {
  display: flex;
  gap: var(--space-4);
  padding: var(--space-6xl);
  border-radius: var(--radius-xl);
  background: rgba(255, 255, 255, 0.84);
  border: 1px solid rgba(193, 198, 214, 0.42);
  box-shadow: 0 18px 40px rgba(25, 28, 34, 0.06);
}
.metric-card__icon {
  width: var(--size-46);
  height: var(--size-46);
  border-radius: var(--radius-xl);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: var(--color-blue-100);
  color: var(--color-blue-700);
}
.metric-card__icon--1 {
  background: var(--color-success-soft);
  color: var(--color-green-700);
}
.metric-card__icon--2 {
  background: var(--color-amber-100);
  color: var(--color-amber-700);
}
.metric-card__label {
  font-size: var(--font-size-base);
  color: var(--color-text-muted);
}
.metric-card__value {
  margin-top: var(--space-md);
  font-size: var(--font-size-3xl);
  line-height: var(--line-height-tight);
  font-weight: var(--font-weight-bold);
  color: var(--color-slate-950);
}
.metric-card__desc {
  margin-top: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}
.metric-card--progress {
  display: flex;
  flex-direction: column;
}
.metric-card__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--space-3);
}
.metric-card__pill {
  display: inline-flex;
  align-items: center;
  padding: var(--space-md) var(--space-2xl);
  border-radius: var(--radius-pill);
  background: var(--color-bg-subtle);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  font-weight: 700;
}
.metric-card__bullets {
  margin: var(--space-4xl) 0 0;
  padding-left: var(--space-5xl);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}
.workspace-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.46fr) minmax(var(--size-320), 0.9fr);
  gap: var(--space-4);
}
.workspace-main,
.workspace-side {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
/* D7 / U2：外层不再绘制卡片边框 / 阴影 / 圆角，内部 AppTableCard 独占表格卡外观 */
.scores-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}
.card-header-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-4xl);
}
.card-header-row--tight {
  align-items: flex-start;
}
.card-header-row p {
  margin: var(--space-md) 0 0;
  color: var(--color-slate-500);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}
.section-title {
  font-size: var(--font-size-xl);
  font-weight: var(--font-weight-bold);
  color: var(--color-slate-950);
}
.header-meta {
  font-size: var(--font-size-sm);
  color: var(--color-brand-teacher);
  font-weight: 700;
}
.group-section-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
/* D7：父级已提供间距，嵌套分组块不再自带 border / background / radius / 横向 padding */
.group-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}
.group-section__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-4);
}
.group-section__title-wrap {
  display: flex;
  align-items: center;
  gap: var(--space-4xl);
}
.group-section__icon {
  width: var(--size-44);
  height: var(--size-44);
  border-radius: var(--radius-xl);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.group-section__icon--lab {
  background: var(--color-teal-100);
  color: var(--color-brand-teacher);
}
.group-section__icon--homework {
  background: var(--el-color-primary-light-9);
  color: var(--color-brand-student);
}
.group-section__icon--exam {
  background: var(--color-orange-100);
  color: var(--color-warning-strong);
}
.group-section h3 {
  margin: 0;
  color: var(--color-slate-950);
}
.group-section__title-wrap p {
  margin: var(--space-md) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}
.group-section__meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--space-2xs);
}
.group-section__badge {
  display: inline-flex;
  align-items: center;
  padding: var(--space-md) var(--space-2xl);
  border-radius: var(--radius-pill);
  background: var(--color-bg-subtle);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  font-weight: 700;
}
.group-section__meta strong {
  font-size: var(--font-size-3xl);
  line-height: var(--line-height-tight);
  font-weight: var(--font-weight-bold);
  color: var(--color-slate-950);
}
.group-section__meta small {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}
.record-table {
  overflow: hidden;
  border-radius: var(--radius-xl);
  border: 1px solid var(--color-border);
}
.record-table__head,
.record-table__row {
  display: grid;
  grid-template-columns: minmax(var(--size-180), 1.4fr) 0.65fr 1fr 0.7fr 0.65fr;
  gap: var(--space-4xl);
  align-items: center;
}
.record-table__head {
  padding: var(--space-4xl) var(--space-5xl);
  background: var(--color-bg-app);
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-wide);
  text-transform: uppercase;
}
.record-table__row {
  padding: var(--space-4) var(--space-5xl);
  border-top: 1px solid var(--color-slate-100);
}
.record-table__cell {
  color: var(--color-text-secondary);
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
}
.record-table__cell--name strong {
  color: var(--color-slate-950);
}
.record-table__cell--score {
  color: var(--color-brand-teacher);
  font-weight: var(--font-weight-bold);
}
.exam-record-grid,
.record-list,
.recent-record-list {
  --app-list-columns: var(--list-columns-score-record);
}
.feedback-list,
.action-list {
  --app-list-columns: var(--list-columns-score-simple);
}
.exam-record-card__header,
.exam-record-card__identity,
.record-item__top,
.record-item__identity,
.recent-record-item__main {
  display: contents;
}
.exam-record-card h4 {
  margin: 0;
  color: var(--color-slate-950);
}
.exam-record-card p {
  margin: var(--space-2) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}
.score-pill {
  display: inline-flex;
  align-items: center;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-xl);
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-bold);
  color: var(--color-brand-teacher);
  background: var(--color-teal-100);
}
.score-pill--exam {
  color: var(--color-warning-strong);
  background: var(--color-orange-100);
}
.exam-record-card__type {
  align-self: flex-start;
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-pill);
  background: var(--color-bg-subtle);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
}
.exam-record-card__time {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}
.record-item__identity strong {
  color: var(--color-text-primary);
}
.record-item__type {
  flex-shrink: 0;
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-pill);
  background: var(--color-bg-subtle);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-bold);
}
.record-item__score {
  flex-shrink: 0;
  color: var(--color-brand-teacher);
  font-weight: var(--font-weight-bold);
  font-size: var(--font-size-md);
}
.record-item__time {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}
.recent-record-item__type {
  display: inline-flex;
  align-items: center;
  padding: var(--space-sm) var(--space-xl);
  border-radius: var(--radius-pill);
  background: var(--color-border);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  font-weight: 700;
}
.recent-record-item h3 {
  margin: 0;
  color: var(--color-slate-950);
}
.recent-record-item__time {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}
.recent-record-item__score {
  flex-shrink: 0;
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-bold);
  color: var(--color-brand-teacher);
}
.feedback-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-5xl);
}
/* D7：嵌套内容块只靠 gap 分隔，不再自带 border / background / radius / 横向 padding */
.feedback-hero {
  display: flex;
  gap: var(--space-3);
  align-items: flex-start;
}
.feedback-hero__avatar {
  width: var(--size-46);
  height: var(--size-46);
  border-radius: var(--radius-xl);
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-teal-100);
  color: var(--color-brand-teacher);
  flex-shrink: 0;
}
.feedback-hero__label {
  font-size: var(--font-size-sm);
  font-weight: 700;
  color: var(--color-brand-teacher);
}
.feedback-hero h3 {
  margin: var(--space-2) 0 0;
  color: var(--color-slate-950);
}
.feedback-hero p,
.feedback-item p,
.action-item p {
  margin: var(--space-2) 0 0;
  color: var(--color-text-muted);
  line-height: var(--line-height-body);
  font-size: var(--font-size-base);
}
.feedback-item__content,
.action-item__content {
  min-width: 0;
}
.feedback-item strong,
.action-item strong {
  color: var(--color-slate-950);
  font-size: var(--font-size-md);
}
.feedback-item--positive,
.action-item--positive {
  background: var(--color-status-active-soft);
}
.feedback-item--highlight,
.action-item--highlight {
  background: var(--color-brand-student-soft);
}
.feedback-item--warning,
.action-item--warning {
  background: var(--color-warning-soft);
}
@media (max-width: 1280px) {
  .overview-grid,
  .workspace-grid {
    grid-template-columns: 1fr;
  }

  .overall-card__stats {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 900px) {
  .scores-hero {
    flex-direction: column;
  }

  .scores-hero__actions {
    width: 100%;
    justify-content: flex-start;
    flex-wrap: wrap;
  }

  .overall-card__metric-row,
  .group-section__header,
  .card-header-row {
    flex-direction: column;
    align-items: flex-start;
  }

  .record-table__head {
    display: none;
  }

  .record-table__row {
    grid-template-columns: 1fr;
    gap: var(--space-2);
  }

  .exam-record-grid .app-list-head,
  .exam-record-grid .app-list-row,
  .record-list .app-list-head,
  .record-list .app-list-row,
  .recent-record-list .app-list-head,
  .recent-record-list .app-list-row {
    --app-list-columns: var(--list-columns-three-auto-narrow);
  }

  .feedback-list .app-list-head,
  .feedback-list .app-list-row,
  .action-list .app-list-head,
  .action-list .app-list-row {
    --app-list-columns: var(--list-columns-score-simple);
  }
}
@media (max-width: 640px) {
  .scores-hero,
  .overall-card,
  .metric-card {
    padding: var(--space-5);
    border-radius: var(--radius-xl);
  }

  .overall-card__value {
    font-size: var(--font-size-5xl);
  }
}
/* Student score refactor overrides */
.scores-page {
  gap: var(--space-4);
}
.scores-hero__subtitle {
  display: none;
}
.overview-grid,
.workspace-grid {
  gap: var(--space-2xl);
}
.metric-stack,
.workspace-main,
.workspace-side,
.group-section-list,
.feedback-panel {
  gap: var(--space-md);
}
.overall-card,
.metric-card {
  border-radius: var(--radius-lg);
  box-shadow: 0 8px 24px rgba(25, 28, 34, 0.05);
}
.overall-card {
  min-height: 0;
  padding: var(--space-2xl) var(--space-3);
  box-shadow: 0 8px 20px rgba(13, 148, 136, 0.12);
}
.overview-grid--compact {
  grid-template-columns: minmax(0, 1.1fr) minmax(var(--size-280), 0.9fr);
  align-items: start;
}
.overall-card--compact {
  min-height: auto;
}
.overall-card__content {
  gap: var(--space-5xl);
}
.overall-card__metric-row {
  align-items: flex-start;
}
.overall-card__value {
  font-size: var(--font-size-5xl);
}
.overall-card__desc {
  margin-top: var(--space-2);
  line-height: var(--line-height-caption);
  max-width: none;
}
.overall-card__stats {
  gap: var(--space-2xl);
}
.overall-card__stats--compact {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.overall-stat {
  padding: var(--space-2xl) var(--space-3);
  border-radius: var(--radius-xl);
}
.overall-card h2 {
  margin: var(--space-md) 0 0;}
.overall-card__badge {
  padding: var(--space-sm) var(--space-2);
  font-size: var(--font-size-sm);
}
.metric-card__value {
  font-size: var(--font-size-2xl);
}
.metric-card__desc {
  line-height: var(--line-height-body);
}
@media (max-width: 900px) {
  .overall-card__stats--compact {
    grid-template-columns: 1fr;
  }
}
.metric-stack--compact {
  gap: var(--space-2xl);
}
.metric-card {
  padding: var(--space-3);
}
.overview-grid--dense {
  grid-template-columns: minmax(0, 1fr) minmax(var(--size-260), 0.82fr);
  align-items: start;
}
.overall-card--dense {
  min-height: 0;
  padding: var(--space-4) var(--space-5xl);
}
.overall-card--plain {
  background: var(--color-surface);
  color: var(--color-slate-950);
  border: 1px solid rgba(193, 198, 214, 0.45);
  box-shadow: 0 8px 24px rgba(25, 28, 34, 0.05);
}
.overall-card--dense .overall-card__content {
  gap: var(--space-3);
}
.overall-card__metric-row--dense {
  display: block;
}
.overall-card__value-block {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}
.overall-card--dense .overall-card__value {
  font-size: var(--font-size-3xl);
  color: var(--color-slate-950);
}
.overall-card--dense h2 {color: var(--color-slate-950);
}
.overall-card--plain .overall-card__label,
.overall-card--plain .overall-card__desc {
  color: var(--color-text-muted);
}
.overall-card--plain .overall-card__badge {
  align-self: flex-start;
  justify-self: end;
  background: var(--color-teal-50);
  color: var(--color-brand-teacher);
}
.overall-card--plain .overall-stat {
  background: var(--color-bg-app);
  border: 1px solid var(--color-border);
}
.overall-card--plain .overall-stat span {
  color: var(--color-text-muted);
}
.metric-stack--grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
}
.metric-stack--grid .metric-card--progress {
  grid-column: 1 / -1;
}
.overall-card--dense .overall-card__stats--dense {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-2);
}
.overall-card--dense .overall-stat {
  padding: var(--space-2) var(--space-2xl);
}
.overall-stat--compact {
  min-height: 0;
}
.overall-card--dense .overall-stat strong {
  margin-top: var(--space-1);
  font-size: var(--font-size-lg);
}
.metric-card--compact {
  padding: var(--space-2xl);
}
.metric-card--compact .metric-card__value {
  font-size: var(--font-size-xl);
}
.metric-card--compact .metric-card__desc {
  margin-top: var(--space-1);
}
@media (max-width: 900px) {
  .overview-grid--dense,
  .overall-card--dense .overall-card__stats--dense,
  .metric-stack--grid {
    grid-template-columns: 1fr;
  }
}
.overview-grid--flat {
  grid-template-columns: minmax(0, 1fr) minmax(var(--size-260), 0.82fr);
  gap: var(--space-3);
  align-items: start;
}
.overall-card--flat {
  min-height: 0;
  padding: var(--space-2xl) var(--space-3);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  color: var(--color-slate-950);
  border: 1px solid rgba(193, 198, 214, 0.45);
  box-shadow: 0 8px 24px rgba(25, 28, 34, 0.05);
}
.overall-card__flat-topline {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--space-2);
}
.overall-card__flat-main {
  display: grid;
  grid-template-columns: var(--size-120) minmax(0, 1fr);
  gap: var(--space-2);
  align-items: start;
}
.overall-card__flat-score {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}
.overall-card__flat-score-label {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
  font-weight: 700;
}
.overall-card__flat-score strong {
  font-size: var(--font-size-2xl);
  line-height: var(--line-height-tight);
  font-weight: var(--font-weight-bold);
  color: var(--color-slate-950);
}
.overall-card__flat-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-md);
}
.overall-card__desc--flat {
  margin-top: 0;
  color: var(--color-text-muted);
  line-height: var(--line-height-heading);
  font-size: var(--font-size-xs);
}
.metric-stack--flat {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-3);
  align-items: start;
}
.metric-card {
  gap: var(--space-3);
  padding: var(--space-2xl);
  border-radius: var(--radius-lg);
}
.metric-card__icon {
  width: var(--size-34);
  height: var(--size-34);
  border-radius: var(--radius-lg);
}
.metric-card__label {
  font-size: var(--font-size-xs);
}
.metric-card__value {
  margin-top: var(--space-1);
  font-size: var(--font-size-xl);
}
.metric-card__desc {
  margin-top: var(--space-2xs);
  font-size: var(--font-size-xs);
  line-height: var(--line-height-heading);
}
.metric-card--progress {
  gap: var(--space-2);
}
.metric-card__pill {
  padding: var(--space-1) var(--space-2);
  font-size: var(--font-size-xs);
}
.workspace-main,
.workspace-side {
  gap: var(--space-4);
}
.card-header-row p {
  margin: var(--space-1) 0 0;
  font-size: var(--font-size-sm);
  line-height: var(--line-height-heading);
}
.section-title {
  font-size: var(--font-size-lg);
}
.header-meta {
  font-size: var(--font-size-sm);
}
.group-section-list {
  gap: var(--space-2xl);
}
.group-section__header {
  gap: var(--space-2xl);
  margin-bottom: var(--space-2);
}
.group-section__title-wrap {
  gap: var(--space-2xl);
}
.group-section__icon {
  width: var(--size-30);
  height: var(--size-30);
  border-radius: var(--radius-lg);
}.group-section__title-wrap p {
  margin: var(--space-1) 0 0;
  font-size: var(--font-size-sm);
}
.group-section__badge {
  padding: var(--space-1) var(--space-2);
}
.group-section__meta strong {
  font-size: var(--font-size-2xl);
}
.record-table {
  border-radius: var(--radius-lg);
}
.record-table__head {
  padding: var(--space-2) var(--space-2xl);
}
.record-table__row {
  padding: var(--space-2) var(--space-2xl);
}
.record-table__cell {
  font-size: var(--font-size-sm);
  line-height: var(--line-height-caption);
}
.score-pill {
  padding: var(--space-md) var(--space-xl);
  border-radius: var(--radius-lg);
  font-size: var(--font-size-xs);
}
.recent-record-item__score {
  font-size: var(--font-size-lg);
}
.feedback-panel {
  gap: var(--space-md);
}
.feedback-hero {
  gap: var(--space-2);
}
.feedback-hero__avatar {
  width: var(--size-32);
  height: var(--size-32);
  border-radius: var(--radius-lg);
}
.feedback-hero h3 {
  margin: var(--space-1) 0 0;}
.feedback-hero p,
.feedback-item p,
.action-item p {
  margin: var(--space-1) 0 0;
  line-height: var(--line-height-caption);
  font-size: var(--font-size-base);
}
.feedback-item strong,
.action-item strong {
  font-size: var(--font-size-md);
}
.metric-stack--flat .metric-card--progress {
  grid-column: 1 / -1;
}
@media (max-width: 900px) {
  .overview-grid--flat,
  .overall-card__flat-main,
  .overall-card__flat-stats,
  .metric-stack--flat {
    grid-template-columns: 1fr;
  }
}
</style>
