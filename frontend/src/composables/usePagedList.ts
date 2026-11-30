import { computed, ref, type ComputedRef, type Ref } from 'vue';
import type { ListQueryParams, ListResult, SortChangePayload } from '@/types/list';
import { sortPayloadToQuery } from '@/utils/listQuery';

export interface UsePagedListOptions<T> {
  fetch: (query: ListQueryParams) => Promise<ListResult<T>>;
  defaultSortBy: string;
  defaultSortDir?: 'asc' | 'desc';
  pageSize?: number;
}

export interface PagedListState<T> {
  rows: Ref<T[]>;
  total: Ref<number>;
  page: Ref<number>;
  pageSize: Ref<number>;
  sortBy: Ref<string>;
  sortDir: Ref<'asc' | 'desc'>;
  filters: Ref<Record<string, string | number | boolean | undefined>>;
  loading: Ref<boolean>;
  query: ComputedRef<ListQueryParams>;
  load: () => Promise<void>;
  onSortChange: (payload: SortChangePayload) => Promise<void>;
  onFilterChange: () => Promise<void>;
  onPageSizeChange: (size: number) => Promise<void>;
  setFilter: (key: string, value: string | number | boolean | undefined) => void;
}

/** 统一分页列表状态：筛选/排序变化重置页码，generation 丢弃过期响应。 */
export function usePagedList<T>(options: UsePagedListOptions<T>): PagedListState<T> {
  const defaultDir = options.defaultSortDir ?? 'desc';
  const rows = ref([]) as Ref<T[]>;
  const total = ref(0);
  const page = ref(1);
  const pageSize = ref(options.pageSize ?? 10);
  const sortBy = ref(options.defaultSortBy);
  const sortDir = ref<'asc' | 'desc'>(defaultDir);
  const filters = ref<Record<string, string | number | boolean | undefined>>({});
  const loading = ref(false);
  let generation = 0;

  const query = computed<ListQueryParams>(() => ({
    page: page.value,
    pageSize: pageSize.value,
    sortBy: sortBy.value,
    sortDir: sortDir.value,
    ...filters.value,
  }));

  const load = async () => {
    const current = ++generation;
    loading.value = true;
    try {
      const result = await options.fetch(query.value);
      if (current !== generation) {
        return;
      }
      rows.value = result.list;
      total.value = result.total;
    } finally {
      if (current === generation) {
        loading.value = false;
      }
    }
  };

  const onSortChange = async (payload: SortChangePayload) => {
    const next = sortPayloadToQuery(payload, options.defaultSortBy, defaultDir);
    sortBy.value = next.sortBy;
    sortDir.value = next.sortDir;
    page.value = 1;
    await load();
  };

  const onFilterChange = async () => {
    page.value = 1;
    await load();
  };

  const onPageSizeChange = async (size: number) => {
    pageSize.value = size;
    page.value = 1;
    await load();
  };

  const setFilter = (key: string, value: string | number | boolean | undefined) => {
    filters.value = { ...filters.value, [key]: value };
  };

  return {
    rows,
    total,
    page,
    pageSize,
    sortBy,
    sortDir,
    filters,
    loading,
    query,
    load,
    onSortChange,
    onFilterChange,
    onPageSizeChange,
    setFilter,
  };
}
