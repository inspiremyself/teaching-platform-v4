<template>
  <GradingWorkspace>
    <template #headerMeta>
      <div class="workbench-meta">
        <span class="workbench-meta__item"><strong>{{ p.total.value }}</strong> 总提交数</span>
        <span class="workbench-meta__item"><strong>{{ pendingCount }}</strong> 待人工评分</span>
        <span class="workbench-meta__item"><strong>{{ gradedCount }}</strong> 已评分</span>
        <span class="workbench-meta__item workbench-meta__item--accent">{{ activeStudentLabel }}</span>
      </div>
    </template>

    <template #headerActions>
      <el-select :model-value="p.sortBy.value" placeholder="排序字段" @change="onSortByChange">
        <el-option label="提交时间" value="submittedAt" />
        <el-option label="编号" value="id" />
        <el-option label="学生姓名" value="studentName" />
      </el-select>
      <ActionButton :label="scoreReleased ? '重新发布成绩' : '发布成绩'" tone="primary" :disabled="releasing" @click="releaseScores" />
      <ActionButton label="清空" tone="ghost" @click="resetFilters" />
      <ActionButton label="刷新" tone="ghost" :disabled="loading" @click="refreshResults" />
    </template>

    <template #queue>
      <SubmissionQueue
        :items="workspace.queue.value"
        :selected-id="workspace.selectedId.value"
        :keyword="filterText('keyword')"
        :status-filter="filterText('status')"
        @update:keyword="onKeywordInput"
        @update:status-filter="onStatusChange"
        @select="id => workspace.selectSubmission(id)"
      />
      <AppListPagination
        compact
        :page="p.page.value"
        :page-size="p.pageSize.value"
        :total="p.total.value"
        @update:page="changePage"
        @size-change="changePageSize"
      />
    </template>

    <template #detail>
      <main class="submission-panel" v-loading="loading">
        <div v-if="detail" class="submission-panel__inner">
          <div class="sticky-page-head sticky-page-header">
            <section class="workbench-header">
              <div class="workbench-header__top">
                <div class="workbench-header__main">
                  <h1>{{ detail.studentName }}</h1>
                  <p>{{ activeStudentSubline }}</p>
                </div>
                <span class="workbench-meta__item">{{ activeStudentOrderLabel }}</span>
              </div>
            </section>
          </div>

          <ExamIntegrityPanel
            :summary="integrity?.summary ?? null"
            :events="integrity?.events ?? []"
            :total="integrity?.timelineTotal ?? 0"
            :loading="integrityLoading"
          />

          <section class="question-stack">
            <article
              v-for="(answer, index) in detail.answers"
              :key="answer.questionId"
              :class="['question-card', isManualQuestion(answer) ? 'question-card--manual' : 'question-card--auto']"
            >
              <div class="question-card__header">
                <div class="question-card__title-wrap">
                  <span class="question-badge">第{{ index + 1 }}题</span>
                  <div>
                    <h3>{{ answer.stem }}</h3>
                    <p>{{ questionTypeLabel(answer.questionType) }} · 满分 {{ answer.questionScore }}</p>
                  </div>
                </div>
                <span :class="['question-status', isManualQuestion(answer) ? 'question-status--manual' : answer.isCorrect ? 'question-status--correct' : 'question-status--wrong']">
                  {{ questionStatusLabel(answer) }}
                </span>
              </div>

              <div class="question-card__body">
                <ExamOptionReview
                  :options-json="answer.optionsJson"
                  :question-type="answer.questionType"
                  :student-answer="answer.studentAnswer"
                  :standard-answer="answer.standardAnswer"
                  selected-label="学生选择"
                  correct-label="标准答案"
                />

                <div class="answer-block">
                  <div class="answer-block__label">学生答案</div>
                  <div class="answer-block__value">{{ formatDisplayAnswer(answer.studentAnswer) }}</div>
                </div>

                <div class="answer-grid">
                  <div class="answer-block answer-block--light">
                    <div class="answer-block__label">标准答案</div>
                    <div class="answer-block__value">{{ formatDisplayAnswer(answer.standardAnswer) }}</div>
                  </div>
                  <div class="answer-block answer-block--light">
                    <div class="answer-block__label">当前得分</div>
                    <div class="answer-block__value">
                      {{ isManualQuestion(answer) && !isMarked(gradingSnapshot, answer.questionId) ? '待评分' : `${formatScore(isManualQuestion(answer) ? gradeMap[answer.questionId]?.score : answer.score)} / ${answer.questionScore}` }}
                    </div>
                  </div>
                </div>

                <div v-if="isManualQuestion(answer)" class="manual-grade-box">
                  <p
                    v-if="answer.suggestedScore !== null && answer.suggestedScore !== undefined"
                    class="manual-grade-suggestion"
                  >
                    系统参考分 {{ formatScore(answer.suggestedScore) }}（仅供参考，不直接计入）
                  </p>
                  <div class="manual-grade-box__row">
                    <div class="manual-grade-field">
                      <label>分数</label>
                      <el-input-number
                        :model-value="gradeMap[answer.questionId]?.score ?? undefined"
                        :min="0"
                        :max="answer.questionScore"
                        :precision="0"
                        :step="1"
                        :disabled="isReadOnly"
                        placeholder="待评分"
                        controls-position="right"
                        @update:model-value="workspace.setScore(String(answer.questionId), $event)"
                      />
                    </div>
                    <div class="manual-grade-field manual-grade-field--full">
                      <label>评语</label>
                      <el-input
                        :model-value="gradeMap[answer.questionId].teacherComment"
                        type="textarea"
                        :rows="3"
                        :disabled="isReadOnly"
                        placeholder="输入针对该题的批改意见"
                        @update:model-value="workspace.setComment(String(answer.questionId), String($event))"
                      />
                    </div>
                  </div>
                </div>
                <div v-else class="auto-grade-tip auto-grade-tip--stack">
                  <span class="material-symbols-outlined">smart_toy</span>
                  <AppStatusTag v-bind="resolveStatusOf('scoreSource', answer.scoreSource, '未标注')" />
                  <span>{{ formatJudgeDetail(answer.judgeDetail) }}</span>
                  <span>客观题由系统判分，不支持修改</span>
                </div>
              </div>
            </article>
          </section>
        </div>
        <AppEmptyState v-else :description="emptyDescription('noSelection')" />
      </main>
    </template>

    <template #summary>
      <aside class="summary-side">
        <section class="score-panel">
          <h2>评分汇总</h2>
          <p class="score-panel__subtitle">客观题 + 主观题</p>
          <div class="score-summary-list">
            <div class="score-summary-item">
              <span>客观题自动得分</span>
              <strong>{{ formatScore(workspace.summary.value.autoScore) }}</strong>
            </div>
            <div class="score-summary-item">
              <span>主观题人工得分</span>
              <strong>{{ workspace.summary.value.manualScore }}</strong>
            </div>
            <div class="score-summary-item score-summary-item--total">
              <span>总分</span>
              <strong>{{ workspace.summary.value.totalScore }}</strong>
            </div>
          </div>

          <div v-if="workspace.summary.value.hasManual" class="completion-block">
            <div class="completion-block__row">
              <span>主观题评分进度</span>
              <strong>{{ workspace.summary.value.completed }}/{{ workspace.summary.value.total }} 题</strong>
            </div>
            <div class="completion-bar">
              <div class="completion-bar__fill" :style="{ width: `${workspace.summary.value.percent}%` }"></div><!-- 动态值：按批改进度计算宽度 -->
            </div>
            <p class="completion-block__hint">
              待评 {{ workspace.summary.value.total - workspace.summary.value.completed }} 题；保存后未评题不会按 0 分提交
            </p>
          </div>
          <p v-else class="completion-block--empty">本卷无主观题，系统已完成判分</p>
          <p v-if="hasUnsaved" class="grade-draft-hint">有未保存的评分</p>
        </section>

        <section class="action-panel">
          <el-alert
            v-if="detail?.status === SUBMISSION_STATUS.GRADED"
            type="info"
            :closable="false"
            title="该答卷已完成评分，结果已锁定为只读"
            class="grading-readonly-alert"
          />
          <el-alert
            v-else-if="detail?.status === EXAM_SUBMISSION_STATUS.IN_PROGRESS"
            type="info"
            :closable="false"
            title="学生仍在作答，暂不可评分"
            class="grading-readonly-alert"
          />
          <el-alert
            v-if="canFinalizeObjective"
            type="warning"
            :closable="false"
            title="仅用于历史异常记录，确认后不可修改"
            class="grading-readonly-alert"
          />
          <el-button
            v-if="canFinalizeObjective"
            class="app-custom-button action-panel__primary"
            :disabled="submitting"
            @click="submitGrade"
            type="primary">
            <span class="material-symbols-outlined">check_circle</span>
            确认客观题评分并结案
          </el-button>
          <el-button
            v-else-if="detail?.status !== EXAM_SUBMISSION_STATUS.IN_PROGRESS && !isPureObjective"
            class="app-custom-button action-panel__primary"
            :disabled="!canSaveGrade"
            @click="submitGrade"
            type="primary">
            <span class="material-symbols-outlined">save</span>
            保存评分
          </el-button>
          <el-button
            :class="['app-custom-button', detail?.status === SUBMISSION_STATUS.GRADED ? 'action-panel__primary' : 'action-panel__secondary']"
            :disabled="!nextSubmission"
            @click="workspace.selectSubmission(nextSubmission!.submissionId)"
            link type="primary">
            切换到下一份
          </el-button>
          <div class="action-panel__meta">
            <div class="action-panel__tip">
              <span class="material-symbols-outlined">tips_and_updates</span>
              <p>评分保存后答卷即结案，客观题由系统判分、不可修改。</p>
            </div>
          </div>
        </section>
      </aside>
    </template>
  </GradingWorkspace>
