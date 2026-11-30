/** 列表查询统一参数：分页 + 排序 + 业务筛选。 */
export interface ListQueryParams {
  page: number;
  pageSize: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  keyword?: string;
  [key: string]: string | number | boolean | undefined;
}

/** 统一分页结果：api 层把后端 PagedResult 的 items 映射为 list。 */
export interface ListResult<T> {
  list: T[];
  total: number;
}

/** Element Plus 列排序事件载荷。 */
export interface SortChangePayload {
  prop: string;
  order: 'ascending' | 'descending' | null;
}
