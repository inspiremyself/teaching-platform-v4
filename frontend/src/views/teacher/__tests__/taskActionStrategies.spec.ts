import { describe, expect, it, vi } from 'vitest';
import { ACTIVITY_STATUS } from '@/types/enums';
import { taskActionStrategyOf } from '../components/workbench/taskActionStrategies';
import type { TaskActionHandlers } from '../components/workbench/taskActionStrategies';

const handlers: TaskActionHandlers = {
  steps: vi.fn(),
  viewResult: vi.fn(),
  edit: vi.fn(),
  copy: vi.fn(),
  publish: vi.fn(),
  close: vi.fn(),
};

describe('taskActionStrategies copy action', () => {
  it.each([
    ['EXAM', ACTIVITY_STATUS.DRAFT, ['edit', 'copy', 'publish', 'viewResult']],
    ['EXAM', ACTIVITY_STATUS.PUBLISHED, ['copy', 'close', 'viewResult']],
    ['EXAM', ACTIVITY_STATUS.CLOSED, ['copy', 'viewResult']],
    ['HOMEWORK', ACTIVITY_STATUS.DRAFT, ['edit', 'copy', 'publish', 'viewResult']],
    ['HOMEWORK', ACTIVITY_STATUS.PUBLISHED, ['edit', 'copy', 'close', 'viewResult']],
    ['HOMEWORK', ACTIVITY_STATUS.CLOSED, ['edit', 'copy', 'viewResult']],
    ['LAB', ACTIVITY_STATUS.DRAFT, ['steps', 'edit', 'copy', 'publish', 'viewResult']],
    ['LAB', ACTIVITY_STATUS.PUBLISHED, ['steps', 'edit', 'copy', 'close', 'viewResult']],
  ] as const)('%s %s keeps copy between edit and terminal actions', (domain, status, expected) => {
    const strategy = taskActionStrategyOf(domain, status, handlers);
    expect(strategy.actions.map(action => action.key)).toEqual([...expected]);
    const copy = strategy.actions.find(action => action.key === 'copy');
    expect(copy?.label).toBe('复制');
    expect(copy?.variant).toBe('link-primary');
  });
});