</template>

<script setup lang="ts">
import { emptyDescription } from '@/components/ui/emptyStateCopy';
import { EXAM_SUBMISSION_STATUS, SUBMISSION_STATUS } from '@/types/enums';
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { clearBreadcrumbLabel, setBreadcrumbLabel } from '@/router/breadcrumb'
import { ElMessage, ElMessageBox } from 'element-plus'
import { formatJudgeDetail } from '../components/scoreDisplay'
import { scoringStrategyOf } from '../components/scoringStrategies'
import { useGradingWorkspace, type DraftPort } from '../components/workbench/useWorkbench'
import GradingWorkspace from '../components/workbench/GradingWorkspace.vue'
import SubmissionQueue from '../components/workbench/SubmissionQueue.vue'
import ExamIntegrityPanel from '../components/ExamIntegrityPanel.vue'
import { getExamDetail, getExamResults, getExamSubmissionDetail, getExamSubmissionIntegrity, gradeExamSubmission, releaseExamScores } from '@/api/exams'
import { formatShortDateTime } from '@/utils/format'
import { resolveStatusOf, resolveStatusPresentation } from '@/components/ui/statusPresentation'
import AppStatusTag from '@/components/ui/AppStatusTag.vue'
import ActionButton from '../components/workbench/ActionButton.vue'
import ExamOptionReview from '@/components/exam/ExamOptionReview.vue'
import type { ExamAnswerDetail, ExamIntegrityTimeline, ExamSubmissionDetail, ExamSubmissionListItem, GradeExamPayload } from '@/types/exam'
import AppEmptyState from '@/components/ui/AppEmptyState.vue'
import AppListPagination from '@/components/ui/AppListPagination.vue'
import { usePagedList } from '@/composables/usePagedList'
import {
  buildGradePayload,
  canFinalizeObjectiveExam,
  canSubmitGrade,
  createGradingState,
  gradingProgress,
  hasManualGrading,
  hasUnsavedChanges,
  isMarked,
  isManualQuestion,
  isPureObjectiveExam,
  isReadOnlySubmission,
  manualScoreOf,
  setQuestionScore,
  totalScoreOf,
  type GradingSnapshot,
} from './examGradingState'

