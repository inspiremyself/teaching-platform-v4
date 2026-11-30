import type { PagedResult } from '@/types/common';
import type { ListQueryParams, ListResult, SortChangePayload } from '@/types/list';

/** 把后端 PagedResult 映射为前端统一分页结果。 */
export function toListResult<T>(paged: PagedResult<T>): ListResult<T> {
  return { list: paged.items, total: paged.total };
}

/** 剔除 undefined 参数，避免 axios 序列化出空查询键。 */
export function paramsOf(query: ListQueryParams): Record<string, string | number | boolean> {
  const result: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      result[key] = value;
    }
  }
  return result;
}

/**
 * 顺序拉取全部分页数据，供下拉选项等需要完整集合的场景使用。
 * 每页上限取后端 `ListQuery.MAX_PAGE_SIZE`（100）。
 */
export async function fetchAllPages<T>(
  fetch: (query: ListQueryParams) => Promise<ListResult<T>>,
  pageSize = 100,
): Promise<T[]> {
  const first = await fetch({ page: 1, pageSize });
  const items = [...first.list];
  const totalPages = Math.ceil(first.total / pageSize);
  for (let page = 2; page <= totalPages; page += 1) {
    const next = await fetch({ page, pageSize });
    items.push(...next.list);
  }
  return items;
}

/** 把 Element Plus 排序事件转换为后端 sortBy/sortDir；order 为空时返回默认排序。 */
export function sortPayloadToQuery(
  payload: SortChangePayload,
  defaultSortBy: string,
  defaultSortDir: 'asc' | 'desc',
): { sortBy: string; sortDir: 'asc' | 'desc' } {
  if (!payload.order || !payload.prop) {
    return { sortBy: defaultSortBy, sortDir: defaultSortDir };
  }
  return {
    sortBy: payload.prop,
    sortDir: payload.order === 'ascending' ? 'asc' : 'desc',
  };
}
