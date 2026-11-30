import { describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { usePagedList } from '@/composables/usePagedList';
import type { ListQueryParams, ListResult } from '@/types/list';

interface Row {
  id: number;
}

const makeFetch = vi.fn(async (_query: ListQueryParams): Promise<ListResult<Row>> => ({
  list: [{ id: 1 }, { id: 2 }],
  total: 20,
}));

describe('usePagedList', () => {
  it('加载后写入 rows 与 total', async () => {
    const p = usePagedList<Row>({ fetch: makeFetch, defaultSortBy: 'id' });
    await p.load();
    expect(p.rows.value).toEqual([{ id: 1 }, { id: 2 }]);
    expect(p.total.value).toBe(20);
  });

  it('筛选变化重置页码为 1', async () => {
    const p = usePagedList<Row>({ fetch: makeFetch, defaultSortBy: 'id' });
    p.page.value = 3;
    p.setFilter('keyword', 'abc');
    await p.onFilterChange();
    expect(p.page.value).toBe(1);
    expect(makeFetch.mock.calls.at(-1)?.[0].keyword).toBe('abc');
  });

  it('排序变化重置页码并映射 sortDir', async () => {
    const p = usePagedList<Row>({ fetch: makeFetch, defaultSortBy: 'id', defaultSortDir: 'asc' });
    p.page.value = 2;
    await p.onSortChange({ prop: 'title', order: 'descending' });
    expect(p.page.value).toBe(1);
    expect(p.sortBy.value).toBe('title');
    expect(p.sortDir.value).toBe('desc');
  });

  it('取消排序时回退默认排序', async () => {
    const p = usePagedList<Row>({ fetch: makeFetch, defaultSortBy: 'code', defaultSortDir: 'asc' });
    await p.onSortChange({ prop: 'title', order: 'ascending' });
    await p.onSortChange({ prop: '', order: null });
    expect(p.sortBy.value).toBe('code');
    expect(p.sortDir.value).toBe('asc');
  });

  it('页码大小变化重置页码', async () => {
    const p = usePagedList<Row>({ fetch: makeFetch, defaultSortBy: 'id' });
    p.page.value = 4;
    await p.onPageSizeChange(50);
    expect(p.page.value).toBe(1);
    expect(p.pageSize.value).toBe(50);
  });

  it('丢弃过期响应', async () => {
    let resolveFirst: ((value: ListResult<Row>) => void) | undefined;
    const fetch = vi.fn()
      .mockImplementationOnce(() => new Promise<ListResult<Row>>(resolve => { resolveFirst = resolve; }))
      .mockResolvedValueOnce({ list: [{ id: 99 }], total: 1 });
    const p = usePagedList<Row>({ fetch, defaultSortBy: 'id' });
    const first = p.load();
    const second = p.load();
    resolveFirst?.({ list: [{ id: 1 }], total: 20 });
    await Promise.all([first, second]);
    await nextTick();
    expect(p.rows.value).toEqual([{ id: 99 }]);
  });
});