const route = useRoute()
const loading = ref(false)
const submitting = ref(false)
const releasing = ref(false)
const scoreReleased = ref(false)
const rows = ref<ExamSubmissionListItem[]>([])
const detail = ref<ExamSubmissionDetail | null>(null)
watch(detail, value => { if (value?.studentName) setBreadcrumbLabel(route, value.studentName); }, { immediate: true })
onUnmounted(() => clearBreadcrumbLabel(route))
const integrity = ref<ExamIntegrityTimeline | null>(null)
const integrityLoading = ref(false)
const examTitle = ref('考试批改工作流')
const activeSubmissionId = ref<number | null>(null)
const p = usePagedList<ExamSubmissionListItem>({
  fetch: query => getExamResults(examId.value, query),
  defaultSortBy: 'submittedAt',
})
const filterText = (key: string): string => {
  const value = p.filters.value[key]
  return typeof value === 'string' ? value : ''
}
const gradeMap = reactive<Record<number, { score: number | null; teacherComment: string }>>({})
const markedQuestionIds = ref<number[]>([])
const initialComments = ref<Record<number, string>>({})
let selectionToken = 0
let integrityToken = 0

const loadIntegrity = async (id: number | string, token: number) => {
  integrityLoading.value = true
  try {
    const result = await getExamSubmissionIntegrity(id)
    if (token === integrityToken) integrity.value = result
  } catch {
    if (token === integrityToken) integrity.value = null
  } finally {
    if (token === integrityToken) integrityLoading.value = false
  }
}

const examId = computed(() => route.params.id as string)

