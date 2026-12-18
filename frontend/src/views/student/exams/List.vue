<template>
  <div class="student-exams-page workbench-page">
    <div class="sticky-page-head sticky-page-header">
      <section class="workbench-header student-exams-header">
        <div class="workbench-header__top">
          <div class="workbench-header__main">
            <h1>考试任务流</h1>
          </div>
          <div class="student-exams-header__stats">
            <AppMetaChip :value="String(p.total.value)" label="任务总数" />
            <AppMetaChip :value="String(resumableCount)" label="进行中" tone="accent" />
          </div>
        </div>
      </section>

      <AppToolbarCard class="exams-toolbar-card">
        <div class="toolbar-search app-search-field">
          <span class="material-symbols-outlined">search</span>
          <el-input :model-value="filterText('keyword')" placeholder="搜索考试标题或班级" clearable @input="onKeywordInput" />
        </div>
        <div class="toolbar-filters">
          <el-select class="app-filter-field" :model-value="filterText('stage')" clearable placeholder="全部阶段" @change="onStageChange">
            <el-option label="可参加" value="start" />
            <el-option label="进行中" value="resume" />
            <el-option label="已出结果" value="result" />
            <el-option label="暂不可用" value="locked" />
          </el-select>
          <el-select class="app-filter-field" :model-value="p.sortBy.value" placeholder="排序字段" @change="onSortByChange">
            <el-option label="编号" value="id" />
            <el-option label="标题" value="title" />
            <el-option label="创建时间" value="createdAt" />
          </el-select>
        </div>
        <el-button link type="primary" @click="resetFilters">清空筛选</el-button>
      </AppToolbarCard>
    </div>

    <section class="exam-grid" v-loading="loading">
      <div v-if="loadError" class="state-card">
        <AppEmptyState tone="error" title="考试任务加载失败" :description="loadError">
          <template #actions>
            <el-button type="primary" @click="loadExams">重新加载</el-button>
          </template>
        </AppEmptyState>
      </div>
      <AppTableCard v-else>
        <template #header><h2>考试清单</h2></template>
        <el-table :data="p.rows.value" empty-text="暂无匹配考试">
          <el-table-column type="index" label="序号" width="48" align="left" fixed :index="indexWithPage(p.page.value, p.pageSize.value)" />
          <el-table-column label="考试任务" min-width="280" fixed>
            <template #default="{ row }">
              <span class="app-table-title-cell" :title="row.title">{{ row.title }}</span>
            </template>
          </el-table-column>
          <el-table-column label="" min-width="200" />
          <el-table-column label="状态" min-width="140">
            <template #default="{ row }">
              <AppStatusTag v-bind="statusOf(row.status)" />
            </template>
          </el-table-column>
          <el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.studentExamList" align="left" fixed="right">
            <template #default="{ row }">
              <AppActionCell>
                <el-button link type="primary" @click="handleCardAction(row)">{{ actionText(row) }}</el-button>
              </AppActionCell>
            </template>
          </el-table-column>
        </el-table>
        <AppListPagination
          :page="p.page.value"
          :page-size="p.pageSize.value"
          :total="p.total.value"
          @update:page="value => { p.page.value = value; void p.load() }"
          @size-change="value => p.onPageSizeChange(value)"
        />
      </AppTableCard>
    </section>

    <AppDialog v-model="startDialogVisible" size="sm" title="确认开始考试" destroy-on-close>
      <div v-if="startDialogRow" class="start-dialog">
        <h3>{{ startDialogRow.title }}</h3>
        <p class="start-dialog__class">{{ startDialogRow.className || '未绑定班级' }}</p>
        <div class="start-dialog__grid">
          <div class="start-dialog__item">
            <span>考试窗口</span>
            <strong>{{ formatWindow(startDialogRow.startAt, startDialogRow.endAt) }}</strong>
          </div>
          <div class="start-dialog__item">
            <span>时长</span>
            <strong>{{ startDialogRow.durationMinutes }} 分钟</strong>
          </div>
        </div>
        <p v-if="startDialogRow.status === ACTIVITY_STATUS.PUBLISHED && !startDialogRow.endAt" class="start-dialog__notice">
          本场未设置统一截止时间，按个人限时收卷；如教师需要统一截止时间，需新建考试。
        </p>
        <ul class="start-dialog__rules">
          <li>开始后连续计时 {{ startDialogRow.durationMinutes }} 分钟；若考试窗口先结束，则按窗口结束时间收卷。</li>
          <li>交卷后不可修改答案。</li>
          <li>成绩和评语将按考试设置公开。</li>
        </ul>
        <p v-if="startDisabledReason" class="start-dialog__warn">{{ startDisabledReason }}</p>
      </div>
      <template #footer>
        <el-button @click="startDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="starting" :disabled="!!startDisabledReason" @click="confirmStart">
          开始考试
        </el-button>
      </template>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { ACTIVITY_STATUS, EXAM_SUBMISSION_STATUS, SUBMISSION_STATUS } from '@/types/enums';
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { listExams, startExam } from '@/api/exams'
import type { ExamListItem } from '@/types/exam'
import AppEmptyState from '@/components/ui/AppEmptyState.vue'
import AppMetaChip from '@/components/ui/AppMetaChip.vue'
import AppStatusTag from '@/components/ui/AppStatusTag.vue'
import AppDialog from '@/components/ui/AppDialog.vue'
import AppToolbarCard from '@/components/ui/AppToolbarCard.vue'
import AppTableCard from '@/components/ui/AppTableCard.vue'
import AppActionCell from '@/components/ui/AppActionCell.vue'
import AppListPagination from '@/components/ui/AppListPagination.vue'
import { resolveStatusPresentation } from '@/components/ui/statusPresentation'
import { formatShortDateTime } from '@/utils/format'
import { exitExamFullscreen, requestExamFullscreen } from '@/utils/examFullscreen'
import { usePagedList } from '@/composables/usePagedList'
import { indexWithPage } from '@/utils/tableIndex'
import { ACTION_COLUMN_WIDTHS } from '@/utils/actionColumnWidth'

