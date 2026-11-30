import { computed, ref, type ComputedRef, type Ref } from 'vue';
import { ElMessage } from 'element-plus';
import { usePagedList } from '@/composables/usePagedList';
import type { ListQueryParams, ListResult, SortChangePayload } from '@/types/list';

export interface CrudTableRow {
  id: number;
  status: string;
}

export interface CrudTableOptions<T extends CrudTableRow, S extends string> {
  /** 内存模式：一次拉全量后在本地过滤（未提供 fetchPage 时生效） */
  fetchRows?: () => Promise<T[]>;
  /** 分页模式：服务端分页/排序/筛选；提供后 rows 为当前页 */
  fetchPage?: (query: ListQueryParams) => Promise<ListResult<T>>;
  /** 分页模式默认排序字段 */
  defaultSortBy?: string;
  /** 分页模式默认排序方向 */
  defaultSortDir?: 'asc' | 'desc';
  /** 分页模式每页条数 */
  pageSize?: number;
  /** 关键词输入框绑定的 ref，页面保留原字段名 */
  keyword: Ref<string>;
  /** 状态筛选 ref，'' 表示全部 */
  statusFilter: Ref<S | ''>;
  /** 内存模式关键词命中字段（分页模式由后端负责） */
  keywordFieldsOf?: (row: T) => ReadonlyArray<string | null | undefined>;
  /** 过滤后的附加处理（学生页按账号排序） */
  refine?: (rows: T[]) => T[];
  /** 页面表单重置 */
  resetForm: () => void;
  /** 打开编辑弹窗前的表单回填 */
  fillEditForm?: (row: T) => void;
  /** 打开新建弹窗前的页面准备（班级页同步学科下拉） */
  prepareCreate?: () => void;
}

export interface CrudSubmitHandlers {
  /** 返回 false 表示页面已提示并中止 */
  validate: () => boolean;
  /** 返回值被忽略，允许直接返回 API 的实体结果 */
  create: () => Promise<unknown>;
  update: (id: number) => Promise<unknown>;
  createdMessage: string;
  updatedMessage: string;
  /** 提交异常是否由页面吞掉；默认 false */
  swallowError?: boolean;
}

export interface CrudTableState<T extends CrudTableRow> {
  loading: Ref<boolean>;
  submitting: Ref<boolean>;
  dialogVisible: Ref<boolean>;
  editingId: Ref<number | null>;
  rows: Ref<T[]>;
  filteredRows: ComputedRef<T[]>;
  /** 即 options.resetForm，页面在 onMounted 中直接调用 */
  resetForm: () => void;
  refresh: () => Promise<void>;
  openCreateDialog: () => void;
  openEditDialog: (row: T) => void;
  submit: (handlers: CrudSubmitHandlers) => Promise<void>;
  toggleStatus: (row: T, run: (row: T) => Promise<unknown>, message: string) => Promise<void>;
}

/** 分页模式额外暴露的服务端分页/排序/筛选能力。 */
export interface CrudPagedTableState<T extends CrudTableRow> extends CrudTableState<T> {
  page: Ref<number>;
  pageSize: Ref<number>;
  total: Ref<number>;
  onSortChange: (payload: SortChangePayload) => Promise<void>;
  onFilterChange: () => Promise<void>;
  onPageSizeChange: (size: number) => Promise<void>;
  setFilter: (key: string, value: string | number | boolean | undefined) => void;
}