const pendingCount = computed(() => p.rows.value.filter(row => row.status === SUBMISSION_STATUS.SUBMITTED || row.status === EXAM_SUBMISSION_STATUS.AUTO_SUBMITTED).length)
const gradedCount = computed(() => p.rows.value.filter(row => row.status === SUBMISSION_STATUS.GRADED).length)
const activeRow = computed(() => p.rows.value.find(row => row.submissionId === activeSubmissionId.value) ?? null)
const activeStudentLabel = computed(() => activeRow.value?.studentName ?? '尚未选择')
const examSummary = computed(() => `共 ${p.total.value} 份提交记录，其中 ${pendingCount.value} 份待人工评分、${gradedCount.value} 份已评分。`)
const activeStudentSubline = computed(() => {
  if (!activeRow.value) {
    return '请选择左侧学生答卷进入批改工作流。'
  }
  return `${activeRow.value.studentUsername} · ${submissionStatusLabel(activeRow.value.status)} · ${submissionTimeLabel(activeRow.value)}`
})
const activeStudentOrderLabel = computed(() => {
  const index = p.rows.value.findIndex(row => row.submissionId === activeSubmissionId.value)
  if (index < 0) {
    return '未选中答卷'
  }
  return `学生 ${index + 1} / ${p.rows.value.length}`
})
const nextSubmission = computed(() => {
  const index = p.rows.value.findIndex(row => row.submissionId === activeSubmissionId.value)
  if (index < 0) {
    return p.rows.value[0] ?? null
  }
  return p.rows.value[index + 1] ?? null
})
const gradingSnapshot = computed<GradingSnapshot>(() => ({
  status: detail.value?.status ?? '',
  answers: detail.value?.answers ?? [],
  gradeMap,
  markedQuestionIds: markedQuestionIds.value,
  baselineMarkedQuestionIds: [],
  initialComments: initialComments.value,
}))
const currentManualScore = computed(() => manualScoreOf(gradingSnapshot.value))
const currentTotalScore = computed(() => totalScoreOf(gradingSnapshot.value, detail.value?.autoScore ?? null))
const progress = computed(() => gradingProgress(gradingSnapshot.value))
const hasManual = computed(() => hasManualGrading(gradingSnapshot.value))
const isReadOnly = computed(() => isReadOnlySubmission(gradingSnapshot.value.status))
const hasUnsaved = computed(() => hasUnsavedChanges(gradingSnapshot.value))
const canSaveGrade = computed(() => canSubmitGrade(gradingSnapshot.value) && !submitting.value)
const isPureObjective = computed(() => isPureObjectiveExam(gradingSnapshot.value.answers))
const canFinalizeObjective = computed(() => canFinalizeObjectiveExam(gradingSnapshot.value))

const resetGradeMap = () => {
  Object.keys(gradeMap).forEach(key => delete gradeMap[Number(key)])
}

const initGradeMap = (source: ExamSubmissionDetail | null = detail.value) => {
  resetGradeMap()
  const next = createGradingState(source)
  Object.assign(gradeMap, next.gradeMap)
  markedQuestionIds.value = next.markedQuestionIds
  initialComments.value = next.initialComments
}

const clearGradingState = () => {
  resetGradeMap()
  markedQuestionIds.value = []
  initialComments.value = {}
}

const confirmDiscardDraft = async (): Promise<boolean> => {
  if (!hasUnsaved.value) return true
  try {
    await ElMessageBox.confirm('当前评分尚未保存，确定切换吗？', '离开当前答卷', {
      confirmButtonText: '确定切换',
      cancelButtonText: '继续评分',
      type: 'warning',
    })
    return true
  } catch {
    return false
  }
}

const fetchData = async () => {
  loading.value = true
  try {
    const examDetail = await getExamDetail(examId.value)
    examTitle.value = examDetail.title || '考试批改工作流'
    scoreReleased.value = examDetail.scoreReleased === true
    await p.load()
    await workspace.refresh()
  } finally {
    loading.value = false
  }
}

const selectSubmission = async (row: ExamSubmissionListItem) => {
  const token = ++selectionToken
  const integrityRequest = ++integrityToken
  integrity.value = null
  integrityLoading.value = false
  const nextDetail = await getExamSubmissionDetail(row.submissionId)
  if (token !== selectionToken) return
  activeSubmissionId.value = row.submissionId
  detail.value = nextDetail
  initGradeMap()
  void loadIntegrity(row.submissionId, integrityRequest)
}

const requestSelectSubmission = async (row: ExamSubmissionListItem) => {
  if (!(await confirmDiscardDraft())) return
  await selectSubmission(row)
}

const refreshResults = () => {
  void fetchData()
}

const resetFilters = () => {
  p.setFilter('keyword', '')
  p.setFilter('status', undefined)
  void p.onFilterChange().then(() => workspace.refresh())
}
const onKeywordInput = (value: string) => {
  p.setFilter('keyword', value)
  void p.onFilterChange().then(() => workspace.refresh())
}
const onStatusChange = (value: unknown) => {
  p.setFilter('status', typeof value === 'string' && value ? value : undefined)
  void p.onFilterChange().then(() => workspace.refresh())
}
const onSortByChange = (value: unknown) => {
  if (typeof value !== 'string') return
  void p.onSortChange({ prop: value, order: p.sortDir.value === 'asc' ? 'ascending' : 'descending' }).then(() => workspace.refresh())
}
const changePage = (value: number) => {
  p.page.value = value
  void p.load().then(() => workspace.refresh())
}
const changePageSize = (value: number) => {
  void p.onPageSizeChange(value).then(() => workspace.refresh())
}