const router = useRouter()
const loading = ref(false)
const loadError = ref('')
const p = usePagedList<ExamListItem>({
  fetch: listExams,
  defaultSortBy: 'id',
  defaultSortDir: 'desc',
})
const filterText = (key: string): string => {
  const value = p.filters.value[key]
  return typeof value === 'string' ? value : ''
}
const startDialogVisible = ref(false)
const startDialogRow = ref<ExamListItem | null>(null)
const starting = ref(false)

const resumableCount = computed(() => p.rows.value.filter(row => row.canResume === true).length)

const onFilterInput = (key: string, value: unknown) => {
  p.setFilter(key, typeof value === 'string' && value ? value : undefined)
  void p.onFilterChange()
}
const onKeywordInput = (value: string) => onFilterInput('keyword', value)
const onStageChange = (value: unknown) => onFilterInput('stage', value)
const onSortByChange = (value: unknown) => {
  if (typeof value !== 'string') return
  void p.onSortChange({ prop: value, order: p.sortDir.value === 'asc' ? 'ascending' : 'descending' })
}

const resetFilters = () => {
  p.setFilter('keyword', '')
  p.setFilter('stage', undefined)
  void p.onFilterChange()
}

const loadExams = async () => {
  loading.value = true
  loadError.value = ''
  try {
    await p.load()
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '考试任务加载失败'
  } finally {
    loading.value = false
  }
}

const statusOf = (status: string) => resolveStatusPresentation({ module: 'exam', kind: 'activity', scene: 'student', status })

const formatWindow = (startAt?: string | null, endAt?: string | null) => {
  if (!startAt && !endAt) {
    return '时间待定'
  }
  return `${formatShortDateTime(startAt, { fallback: '未设置' })} - ${formatShortDateTime(endAt, { fallback: '未设置' })}`
}

const actionText = (row: ExamListItem) => {
  if (row.canResume) return '继续考试'
  if (row.canStart) return '开始考试'
  if (row.submissionStatus === SUBMISSION_STATUS.SUBMITTED || row.submissionStatus === EXAM_SUBMISSION_STATUS.AUTO_SUBMITTED) return '查看进度'
  if (row.canViewResult) return '查看结果'
  return '暂不可用'
}

// 弹窗内仅在开始时间晚于当前时刻时给出禁用提示，其余情况允许确认
const startDisabledReason = computed(() => {
  const row = startDialogRow.value
  if (!row?.startAt) return ''
  return new Date(row.startAt).getTime() > Date.now()
    ? `考试将于 ${formatShortDateTime(row.startAt, { fallback: '未设置' })} 开始`
    : ''
})

const requiresStrictFullscreen = (row: ExamListItem) => row.lockdownEnabled === true
  && row.lockdownRequireFullscreen !== false

