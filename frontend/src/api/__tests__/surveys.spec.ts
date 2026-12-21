import { beforeEach, describe, expect, it, vi } from 'vitest';

const { get, post, put } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));

vi.mock('@/utils/request', () => ({
  default: { get, post, put },
}));

import { getTeacherSurveySummary, listTeacherSurveys, saveScreeningConfig } from '../surveys';

describe('survey teacher list api', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    put.mockReset();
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

  it('saves screening config via the dedicated two-field endpoint', async () => {
    const detail = { id: 10, screeningQuestionId: 11, screeningValidOptionKeys: ['C'] };
    put.mockResolvedValue(detail);
    const result = await saveScreeningConfig(10, {
      screeningQuestionId: 11,
      screeningValidOptionKeys: ['C'],
    });
    expect(put).toHaveBeenCalledWith('/surveys/10/screening-config', {
      screeningQuestionId: 11,
      screeningValidOptionKeys: ['C'],
    });
    expect(result).toEqual(detail);
  });
});