const submitGrade = async () => {
  if (!detail.value || submitting.value) return
  const finalizeObjective = canFinalizeObjective.value
  if (isPureObjective.value ? !finalizeObjective : !canSaveGrade.value) return
  try {
    await ElMessageBox.confirm(
      finalizeObjective
        ? '仅用于历史异常记录，确认客观题评分并结案后不可修改，是否继续？'
        : '保存后答卷即结案且不可修改，确认保存？',
      finalizeObjective ? '确认客观题评分并结案' : '保存评分',
      {
        confirmButtonText: '确认结案',
        cancelButtonText: '取消',
        type: 'warning',
      },
    )
  } catch {
    return
  }
  submitting.value = true
  try {
    const payload: GradeExamPayload = buildGradePayload(gradingSnapshot.value)
    await gradeExamSubmission(detail.value.submissionId, payload)
    ElMessage.success(finalizeObjective ? '客观题评分已确认，答卷已结案' : '评分已保存，答卷已结案')
    await workspace.refresh()
  } catch {
    return
  } finally {
    submitting.value = false
  }
}

const releaseScores = async () => {
  if (releasing.value) return
  try {
    await ElMessageBox.confirm('确认发布本次考试成绩？发布后学生即可查看。', '发布成绩', {
      confirmButtonText: '确认发布',
      cancelButtonText: '取消',
      type: 'warning',
    })
  } catch {
    return
  }
  releasing.value = true
  try {
    await releaseExamScores(examId.value)
    // 文案读取发布前的状态：原值 true 表示本次为「重新发布」
    ElMessage.success(scoreReleased.value ? '考试成绩已重新发布' : '考试成绩已发布')
    await workspace.refresh()
  } catch {
    // 错误提示已由 request.ts 响应拦截器统一弹出，这里只阻止未捕获的 Promise 拒绝
    return
  } finally {
    releasing.value = false
  }
}

const statusOf = (status: string) => resolveStatusPresentation({ module: 'exam', kind: 'examSubmission', scene: 'teacher', status })

const submissionStatusLabel = (status: string) => (status ? statusOf(status).label : '未知')

const questionTypeLabel = (type: string) => {
  const map: Record<string, string> = {
    SINGLE_CHOICE: '单选题',
    MULTIPLE_CHOICE: '多选题',
    TRUE_FALSE: '判断题',
    TEXT: '主观题',
    SHORT: '主观题',
    SINGLE: '单选题',
    MULTIPLE: '多选题',
    JUDGE: '判断题',
  }
  return map[type] ?? type
}

const questionStatusLabel = (answer: ExamAnswerDetail) => {
  if (isManualQuestion(answer)) {
    return detail.value?.status === SUBMISSION_STATUS.GRADED
      ? '已评分 · 只读'
      : isMarked(gradingSnapshot.value, answer.questionId)
        ? '已评分'
        : '待评分'
  }
  return answer.isCorrect ? '自动判对' : '自动判错'
}

const formatScore = (score: number | null | undefined) => (typeof score === 'number' ? String(score) : '-')

/** 判断题真值集合，与 PRD FR-3 约定保持一致（大小写经 toUpperCase 归一） */
const JUDGE_TRUE_VALUES = new Set(['TRUE'])
const JUDGE_FALSE_VALUES = new Set(['FALSE'])

/** 判断是否为普通对象（排除数组与 null） */
const isPlainRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * 将任意答案节点压平成可读文本。
 * 数组按“，”连接；对象优先取 answer/text/value/answerText/selectedKey/code。
 */
const toScalarText = (value: unknown): string => {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) {
    return value.map(toScalarText).filter(Boolean).join('，')
  }
  if (isPlainRecord(value)) {
    for (const key of ['answer', 'text', 'value', 'answerText', 'selectedKey', 'code']) {
      const text = toScalarText(value[key])
      if (text) return text
    }
  }
  return ''
}

/**
 * 按 kind 解析学生答案；无 kind 时按标准答案字段兜底。
 * 返回空字符串表示无可读内容，由调用方统一转“未作答”。
 */