export function useCrudTable<T extends CrudTableRow, S extends string>(
  options: CrudTableOptions<T, S> & { fetchPage: (query: ListQueryParams) => Promise<ListResult<T>> },
): CrudPagedTableState<T>;
export function useCrudTable<T extends CrudTableRow, S extends string>(
  options: CrudTableOptions<T, S> & { fetchRows: () => Promise<T[]> },
): CrudTableState<T>;
export function useCrudTable<T extends CrudTableRow, S extends string>(
  options: CrudTableOptions<T, S>,
): CrudPagedTableState<T> | CrudTableState<T> {
  if (!options.fetchPage && !options.fetchRows) {
    throw new Error('useCrudTable 需要 fetchRows 或 fetchPage 之一');
  }

  const submitting = ref(false);
  const dialogVisible = ref(false);
  const editingId = ref<number | null>(null);

  // 内存模式：一次拉全量 + 本地过滤；分页模式：状态全部交由 usePagedList 管理
  const staticRows = ref([]) as Ref<T[]>;
  const staticLoading = ref(false);
  const paged = options.fetchPage
    ? usePagedList<T>({
        fetch: options.fetchPage,
        defaultSortBy: options.defaultSortBy ?? 'id',
        defaultSortDir: options.defaultSortDir ?? 'desc',
        pageSize: options.pageSize,
      })
    : null;

  const rows = paged ? paged.rows : staticRows;
  const loading = paged ? paged.loading : staticLoading;

  const filteredRows = computed<T[]>(() => {
    if (paged) {
      // 服务端已完成筛选与分页，页面直接渲染当前页
      return paged.rows.value;
    }
    const keyword = options.keyword.value.trim().toLowerCase();
    const status = options.statusFilter.value;
    const filtered = staticRows.value.filter(row => {
      const matchesKeyword =
        !keyword ||
        (options.keywordFieldsOf?.(row) ?? []).some(field =>
          (field ?? '').toLowerCase().includes(keyword),
        );
      const matchesStatus = !status || row.status === status;
      return matchesKeyword && matchesStatus;
    });
    return options.refine ? options.refine(filtered) : filtered;
  });

  /** 分页模式：把关键词/状态同步进查询条件后回到第一页重查（其他筛选键保持不变）。 */
  const onFilterChange = async () => {
    if (!paged) {
      return;
    }
    paged.setFilter('keyword', options.keyword.value.trim() || undefined);
    paged.setFilter('status', options.statusFilter.value || undefined);
    await paged.onFilterChange();
  };

  const refresh = async () => {
    if (paged) {
      await paged.load();
      return;
    }
    staticLoading.value = true;
    try {
      staticRows.value = await options.fetchRows!();
    } finally {
      staticLoading.value = false;
    }
  };

  const openCreateDialog = () => {
    options.resetForm();
    options.prepareCreate?.();
    dialogVisible.value = true;
  };

  const openEditDialog = (row: T) => {
    editingId.value = row.id;
    options.fillEditForm?.(row);
    dialogVisible.value = true;
  };

  const submit = async (handlers: CrudSubmitHandlers) => {
    if (!handlers.validate()) {
      return;
    }

    submitting.value = true;
    try {
      if (editingId.value) {
        await handlers.update(editingId.value);
        ElMessage.success(handlers.updatedMessage);
      } else {
        await handlers.create();
        ElMessage.success(handlers.createdMessage);
      }
      dialogVisible.value = false;
      options.resetForm();
      await refresh();
    } catch (error) {
      if (!handlers.swallowError) {
        throw error;
      }
    } finally {
      submitting.value = false;
    }
  };

  const toggleStatus = async (row: T, run: (row: T) => Promise<unknown>, message: string) => {
    await run(row);
    ElMessage.success(message);
    await refresh();
  };

  const state: CrudTableState<T> = {
    loading,
    submitting,
    dialogVisible,
    editingId,
    rows,
    filteredRows,
    resetForm: options.resetForm,
    refresh,
    openCreateDialog,
    openEditDialog,
    submit,
    toggleStatus,
  };

  if (!paged) {
    return state;
  }

  return {
    ...state,
    page: paged.page,
    pageSize: paged.pageSize,
    total: paged.total,
    onSortChange: paged.onSortChange,
    onFilterChange,
    onPageSizeChange: paged.onPageSizeChange,
    setFilter: paged.setFilter,
  };
}
