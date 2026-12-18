export type WorkbenchDomain = 'EXAM' | 'HOMEWORK' | 'LAB'

export type DeadlineBucket = 'ALL' | 'UPCOMING' | 'OVERDUE' | 'UNDATED'

export interface TaskRowVM {
  id: number
  title: string
  status: string
  statusLabel: string
  className: string
  targetSummary: string
  startAt: string | null
  endAt: string | null
  submissionCount: number | null
  itemCount: number | null
  description: string
  raw: any
}

export interface TaskFilterSnapshot {
  classId: number | null
  status: string
  deadlineBucket: DeadlineBucket
}

export type TaskActionKey = 'steps' | 'viewResult' | 'edit' | 'copy' | 'publish' | 'close'
export type ActionTone = 'ghost' | 'success' | 'warning' | 'primary'
export type ActionVariant = 'link-primary' | 'solid-primary' | 'link-danger'

export interface TaskActionVM {
  key: TaskActionKey
  label: string
  tone: ActionTone
  variant: ActionVariant
  handler: (row: TaskRowVM) => void
}

export interface WorkbenchMeta {
  total: number
  filtered: number
  draft: number
  inProgress: number
  submissions: number
  hint: string
}

export interface QueueItemVM {
  id: number | string
  /** submission 模式：学生姓名；question 模式：题项标题 */
  studentName: string
  studentNo?: string
  status: string
  statusLabel: string
  objectiveScore: number | null
  manualScore: number | null
  totalScore: number | null
  draftFlag?: boolean
  integrityCount?: number | null
  /** summaryKind='answered'：已答题数；=null 时不渲染该段 */
  answeredCount?: number
  /** summaryKind='answered'：题目总数 */
  totalCount?: number
  /** summaryKind='answered'：提交时间（已格式化） */
  submittedAt?: string
  /** summaryKind='question'：题型 / 分值等摘要文本 */
  questionMeta?: string
}
