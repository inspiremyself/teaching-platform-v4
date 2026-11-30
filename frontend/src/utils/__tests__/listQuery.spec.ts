import { describe, expect, it, vi } from 'vitest';
import { fetchAllPages, paramsOf, sortPayloadToQuery, toListResult } from '@/utils/listQuery';

describe('toListResult', () => {
  it('把后端 PagedResult 映射为前端统一分页结果', () => {
    expect(toListResult({ items: [1, 2], total: 9, page: 1, pageSize: 2 })).toEqual({
      list: [1, 2],
      total: 9,
    });
  });
});

describe('paramsOf', () => {
  it('剔除 undefined 查询参数', () => {
    expect(paramsOf({ page: 1, pageSize: 10, sortBy: undefined, keyword: 'abc' })).toEqual({
      page: 1,
      pageSize: 10,
      keyword: 'abc',
    });
  });
});

describe('fetchAllPages', () => {
  it('按页拉取全量数据', async () => {
    const fetch = vi.fn(async (query: { page: number; pageSize: number }) => ({
      list: [query.page * 10, query.page * 10 + 1],
      total: 5,
    }));
    const items = await fetchAllPages(fetch, 2);
    expect(items).toEqual([10, 11, 20, 21, 30, 31]);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('空数据只请求一次', async () => {
    const fetch = vi.fn(async () => ({ list: [], total: 0 }));
    expect(await fetchAllPages(fetch)).toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('sortPayloadToQuery', () => {
  it('升序映射为 asc', () => {
    expect(sortPayloadToQuery({ prop: 'title', order: 'ascending' }, 'id', 'desc')).toEqual({
      sortBy: 'title',
      sortDir: 'asc',
    });
  });

  it('降序映射为 desc', () => {
    expect(sortPayloadToQuery({ prop: 'id', order: 'descending' }, 'id', 'asc')).toEqual({
      sortBy: 'id',
      sortDir: 'desc',
    });
  });

  it('无排序时回退到接口默认排序', () => {
    expect(sortPayloadToQuery({ prop: '', order: null }, 'code', 'asc')).toEqual({
      sortBy: 'code',
      sortDir: 'asc',
    });
  });
});
