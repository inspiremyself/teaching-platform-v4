import { describe, expect, it } from 'vitest'
import { taskActionStrategyOf, type TaskActionHandlers } from './taskActionStrategies'
import type { TaskRowVM } from './types'

const handlers: TaskActionHandlers = {
  steps: () => {},
  viewResult: () => {},
  edit: () => {},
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
    ['EXAM', 'DRAFT', ['edit', 'publish', 'viewResult']],
    ['EXAM', 'PUBLISHED', ['close', 'viewResult']],
    ['EXAM', 'CLOSED', ['viewResult']],
    ['HOMEWORK', 'DRAFT', ['edit', 'publish', 'viewResult']],
    ['HOMEWORK', 'PUBLISHED', ['edit', 'close', 'viewResult']],
    ['HOMEWORK', 'CLOSED', ['edit', 'viewResult']],
    ['LAB', 'DRAFT', ['steps', 'edit', 'publish', 'viewResult']],
    ['LAB', 'PUBLISHED', ['steps', 'edit', 'close', 'viewResult']],
    ['LAB', 'CLOSED', ['steps', 'edit', 'publish', 'viewResult']],
  ]

  it.each(cases)('%s / %s returns the fixed action order', (domain, status, expected) => {
    const strategy = taskActionStrategyOf(domain, status, handlers)
    expect(strategy.actions.map(action => action.key)).toEqual(expected)
    expect(expected[expected.length - 1]).toBe('viewResult')
    expect(strategy.primaryKey).toBe('viewResult')
    expect(strategy.actions.length).toBeLessThanOrEqual(4)
  })

  it('falls back to viewResult for unknown statuses', () => {
    expect(taskActionStrategyOf('EXAM', 'UNKNOWN', handlers).actions.map(item => item.key)).toEqual(['viewResult'])
  })
})