const formatAnswerNode = (node: unknown): string => {
  if (node === null || node === undefined) return ''
  if (!isPlainRecord(node)) return toScalarText(node)

  const kind = typeof node.kind === 'string' ? node.kind : ''
  if (kind === 'single') return toScalarText(node.selectedKey)
  if (kind === 'multiple') return toScalarText(node.selectedKeys)
  if (kind === 'judge') {
    const raw = String(node.value ?? '').trim().toUpperCase()
    if (JUDGE_TRUE_VALUES.has(raw)) return '正确'
    if (JUDGE_FALSE_VALUES.has(raw)) return '错误'
    return toScalarText(node.value)
  }
  if (kind === 'fill') return toScalarText(node.blanks)
  if (kind === 'code') return toScalarText(node.code)
  if (kind === 'text') return toScalarText(node.text ?? node.answer ?? node.answerText)

  // 标准答案形态（PRD FR-3 规则 5）：按顺序取第一个非空字段；
  // 该字段无法压平为标量时，原样输出该字段的 JSON 字符串，继续向后兜底
  for (const key of ['correctAnswer', 'correct', 'answer', 'answers', 'blanks', 'selectedKey', 'selectedKeys']) {
    const field = node[key]
    if (field === undefined || field === null) continue
    if (Array.isArray(field) && field.length === 0) continue
    if (typeof field === 'string' && !field.trim()) continue
    const text = toScalarText(field)
    if (text) return text
    const rawField = JSON.stringify(field)
    if (rawField && rawField !== '{}') return rawField
  }
  // 无任何可读字段时原样输出对象 JSON，禁止 [object Object]
  const rawNode = JSON.stringify(node)
  return rawNode && rawNode !== '{}' ? rawNode : ''
}

/** 批改页答案展示：空值与不可读内容统一显示“未作答” */
const formatDisplayAnswer = (value: string | null): string => {
  if (!value || !value.trim()) return '未作答'
  try {
    return formatAnswerNode(JSON.parse(value)) || '未作答'
  } catch {
    return value
  }
}

const submissionTimeLabel = (row: ExamSubmissionListItem) => {
  const target = row.submittedAt || row.startedAt
  if (!target) {
    return '时间未记录'
  }
  return formatShortDateTime(target, { fallback: '时间未记录' })
}

const getAvatarText = (name: string, fallback: string) => {
  const raw = (name || fallback || '').trim()
  return raw ? raw.slice(0, 2).toUpperCase() : 'ST'
}

const examDraftPort: DraftPort<ExamSubmissionDetail, GradingSnapshot> = {
  create: detail => {
    initGradeMap(detail)
    return gradingSnapshot.value
  },
  setScore: (draft, key, score) => setQuestionScore(draft, Number(key), score),
  setComment: (draft, key, comment) => {
    const questionId = Number(key)
    if (gradeMap[questionId]) gradeMap[questionId].teacherComment = comment
    draft.initialComments[questionId] = draft.initialComments[questionId] ?? ''
  },
  hasChanges: snapshot => hasUnsavedChanges(snapshot),
  commit: () => {},
  forSummary: snapshot => ({
    scores: Object.fromEntries(Object.entries(snapshot.gradeMap).map(([key, item]) => [key, item.score])),
    marked: snapshot.markedQuestionIds.map(String),
  }),
}

const workspace = useGradingWorkspace<ExamSubmissionDetail, GradingSnapshot>({
  domain: 'EXAM',
  loadQueue: async () => {
    rows.value = p.rows.value
    return p.rows.value
  },
  loadDetail: async id => {
    const integrityRequest = ++integrityToken
    integrity.value = null
    integrityLoading.value = false
    const nextDetail = await getExamSubmissionDetail(id)
    activeSubmissionId.value = Number(id)
    detail.value = nextDetail
    initGradeMap(nextDetail)
    void loadIntegrity(id, integrityRequest)
    return nextDetail
  },
  scoreLinesOf: detail => detail.answers.map(answer => scoringStrategyOf('EXAM').adapt(answer)),
  draftPort: examDraftPort,
  statusOf: detail => detail.status,
  isReadOnly: status => isReadOnlySubmission(status ?? ''),
  handlers: {
    saveGrade: async () => submitGrade(),
  },
})

onMounted(fetchData)
</script>

<style scoped>
.grading-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.grading-header-card,
.queue-panel,
.question-card,
.score-panel,
.action-panel {
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  border-radius: var(--radius-xl);
  box-shadow: 0 18px 38px rgba(15, 23, 42, 0.06);
}

.grading-header-card {
  padding: var(--space-6) var(--space-8xl);
  display: flex;
  justify-content: space-between;
  gap: var(--space-5);
  align-items: flex-end;
}

.grading-breadcrumb {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}

.grading-breadcrumb .is-current {
  color: var(--color-brand-teacher);
  font-weight: 700;
}

.grading-header-card p {
  margin: var(--space-2xl) 0 0;
  color: var(--color-text-muted);
}

.grading-header-actions {
  display: flex;
  gap: var(--space-3);
  flex-wrap: wrap;
}

