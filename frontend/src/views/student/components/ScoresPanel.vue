<template>
  <div class="scores-page workbench-page">
    <section class="workbench-header scores-header sticky-page-header">
      <div class="workbench-header__top">
        <div class="workbench-header__main">
          <div class="scores-header__title-row">
            <h1 class="scores-hero__title">我的成绩</h1>
          </div>
        </div>
        <div class="workbench-header__actions scores-hero__actions">
          <el-button type="primary" @click="loadScores" :loading="loading">刷新</el-button>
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
        <AppEmptyState tone="error" title="成绩总览加载失败" :description="loadError">
          <template #actions>
            <el-button type="primary" @click="loadScores">重新加载</el-button>
          </template>
        </AppEmptyState>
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
              <el-progress :percentage="completionRateNumeric" :stroke-width="10" :show-text="false" color="#0d9488" />
            </article>
          </div>
        </section>

        <div class="workspace-grid">
          <section class="workspace-main">
            <el-card class="scores-card" shadow="never">
              <template #header>
                <div class="card-header-row card-header-row--tight">
                  <div>
                    <span class="section-title">成绩构成与分组表现</span>
                    <p>按实验、作业、考试分组查看当前均分和最近记录。</p>
                  </div>
                  <div class="header-meta">共 {{ recentRecords.length }} 条已评分记录</div>
                </div>
              </template>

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

                  <div v-if="section.records.length" class="group-section__body">
                    <div v-if="section.businessType === 'EXAM'" class="exam-record-grid app-list-table">
                    <div class="app-list-head" role="row">
                      <span class="app-list-index" role="columnheader">序号</span>
                      <span role="columnheader">项目</span>
                      <span role="columnheader">类型</span>
                      <span role="columnheader">成绩</span>
                      <span role="columnheader">时间</span>
                    </div>
                    <article v-for="(record, index) in section.records" :key="record.id" class="exam-record-card app-list-row">
                      <span class="app-list-index">{{ plainIndex(index) }}</span>
                      <div class="exam-record-card__header">
                        <div class="exam-record-card__identity">
                          <h4 class="app-table-title-cell" :title="record.businessName">{{ record.businessName }}</h4>
                          <span class="exam-record-card__type">{{ typeLabel(record.businessType) }}</span>
                        </div>
                        <span class="score-pill score-pill--exam">{{ scoreText(record.score) }}</span>
                      </div>
                      <div class="exam-record-card__time">{{ formatDateTime(record.gradedAt) }}</div>
                    </article>
                  </div>

                  <div v-else class="record-list app-list-table">
                    <div class="app-list-head" role="row">
                      <span class="app-list-index" role="columnheader">序号</span>
                      <span role="columnheader">项目</span>
                      <span role="columnheader">类型</span>
                      <span role="columnheader">成绩</span>
                      <span role="columnheader">时间</span>
                    </div>
                    <article v-for="(record, index) in section.records" :key="record.id" class="record-item app-list-row">
                      <span class="app-list-index">{{ plainIndex(index) }}</span>
                      <div class="record-item__top">
                        <div class="record-item__identity">
                          <strong class="app-table-title-cell" :title="record.businessName">{{ record.businessName }}</strong>
                          <span class="record-item__type">{{ typeLabel(record.businessType) }}</span>
                        </div>
                        <span class="record-item__score">{{ scoreText(record.score) }}</span>
                      </div>
                      <div class="record-item__time">{{ formatDateTime(record.gradedAt) }}</div>
                    </article>
                  </div>
                  </div>

                  <AppEmptyState v-else description="该分组暂无最近评分记录" />
                </section>
              </div>

              <AppEmptyState v-else description="暂无分组表现数据" />
            </el-card>

            <el-card class="scores-card" shadow="never">
              <template #header>
                <div class="card-header-row card-header-row--tight">
                  <div>
                    <span class="section-title">最近评分动态</span>
                    <p>按最近评分时间回看最新成绩变化。</p>
                  </div>
                </div>
              </template>

              <div v-if="recentHighlights.length" class="recent-record-list app-list-table">
                <div class="app-list-head" role="row">
                  <span class="app-list-index" role="columnheader">序号</span>
                  <span role="columnheader">项目</span>
                  <span role="columnheader">类型</span>
                  <span role="columnheader">成绩</span>
                  <span role="columnheader">时间</span>
                </div>
                <article v-for="(record, index) in recentHighlights" :key="record.id" class="recent-record-item app-list-row">
                  <span class="app-list-index">{{ plainIndex(index) }}</span>
                  <div class="recent-record-item__main">
                    <h3 class="app-table-title-cell" :title="record.businessName">{{ record.businessName }}</h3>
                    <div class="recent-record-item__type">{{ typeLabel(record.businessType) }}</div>
                    <div class="recent-record-item__score">{{ scoreText(record.score) }}</div>
                    <div class="recent-record-item__time">{{ formatDateTime(record.gradedAt) }} · 已纳入成绩总览</div>
                  </div>
                </article>
              </div>

              <AppEmptyState v-else description="暂无最近评分记录" />
            </el-card>
          </section>

          <aside class="workspace-side">
            <el-card id="feedback-panel" class="scores-card" shadow="never">
              <template #header>
                <div class="card-header-row card-header-row--tight">
                  <div>
                    <span class="section-title">反馈说明</span>
                    <p>提炼教师反馈和系统提示。</p>
                  </div>
                </div>
              </template>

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

                <div class="feedback-list app-list-table">
                  <div class="app-list-head" role="row">
                    <span class="app-list-index" role="columnheader">序号</span>
                    <span role="columnheader">标题与说明</span>
                  </div>
                  <article v-for="(item, index) in feedbackNotes" :key="item.title" :class="['feedback-item', 'app-list-row', `feedback-item--${item.tone}`]">
                    <span class="app-list-index">{{ plainIndex(index) }}</span>
                    <div class="feedback-item__content">
                      <strong class="app-table-title-cell" :title="item.title">{{ item.title }}</strong>
                      <p>{{ item.description }}</p>
                    </div>
                  </article>
                </div>
              </div>

              <AppEmptyState v-else description="暂无反馈说明" />
            </el-card>

            <el-card class="scores-card" shadow="never">
              <template #header>
                <div class="card-header-row card-header-row--tight">
                  <div>
                    <span class="section-title">成绩解读与下一步</span>
                    <p>给出当前最值得优先处理的学习方向。</p>
                  </div>
                </div>
              </template>

              <div class="action-list app-list-table">
                <div class="app-list-head" role="row">
                  <span class="app-list-index" role="columnheader">序号</span>
                  <span role="columnheader">标题与说明</span>
                </div>
                <article v-for="(item, index) in actionableInsights" :key="item.title" :class="['action-item', 'app-list-row', `action-item--${item.tone}`]">
                  <span class="app-list-index">{{ plainIndex(index) }}</span>
                  <div class="action-item__content">
                    <strong class="app-table-title-cell" :title="item.title">{{ item.title }}</strong>
                    <p>{{ item.description }}</p>
                  </div>
                </article>
              </div>
            </el-card>
          </aside>
        </div>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { inject } from 'vue';
