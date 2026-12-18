import { describe, expect, it } from 'vitest'
import { taskActionStrategyOf, type TaskActionHandlers } from './taskActionStrategies'
import type { TaskRowVM } from './types'

const handlers: TaskActionHandlers = {
  steps: () => {},
  viewResult: () => {},
  edit: () => {},
  copy: () => {},
  publish: () => {},
  close: () => {},
}

const row = (status: string): TaskRowVM => ({
  id: 1,
  title: 'task',
  status,
  statusLabel: status,
  className: '班级',
  targetSummary: '整班',
  startAt: null,
  endAt: null,
  submissionCount: null,
  itemCount: null,
  description: '',
  raw: null,
})

describe('taskActionStrategies', () => {
  const cases: Array<['EXAM' | 'HOMEWORK' | 'LAB', string, string[]]> = [
    ['EXAM', 'DRAFT', ['edit', 'copy', 'publish', 'viewResult']],
    ['EXAM', 'PUBLISHED', ['copy', 'close', 'viewResult']],
    ['EXAM', 'CLOSED', ['copy', 'viewResult']],
    ['HOMEWORK', 'DRAFT', ['edit', 'copy', 'publish', 'viewResult']],
    ['HOMEWORK', 'PUBLISHED', ['edit', 'copy', 'close', 'viewResult']],
    ['HOMEWORK', 'CLOSED', ['edit', 'copy', 'viewResult']],
    ['LAB', 'DRAFT', ['steps', 'edit', 'copy', 'publish', 'viewResult']],
    ['LAB', 'PUBLISHED', ['steps', 'edit', 'copy', 'close', 'viewResult']],
    ['LAB', 'CLOSED', ['steps', 'edit', 'copy', 'publish', 'viewResult']],
  ]

  it.each(cases)('%s / %s returns the fixed action order', (domain, status, expected) => {
    const strategy = taskActionStrategyOf(domain, status, handlers)
    expect(strategy.actions.map(action => action.key)).toEqual(expected)
    expect(expected[expected.length - 1]).toBe('viewResult')
    expect(strategy.primaryKey).toBe('viewResult')
    expect(strategy.actions.length).toBeLessThanOrEqual(5)
  })

  it('falls back to viewResult for unknown statuses', () => {
    expect(taskActionStrategyOf('EXAM', 'UNKNOWN', handlers).actions.map(item => item.key)).toEqual(['copy', 'viewResult'])
  })
})