.header-button {
  border: none;
  border-radius: var(--radius-xl);
  padding: var(--space-3) var(--space-4);
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--font-size-md);
  font-weight: 700;
  cursor: pointer;
}

.header-button--secondary {
  background: var(--color-bg-app);
  color: var(--color-slate-600);
}

.header-button--primary {
  background: linear-gradient(135deg, var(--color-brand-teacher), var(--color-brand-teacher-accent));
  color: var(--color-text-inverse);
}

.grading-summary-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-5xl);
}

.summary-card {
  border-radius: var(--radius-xl);
  padding: var(--space-6xl);
}

.summary-card--teal {
  background: linear-gradient(135deg, var(--color-brand-teacher), var(--color-brand-teacher-accent));
  color: var(--color-text-inverse);
}

.summary-card--amber {
  background: linear-gradient(135deg, var(--color-warning-strong), var(--color-warning));
  color: var(--color-text-inverse);
}

.summary-card--slate {
  background: linear-gradient(135deg, var(--color-text-primary), var(--color-slate-600));
  color: var(--color-text-inverse);
}

.summary-card--light {
  background: var(--color-surface);
  color: var(--color-text-primary);
}

.summary-card__label {
  font-size: var(--font-size-sm);
  text-transform: uppercase;
  letter-spacing: var(--letter-spacing-caps);
  opacity: 0.82;
}

.summary-card__value {
  margin-top: var(--space-2xl);
  font-size: var(--font-size-4xl);
  font-weight: var(--font-weight-bold);
}

.summary-card__value--small {
  font-size: var(--font-size-2xl);
  line-height: var(--line-height-heading);
}

.summary-card__desc {
  margin-top: var(--space-2xl);
  font-size: var(--font-size-base);
  opacity: 0.76;
}

.score-panel h2 {
  margin: 0;
  color: var(--color-text-primary);
}

.queue-search {
  display: flex;
  align-items: center;
  gap: var(--space-2xl);
  border-radius: var(--radius-xl);
  border: 1px solid var(--color-border);
  background: var(--color-bg-app);
  padding: 0 var(--space-4xl);
}

.queue-search :deep(.el-input__wrapper) {
  box-shadow: none;
  background: transparent;
}

.queue-filter-row {
  margin-top: var(--space-3);
}

.queue-meta-row {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  margin-top: var(--space-2xl);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.queue-avatar {
  width: var(--size-44);
  height: var(--size-44);
  border-radius: var(--radius-xl);
  background: linear-gradient(135deg, var(--color-brand-teacher), var(--color-brand-teacher-accent));
  color: var(--color-text-inverse);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--letter-spacing-wide);
}

.queue-status {
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-pill);
  font-size: var(--font-size-xs);
  font-weight: 700;
}

.queue-status--success {
  background: var(--color-status-active-soft);
  color: var(--color-brand-teacher);
}

.queue-status--warning {
  background: var(--color-warning-soft);
  color: var(--color-warning-strong);
}

.queue-status--danger {
  background: var(--color-danger-soft);
  color: var(--color-danger-strong);
}

.queue-status--info {
  background: var(--color-info-soft);
  color: var(--color-info);
}

.submission-panel__inner {
  display: flex;
  flex-direction: column;
  gap: var(--space-5xl);
}

.question-stack {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.question-card {
  padding: var(--space-6xl);
}

.question-card--manual {
  border-color: var(--color-teal-200);
  box-shadow: 0 18px 38px rgba(20, 184, 166, 0.08);
}

.question-card--auto {
  background: var(--color-bg-app);
}

.question-card__header {
  display: flex;
  justify-content: space-between;
  gap: var(--space-4);
  align-items: flex-start;
}

.question-card__title-wrap {
  display: flex;
  gap: var(--space-3);
}

.question-badge {
  min-width: var(--size-34);
  height: var(--size-34);
  border-radius: var(--radius-lg);
  background: var(--color-brand-teacher);
  color: var(--color-text-inverse);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-bold);
}

.question-card--auto .question-badge {
  background: var(--color-text-placeholder);
}

.question-card h3 {
  margin: 0;}

.question-card p {
  margin: var(--space-md) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
}