import { ScoresKey } from '@/composables/useScores';
import AppEmptyState from '@/components/ui/AppEmptyState.vue';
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
  padding: 10px 12px 6px;
}
.scores-header__title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.scores-hero {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 20px;
  padding: 30px 32px;
  border-radius: 16px;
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
.scores-hero__title {
  margin: 10px 0 0;
  font-size: var(--font-size-4xl);
  line-height: var(--line-height-tight);
  font-weight: var(--font-weight-bold);
  color: #191c22;
}
.scores-hero__subtitle {
  margin: 12px 0 0;
  max-width: 820px;
  color: var(--color-text-secondary);
  line-height: var(--line-height-body);
}
.scores-hero__actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}
.overview-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(320px, 0.92fr);
  gap: 22px;
}
.overall-card {
  position: relative;
  overflow: hidden;
  min-height: 320px;
  padding: 30px;
  border-radius: 16px;
  background: linear-gradient(135deg, var(--color-brand-teacher-border), var(--color-brand-teacher-accent) 58%, #5eead4);
  color: var(--color-text-inverse);
  box-shadow: 0 24px 54px rgba(13, 148, 136, 0.28);
}
.overall-card__content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 28px;
}
.overall-card__header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
}
.overall-card__label {
  font-size: var(--font-size-base);
  font-weight: 700;
  color: rgba(255, 255, 255, 0.82);
}
.overall-card h2 {
  margin: 10px 0 0;}
