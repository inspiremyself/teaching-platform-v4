import request from '@/utils/request';
import { toListResult } from '@/utils/listQuery';
import type { ListQueryParams } from '@/types/list';
import type { PagedResult } from '@/types/common';
import type { TeachingClass } from '@/types/class';

export const listClasses = async (params: ListQueryParams = { page: 1, pageSize: 10 }) =>
  toListResult(await request.get<PagedResult<TeachingClass>>('/classes', { params }));
