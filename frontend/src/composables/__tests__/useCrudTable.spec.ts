import { describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { useCrudTable } from '@/composables/useCrudTable';
import type { ListQueryParams, ListResult } from '@/types/list';

type Status = 'ACTIVE' | 'DISABLED';

interface Row {
  id: number;
  status: string;
  name: string;
}

const makePage = (list: Row[], total = list.length): ListResult<Row> => ({ list, total });

const makePagedOptions = (fetchPage: (query: ListQueryParams) => Promise<ListResult<Row>>) => ({
  fetchPage,
  defaultSortBy: 'name',
  defaultSortDir: 'asc' as const,
  keyword: ref(''),
  statusFilter: ref<Status | ''>(''),
  resetForm: () => {},
});

describe('useCrudTable 分页模式', () => {
  it('提供 fetchPage 时 rows 为当前页并暴露 total/page/pageSize', async () => {
    const fetchPage = vi.fn(async (_query: ListQueryParams) =>
      makePage([{ id: 1, status: 'ACTIVE', name: '张老师' }], 42),
    );
    const table = useCrudTable<Row, Status>(makePagedOptions(fetchPage));

    await table.refresh();

    expect(table.rows.value).toHaveLength(1);
    expect(table.total.value).toBe(42);
    expect(table.page.value).toBe(1);
    expect(table.pageSize.value).toBe(10);
    expect(fetchPage.mock.calls[0][0]).toMatchObject({ page: 1, sortBy: 'name', sortDir: 'asc' });
  });

  it('onFilterChange 同步 keyword/status、保留额外筛选并重置页码', async () => {
    const fetchPage = vi.fn(async (_query: ListQueryParams) => makePage([]));
    const options = makePagedOptions(fetchPage);
    const table = useCrudTable<Row, Status>(options);

    table.page.value = 3;
    table.setFilter('classId', 9);
    options.keyword.value = ' 张三 ';
    options.statusFilter.value = 'ACTIVE';
    await table.onFilterChange();

    expect(table.page.value).toBe(1);
    expect(fetchPage.mock.calls.at(-1)?.[0]).toMatchObject({
      page: 1,
      keyword: '张三',
      status: 'ACTIVE',
      classId: 9,
    });
  });

  it('refresh 重新拉取当前查询', async () => {
    const fetchPage = vi.fn(async (_query: ListQueryParams) => makePage([]));
    const table = useCrudTable<Row, Status>(makePagedOptions(fetchPage));

    await table.refresh();
    await table.refresh();

    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it('未提供 fetchPage 时保持内存过滤（向后兼容）', async () => {
    const table = useCrudTable<Row, Status>({
      fetchRows: async () => [
        { id: 1, status: 'ACTIVE', name: 'Alice' },
        { id: 2, status: 'DISABLED', name: 'Alice' },
        { id: 3, status: 'ACTIVE', name: 'Bob' },
      ],
      keyword: ref('ali'),
      statusFilter: ref<Status | ''>('ACTIVE'),
      keywordFieldsOf: row => [row.name],
      resetForm: () => {},
    });

    await table.refresh();

    expect(table.filteredRows.value.map(row => row.id)).toEqual([1]);
  });
});