.overall-card__badge {
  align-self: flex-start;
  padding: 8px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(10px);
  font-size: var(--font-size-sm);
  font-weight: 700;
}
.overall-card__metric-row {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  align-items: flex-end;
}
.overall-card__value {
  font-size: var(--font-size-6xl);
  line-height: var(--line-height-tight);
  font-weight: var(--font-weight-bold);
}
.overall-card__desc {
  margin: 14px 0 0;
  max-width: 540px;
  color: rgba(255, 255, 255, 0.84);
  line-height: var(--line-height-body);
}
.overall-card__trend {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 16px;
  background: rgba(15, 23, 42, 0.14);
  color: rgba(255, 255, 255, 0.88);
  max-width: 240px;
  line-height: var(--line-height-body);
}
.overall-card__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}
.overall-stat {
  padding: 16px 18px;
  border-radius: 16px;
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
  margin-top: 8px;
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-bold);
}
.overall-card__halo {
  position: absolute;
  right: -70px;
  bottom: -84px;
  width: 260px;
  height: 260px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
}
.metric-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.metric-card {
  display: flex;
  gap: 16px;
  padding: 22px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.84);
  border: 1px solid rgba(193, 198, 214, 0.42);
  box-shadow: 0 18px 40px rgba(25, 28, 34, 0.06);
}
.metric-card__icon {
  width: 46px;
  height: 46px;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: #d7e2ff;
  color: #0052ae;
}
.metric-card__icon--1 {
  background: var(--color-success-soft);
  color: #15803d;
}
.metric-card__icon--2 {
  background: #fef3c7;
  color: #b45309;
}
.metric-card__label {
  font-size: var(--font-size-base);
  color: var(--color-text-muted);
}
.metric-card__value {
  margin-top: 6px;
  font-size: var(--font-size-3xl);
  line-height: var(--line-height-tight);
  font-weight: var(--font-weight-bold);
  color: #191c22;
}
.metric-card__desc {
  margin-top: 8px;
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
  gap: 12px;
}
.metric-card__pill {
  display: inline-flex;
  align-items: center;
  padding: 6px 10px;
  border-radius: 999px;
  background: var(--color-bg-subtle);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  font-weight: 700;
}
.metric-card__bullets {
  margin: 14px 0 0;
  padding-left: 18px;
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}
.workspace-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.46fr) minmax(320px, 0.9fr);
  gap: var(--space-4);
}
.workspace-main,
.workspace-side {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.scores-card {
  border: 1px solid rgba(193, 198, 214, 0.45);
  border-radius: 16px;
  box-shadow: 0 18px 40px rgba(25, 28, 34, 0.06);
}
.card-header-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
}
.card-header-row--tight {
  align-items: flex-start;
}
.card-header-row p {
  margin: 6px 0 0;
  color: #727785;
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}
.section-title {
  font-size: var(--font-size-xl);
  font-weight: var(--font-weight-bold);
  color: #191c22;
}
.header-meta {
  font-size: var(--font-size-sm);
  color: var(--color-brand-teacher);
  font-weight: 700;
}
.group-section-list {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.group-section {
  padding: 20px;
  border-radius: 16px;
  background: #fbfdff;
  border: 1px solid var(--color-border);
}
.group-section__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
}
.group-section__title-wrap {
  display: flex;
  align-items: center;
  gap: 14px;
}
.group-section__icon {
  width: 44px;
  height: 44px;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.group-section__icon--lab {
  background: #ccfbf1;
  color: var(--color-brand-teacher);
}
.group-section__icon--homework {
  background: #dbeafe;
  color: var(--color-brand-student);
}
.group-section__icon--exam {
  background: #ffedd5;
  color: var(--color-warning-strong);
}
.group-section h3 {
  margin: 0;
  color: #191c22;
}
.group-section__title-wrap p {
  margin: 6px 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}
.group-section__meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}
.group-section__badge {
  display: inline-flex;
  align-items: center;
  padding: 6px 10px;
  border-radius: 999px;
  background: var(--color-bg-subtle);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  font-weight: 700;
}
.group-section__meta strong {
  font-size: var(--font-size-3xl);
  line-height: var(--line-height-tight);
  font-weight: var(--font-weight-bold);
  color: #191c22;
}
.group-section__meta small {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}
.record-table {
  overflow: hidden;
  border-radius: 16px;
  border: 1px solid var(--color-border);
}
.record-table__head,
.record-table__row {
  display: grid;
  grid-template-columns: minmax(180px, 1.4fr) 0.65fr 1fr 0.7fr 0.65fr;
  gap: 14px;
  align-items: center;
}
.record-table__head {
  padding: 14px 18px;
  background: var(--color-bg-app);
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  font-weight: 700;
  letter-spacing: var(--letter-spacing-wide);
  text-transform: uppercase;
}
.record-table__row {
  padding: 16px 18px;
  border-top: 1px solid #eef2f7;
}
.record-table__cell {
  color: var(--color-text-secondary);
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
}
.record-table__cell--name strong {
  color: #191c22;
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
  color: #191c22;
}
.exam-record-card p {
  margin: 8px 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}