const ensureStrictFullscreen = async (row: ExamListItem) => {
  if (!requiresStrictFullscreen(row)) return true
  const succeeded = await requestExamFullscreen()
  if (!succeeded) {
    ElMessage.error('当前浏览器无法满足全屏要求，请使用支持全屏的桌面浏览器；可安全离开本页并联系教师')
  }
  return succeeded
}

// 列表行主操作：按行能力分流，直接进入考生只需要的状态，避免经过中间页
const handleCardAction = async (row: ExamListItem) => {
  if (row.canStart) {
    startDialogRow.value = row
    startDialogVisible.value = true
    return
  }
  if (row.canResume) {
    if (await ensureStrictFullscreen(row)) router.push(`/student/exams/${row.id}`)
    return
  }
  const submitted = row.submissionStatus === SUBMISSION_STATUS.SUBMITTED
    || row.submissionStatus === EXAM_SUBMISSION_STATUS.AUTO_SUBMITTED
  if (row.canViewResult || submitted) {
    router.push(`/student/exams/${row.id}`)
    return
  }
  if (row.startAt && new Date(row.startAt).getTime() > Date.now()) {
    ElMessage.warning(`考试尚未开始，开始时间 ${formatShortDateTime(row.startAt, { fallback: '未设置' })}`)
  } else {
    ElMessage.warning('当前不在可参加或可查看结果的窗口')
  }
}

const confirmStart = async () => {
  const row = startDialogRow.value
  if (!row || starting.value || startDisabledReason.value) return
  starting.value = true
  try {
    if (!(await ensureStrictFullscreen(row))) return
    await startExam(row.id)
    startDialogVisible.value = false
    router.push(`/student/exams/${row.id}`)
  } catch {
    if (requiresStrictFullscreen(row)) await exitExamFullscreen()
    // request.ts 已统一 toast；保留弹窗供重试或取消
  } finally {
    starting.value = false
  }
}

onMounted(loadExams)
</script>

<style scoped>
.student-exams-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.student-exams-page h1 {
  margin: 0;
  color: #191c22;
}

.student-exams-page p {
  margin: 6px 0 0;
  color: #414753;
  max-width: 760px;
}

.exams-toolbar-card {
  border-radius: var(--radius-xl);
  background: rgba(255, 255, 255, 0.86);
  border: 1px solid rgba(193, 198, 214, 0.45);
}

.student-exams-header__stats {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

.exams-toolbar-card {
  padding: 12px 14px;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}

.toolbar-search {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  border-radius: var(--radius-lg);
  background: var(--color-surface-muted);
  padding: 0 var(--space-3);
}

.toolbar-search :deep(.el-input__wrapper) {
  background: transparent;
}

.toolbar-filters {
  display: flex;
  flex: 0 1 auto;
  flex-wrap: nowrap;
  gap: var(--space-3);
}


.exam-card__head {
  display: contents;
}

.exam-card__head > .exam-card__title-wrap {
  grid-column: 2;
}

.exam-card__head > .app-status-tag {
  grid-column: 4;
  justify-self: start;
}

.exam-card__head > .el-button {
  grid-column: 5;
  width: 100%;
}

.exam-card__title-wrap {
  min-width: 0;
}

.exam-card h2 {
  margin: 0;
  color: #191c22;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.empty-state {
  grid-column: 1 / -1;
}

.start-dialog {
  display: flex;
  flex-direction: column;
  gap: 12px;
  color: #191c22;
}

.start-dialog h3 {
  margin: 0;
  font-size: var(--font-size-xl);
}

.start-dialog__class {
  margin: 0;
  color: #414753;
  font-size: var(--font-size-base);
}

.start-dialog__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.start-dialog__item {
  background: #f7f8fa;
  border-radius: var(--radius-lg);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.start-dialog__item span {
  font-size: var(--font-size-sm);
  color: #6b7280;
}

.start-dialog__notice {
  margin: 0;
  padding: 10px 12px;
  border-radius: var(--radius-lg);
  background: #fff7e6;
  color: #9a5b00;
  font-size: var(--font-size-base);
}

.start-dialog__rules {
  margin: 0;
  padding-left: 18px;
  color: #414753;
  font-size: var(--font-size-base);
  line-height: var(--line-height-body);
}

.start-dialog__warn {
  margin: 0;
  color: var(--color-warning-strong);
  font-size: var(--font-size-base);
}

@media (max-width: 900px) {
  .start-dialog__grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .exams-toolbar-card,
  .toolbar-filters {
    flex-wrap: wrap;
    align-items: center;
  }

}
</style>