.question-status {
  padding: var(--space-md) var(--space-2xl);
  border-radius: var(--radius-pill);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.question-status--manual {
  background: var(--color-warning-soft);
  color: var(--color-warning-strong);
}

.question-status--correct {
  background: var(--color-status-active-soft);
  color: var(--color-brand-teacher);
}

.question-status--wrong {
  background: var(--color-danger-soft);
  color: var(--color-danger-strong);
}

.question-card__body {
  margin-top: var(--space-5xl);
  display: flex;
  flex-direction: column;
  gap: var(--space-4xl);
}

.answer-block {
  border-radius: var(--radius-xl);
  background: var(--color-bg-app);
  padding: var(--space-4);
}

.answer-block--light {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}

.answer-block__label {
  font-size: var(--font-size-sm);
  text-transform: uppercase;
  letter-spacing: var(--letter-spacing-caps);
  color: var(--color-text-muted);
  font-weight: 700;
}

.answer-block__value {
  margin-top: var(--space-2xl);
  color: var(--color-text-primary);
  line-height: var(--line-height-body);
  white-space: pre-wrap;
}

.answer-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-3);
}

.manual-grade-box {
  border-radius: var(--radius-xl);
  border: 1px solid var(--color-teal-100);
  background: var(--color-brand-teacher-soft);
  padding: var(--space-4);
}

.manual-grade-suggestion {
  margin: 0 0 var(--space-3);
  color: var(--color-brand-teacher);
  font-size: var(--font-size-base);
  font-weight: 700;
}

.manual-grade-box__row {
  display: grid;
  grid-template-columns: var(--size-180) minmax(0, 1fr);
  gap: var(--space-4xl);
}

.manual-grade-field {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.manual-grade-field--full {
  min-width: 0;
}

.manual-grade-field label {
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
  font-weight: 700;
}

.auto-grade-tip {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4xl);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  font-size: var(--font-size-base);
}

.summary-side {
  display: flex;
  flex-direction: column;
  gap: var(--space-5xl);
}

.score-panel,
.action-panel {
  padding: var(--space-6xl);
}

.score-panel__subtitle {
  margin: var(--space-md) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
}

.score-summary-list {
  margin-top: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.score-summary-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--space-4xl) var(--space-4);
  border-radius: var(--radius-xl);
  background: var(--color-bg-app);
}

.score-summary-item--total {
  background: linear-gradient(135deg, var(--color-text-primary), var(--color-slate-600));
  color: var(--color-text-inverse);
}

.score-summary-item strong {
  font-size: var(--font-size-xl);
}

.completion-block {
  margin-top: var(--space-5xl);
}

.completion-block__row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: var(--color-text-secondary);
  font-size: var(--font-size-base);
  font-weight: 700;
}

.completion-bar {
  margin-top: var(--space-2xl);
  width: 100%;
  height: var(--size-10);
  border-radius: var(--radius-pill);
  background: var(--color-border);
  overflow: hidden;
}

.completion-bar__fill {
  height: 100%;
  border-radius: var(--radius-pill);
  background: linear-gradient(90deg, var(--color-brand-teacher), var(--color-brand-teacher-accent));
}

.completion-block__hint,
.completion-block--empty,
.grade-draft-hint {
  margin: var(--space-2xl) 0 0;
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.completion-block__hint,
.completion-block--empty {
  color: var(--color-text-muted);
}

.grade-draft-hint {
  color: var(--color-amber-700);
  font-weight: 700;
}

.action-panel {
  background: linear-gradient(180deg, var(--color-text-primary), var(--color-slate-800));
  color: var(--color-text-inverse);
}

.action-panel__primary,
.action-panel__secondary {
  width: 100%;
  border: none;
  border-radius: var(--radius-xl);
  padding: var(--space-4xl) var(--space-4);
  font-size: var(--font-size-md);
  font-weight: 700;
  cursor: pointer;
}

.action-panel__primary {
  background: var(--color-brand-teacher-accent);
  color: var(--color-text-inverse);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
}

.action-panel__secondary {
  margin-top: var(--space-2xl);
  background: rgba(255, 255, 255, 0.08);
  color: var(--color-border);
}

.action-panel__primary:disabled,
.action-panel__secondary:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.grading-readonly-alert {
  margin-bottom: var(--space-3);
  --el-alert-bg-color: rgba(148, 163, 184, 0.16);
  --el-alert-title-text-color: var(--color-border);
  --el-alert-description-text-color: var(--color-border-strong);
}

.action-panel__meta {
  margin-top: var(--space-5xl);
  border-top: 1px solid rgba(226, 232, 240, 0.12);
  padding-top: var(--space-5xl);
}

.action-panel__tip {
  display: flex;
  gap: var(--space-2xl);
  color: var(--color-border-strong);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-body);
}

.action-panel__tip p {
  margin: 0;
}

@media (max-width: 1280px) {
  .summary-side {
    grid-column: 1 / -1;
    position: static;
  }
}

@media (max-width: 1024px) {
  .grading-summary-grid,
  .answer-grid,
  .manual-grade-box__row {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .grading-header-card,
  .question-card__header {
    flex-direction: column;
    align-items: stretch;
  }

  .grading-summary-grid {
    grid-template-columns: 1fr;
  }
}
</style>