.score-pill {
  display: inline-flex;
  align-items: center;
  padding: 8px 12px;
  border-radius: 16px;
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-bold);
  color: var(--color-brand-teacher);
  background: #ccfbf1;
}
.score-pill--exam {
  color: var(--color-warning-strong);
  background: #ffedd5;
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
  padding: 5px 9px;
  border-radius: 999px;
  background: var(--color-border);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  font-weight: 700;
}
.recent-record-item h3 {
  margin: 0;
  color: #191c22;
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
  gap: 18px;
}
.feedback-hero {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  padding: 18px;
  border-radius: 16px;
  background: linear-gradient(135deg, var(--color-brand-teacher-soft), #ecfeff);
}
.feedback-hero__avatar {
  width: 46px;
  height: 46px;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #ccfbf1;
  color: var(--color-brand-teacher);
  flex-shrink: 0;
}
.feedback-hero__label {
  font-size: var(--font-size-sm);
  font-weight: 700;
  color: var(--color-brand-teacher);
}
.feedback-hero h3 {
  margin: 8px 0 0;
  color: #191c22;
}
.feedback-hero p,
.feedback-item p,
.action-item p {
  margin: 8px 0 0;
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
  color: #191c22;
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
    gap: 8px;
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
  .metric-card,
  .group-section {
    padding: 20px;
    border-radius: 16px;
  }

  .scores-hero__title {
    font-size: var(--font-size-3xl);
  }

  .overall-card__value {
    font-size: var(--font-size-5xl);
  }
}
/* Student score refactor overrides */
.scores-page {
  gap: 16px;
}
.scores-hero__title {
  margin: 0;
  font-size: var(--font-size-2xl);
}
.scores-hero__subtitle {
  display: none;
}
.overview-grid,
.workspace-grid {
  gap: 10px;
}
.metric-stack,
.workspace-main,
.workspace-side,
.group-section-list,
.feedback-panel {
  gap: 6px;
}
.overall-card,
.metric-card,
.scores-card,
.group-section,
.feedback-hero {
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(25, 28, 34, 0.05);
}
.overall-card {
  min-height: 0;
  padding: 10px 12px;
  box-shadow: 0 8px 20px rgba(13, 148, 136, 0.12);
}
.overview-grid--compact {
  grid-template-columns: minmax(0, 1.1fr) minmax(280px, 0.9fr);
  align-items: start;
}
.overall-card--compact {
  min-height: auto;
}
.overall-card__content {
  gap: 18px;
}
.overall-card__metric-row {
  align-items: flex-start;
}
.overall-card__value {
  font-size: var(--font-size-5xl);
}
.overall-card__desc {
  margin-top: 8px;
  line-height: var(--line-height-caption);
  max-width: none;
}
.overall-card__stats {
  gap: 10px;
}
.overall-card__stats--compact {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.overall-stat {
  padding: 10px 12px;
  border-radius: 16px;
}
.overall-card h2 {
  margin: 6px 0 0;}
.overall-card__badge {
  padding: 5px 8px;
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
  gap: 10px;
}
.metric-card,
.group-section,
.feedback-hero {
  padding: 14px;
}
.overview-grid--dense {
  grid-template-columns: minmax(0, 1fr) minmax(260px, 0.82fr);
  align-items: start;
}
.overall-card--dense {
  min-height: 0;
  padding: 16px 18px;
}
.overall-card--plain {
  background: var(--color-surface);
  color: #191c22;
  border: 1px solid rgba(193, 198, 214, 0.45);
  box-shadow: 0 8px 24px rgba(25, 28, 34, 0.05);
}
.overall-card--dense .overall-card__content {
  gap: 12px;
}
.overall-card__metric-row--dense {
  display: block;
}
.overall-card__value-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.overall-card--dense .overall-card__value {
  font-size: var(--font-size-3xl);
  color: #191c22;
}
.overall-card--dense h2 {color: #191c22;
}
.overall-card--plain .overall-card__label,
.overall-card--plain .overall-card__desc {
  color: var(--color-text-muted);
}
.overall-card--plain .overall-card__badge {
  align-self: flex-start;
  justify-self: end;
  background: #ecfeff;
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
  gap: 8px;
}
.overall-card--dense .overall-stat {
  padding: 8px 10px;
}
.overall-stat--compact {
  min-height: 0;
}
.overall-card--dense .overall-stat strong {
  margin-top: 4px;
  font-size: var(--font-size-lg);
}
.metric-card--compact {
  padding: 10px;
}
.metric-card--compact .metric-card__value {
  font-size: var(--font-size-xl);
}
.metric-card--compact .metric-card__desc {
  margin-top: 4px;
}
@media (max-width: 900px) {
  .overview-grid--dense,
  .overall-card--dense .overall-card__stats--dense,
  .metric-stack--grid {
    grid-template-columns: 1fr;
  }
}
.overview-grid--flat {
  grid-template-columns: minmax(0, 1fr) minmax(260px, 0.82fr);
  gap: var(--space-3);
  align-items: start;
}
.overall-card--flat {
  min-height: 0;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--color-surface);
  color: #191c22;
  border: 1px solid rgba(193, 198, 214, 0.45);
  box-shadow: 0 8px 24px rgba(25, 28, 34, 0.05);
}
.overall-card__flat-topline {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}
.overall-card__flat-main {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr);
  gap: 8px;
  align-items: start;
}
.overall-card__flat-score {
  display: flex;
  flex-direction: column;
  gap: 4px;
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
  color: #191c22;
}
.overall-card__flat-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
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
  gap: 12px;
  padding: 10px;
  border-radius: 12px;
}
.metric-card__icon {
  width: 34px;
  height: 34px;
  border-radius: 12px;
}
.metric-card__label {
  font-size: var(--font-size-xs);
}
.metric-card__value {
  margin-top: 4px;
  font-size: var(--font-size-xl);
}
.metric-card__desc {
  margin-top: 2px;
  font-size: var(--font-size-xs);
  line-height: var(--line-height-heading);
}
.metric-card--progress {
  gap: 8px;
}
.metric-card__pill {
  padding: 4px 8px;
  font-size: var(--font-size-xs);
}
.workspace-main,
.workspace-side {
  gap: var(--space-4);
}
.scores-card {
  border-radius: 12px;
}
.card-header-row p {
  margin: 4px 0 0;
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
  gap: 10px;
}
.group-section {
  padding: 10px;
  border-radius: 12px;
}
.group-section__header {
  gap: 10px;
  margin-bottom: 8px;
}
.group-section__title-wrap {
  gap: 10px;
}
.group-section__icon {
  width: 30px;
  height: 30px;
  border-radius: 12px;
}.group-section__title-wrap p {
  margin: 4px 0 0;
  font-size: var(--font-size-sm);
}
.group-section__badge {
  padding: 4px 8px;
}
.group-section__meta strong {
  font-size: var(--font-size-2xl);
}
.record-table {
  border-radius: 12px;
}
.record-table__head {
  padding: 8px 10px;
}
.record-table__row {
  padding: 8px 10px;
}
.record-table__cell {
  font-size: var(--font-size-sm);
  line-height: var(--line-height-caption);
}
.score-pill {
  padding: 6px 9px;
  border-radius: 12px;
  font-size: var(--font-size-xs);
}
.recent-record-item__score {
  font-size: var(--font-size-lg);
}
.feedback-panel {
  gap: 6px;
}
.feedback-hero {
  gap: 10px;
  padding: 10px;
  border-radius: 12px;
}
.feedback-hero__avatar {
  width: 32px;
  height: 32px;
  border-radius: 12px;
}
.feedback-hero h3 {
  margin: 4px 0 0;}
.feedback-hero p,
.feedback-item p,
.action-item p {
  margin: 4px 0 0;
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
