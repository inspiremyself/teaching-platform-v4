import { beforeEach, describe, expect, it, vi } from 'vitest';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock('@/utils/request', () => ({
  default: { get, post },
}));

import { getTeacherSurveySummary, listTeacherSurveys } from '../surveys';

describe('survey teacher list api', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('passes status through teacher list query', async () => {
    get.mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 10 });
    await listTeacherSurveys({ page: 1, pageSize: 10, status: 'PUBLISHED', keyword: 'Linux' });
    expect(get).toHaveBeenCalledWith('/surveys/teacher', {
      params: { page: 1, pageSize: 10, status: 'PUBLISHED', keyword: 'Linux' },
    });
  });

  it('reads summary counts from the dedicated endpoint', async () => {
    const counts = { total: 3, filtered: 2, inProgress: 1, closed: 1 };
    get.mockResolvedValue(counts);
    const result = await getTeacherSurveySummary({ status: 'PUBLISHED' });
    expect(get).toHaveBeenCalledWith('/surveys/teacher/summary', {
      params: { keyword: undefined, status: 'PUBLISHED' },
    });
    expect(result).toEqual(counts);
  });
});
