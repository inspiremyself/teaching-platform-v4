import { ACTIVITY_STATUS } from '@/types/enums'
import type { ActionTone, ActionVariant, TaskActionKey, TaskActionVM, TaskRowVM, WorkbenchDomain } from './types'

export interface TaskActionHandlers {
  steps: (row: TaskRowVM) => void
  viewResult: (row: TaskRowVM) => void
  edit: (row: TaskRowVM) => void
  copy: (row: TaskRowVM) => void
  publish: (row: TaskRowVM) => void
  close: (row: TaskRowVM) => void
}

export interface TaskActionStrategy {
  actions: TaskActionVM[]
  primaryKey: 'viewResult'
}

const LABELS: Record<TaskActionKey, string> = {
  steps: '步骤配置',
  viewResult: '查看结果',
  edit: '编辑',
  copy: '复制',
  publish: '发布',
  close: '关闭',
}

const TONES: Record<TaskActionKey, ActionTone> = {
  steps: 'ghost',
  viewResult: 'primary',
  edit: 'ghost',
  copy: 'ghost',
  publish: 'success',
  close: 'warning',
}

const VARIANTS: Record<TaskActionKey, ActionVariant> = {
  steps: 'link-primary',
  viewResult: 'link-primary',
  edit: 'link-primary',
  copy: 'link-primary',
  publish: 'solid-primary',
  close: 'link-danger',
}

export function actionButtonProps(variant: ActionVariant) {
  if (variant === 'solid-primary') return { type: 'primary' as const }
  if (variant === 'link-danger') return { link: true as const, type: 'danger' as const }
  return { link: true as const, type: 'primary' as const }
}

function action(key: TaskActionKey, handlers: TaskActionHandlers): TaskActionVM {
  return { key, label: LABELS[key], tone: TONES[key], variant: VARIANTS[key], handler: handlers[key] }
}

export function taskActionStrategyOf(
  domain: WorkbenchDomain,
  status: string,
  handlers: TaskActionHandlers,
): TaskActionStrategy {
  const viewResult = action('viewResult', handlers)
  const edit = action('edit', handlers)
  const copy = action('copy', handlers)
  const publish = action('publish', handlers)
  const close = action('close', handlers)
  const steps = action('steps', handlers)

  let keys: TaskActionKey[]
  if (domain === 'EXAM') {
    if (status === ACTIVITY_STATUS.DRAFT) keys = ['edit', 'copy', 'publish', 'viewResult']
    else if (status === ACTIVITY_STATUS.PUBLISHED) keys = ['copy', 'close', 'viewResult']
    else keys = ['copy', 'viewResult']
  } else if (domain === 'HOMEWORK') {
    if (status === ACTIVITY_STATUS.DRAFT) keys = ['edit', 'copy', 'publish', 'viewResult']
    else if (status === ACTIVITY_STATUS.PUBLISHED) keys = ['edit', 'copy', 'close', 'viewResult']
    else keys = ['edit', 'copy', 'viewResult']
  } else {
    if (status === ACTIVITY_STATUS.PUBLISHED) keys = ['steps', 'edit', 'copy', 'close', 'viewResult']
    else keys = ['steps', 'edit', 'copy', 'publish', 'viewResult']
  }

  const pool: Record<TaskActionKey, TaskActionVM> = { steps, viewResult, edit, copy, publish, close }
  return { actions: keys.map(key => pool[key]), primaryKey: 'viewResult' }
}
