import request from '@/utils/request';
import type {
  AdminClass,
  AdminStudent,
  AdminSubject,
  AdminTeacher,
  AuditLogListItem,
  CreateAdminClassPayload,
  CreateSchoolPayload,
  CreateStudentPayload,
  CreateSubjectPayload,
  CreateTeacherPayload,
  ImportStudentsPayload,
  ImportStudentsResult,
  ListAuditLogsParams,
  PlatformSchoolItem,
  PlatformSubject,
  ResetStudentPasswordPayload,
  SchoolInfo,
  SchoolStatus,
  StudentStatus,
  SubjectStatus,
  TeacherStatus,
  UpdateAdminClassPayload,
  UpdateSchoolPayload,
  UpdateStudentPayload,
  UpdateSubjectPayload,
  UpdateTeacherPayload,
} from '@/types/admin';
import type { PagedResult } from '@/types/common';
import type { ListQueryParams, ListResult } from '@/types/list';
import { fetchAllPages, paramsOf, toListResult } from '@/utils/listQuery';

/** 列表接口未传参数时的兜底查询（后端 pageSize 上限 100）。 */
const DEFAULT_LIST_QUERY: ListQueryParams = { page: 1, pageSize: 20 };

export const getSchool = () => request.get<SchoolInfo>('/admin/school');

export const updateSchool = (data: UpdateSchoolPayload) => request.put<SchoolInfo>('/admin/school', data);

export const listPlatformSchools = async (params: ListQueryParams = DEFAULT_LIST_QUERY) =>
  toListResult(
    await request.get<PagedResult<PlatformSchoolItem>>('/admin/schools', { params: paramsOf(params) }),
  );

export const createPlatformSchool = (data: CreateSchoolPayload) =>
  request.post<PlatformSchoolItem>('/admin/schools', data);

export const updatePlatformSchoolStatus = (id: number, status: SchoolStatus) =>
  request.post<PlatformSchoolItem>(`/admin/schools/${id}/status`, { status });

/** 教师列表：服务端分页 + 排序（username/displayName/id）+ keyword/status 筛选。 */
export const listTeachers = async (params: ListQueryParams = DEFAULT_LIST_QUERY) =>
  toListResult(
    await request.get<PagedResult<AdminTeacher>>('/admin/teachers', { params: paramsOf(params) }),
  );

export const createTeacher = (data: CreateTeacherPayload) => request.post<AdminTeacher>('/admin/teachers', data);

export const updateTeacher = (id: number, data: UpdateTeacherPayload) =>
  request.put<AdminTeacher>(`/admin/teachers/${id}`, data);

export const changeTeacherStatus = (id: number, status: TeacherStatus) =>
  request.post<AdminTeacher>(`/admin/teachers/${id}/status`, { status });

const fetchSubjectPage = async (params: ListQueryParams): Promise<ListResult<AdminSubject>> =>
  toListResult(
    await request.get<PagedResult<AdminSubject>>('/admin/subjects', { params: paramsOf(params) }),
  );

/**
 * 学科列表。
 * - 传 `ListQueryParams`：服务端分页 + 排序（id/code/name）+ keyword/status 筛选；
 * - 传状态字符串：兼容旧的下拉调用，按状态跨页取全量并返回数组。
 */
export function listSubjects(params?: ListQueryParams): Promise<ListResult<AdminSubject>>;
export function listSubjects(status: SubjectStatus): Promise<AdminSubject[]>;
export function listSubjects(
  arg?: ListQueryParams | SubjectStatus,
): Promise<ListResult<AdminSubject> | AdminSubject[]> {
  if (typeof arg === 'string') {
    return fetchAllPages(query => fetchSubjectPage({ ...query, status: arg }));
  }
  return fetchSubjectPage(arg ?? DEFAULT_LIST_QUERY);
}

export const createSubject = (data: CreateSubjectPayload) =>
  request.post<AdminSubject>('/admin/subjects', data);

export const updateSubject = (id: number, data: UpdateSubjectPayload) =>
  request.put<AdminSubject>(`/admin/subjects/${id}`, data);

export const changeSubjectStatus = (id: number, status: SubjectStatus) =>
  request.post<AdminSubject>(`/admin/subjects/${id}/status`, { status });

export const listPlatformSubjects = () =>
  request.get<PlatformSubject[]>('/admin/subjects/platform');

export const enablePlatformSubject = (platformSubjectId: number) =>
  request.post<AdminSubject>(`/admin/subjects/platform/${platformSubjectId}/enable`);

/** 班级列表：服务端分页 + 排序（id/code/name）+ teacherUserId/keyword/status 筛选。 */
export const listAdminClasses = async (params: ListQueryParams = DEFAULT_LIST_QUERY) =>
  toListResult(
    await request.get<PagedResult<AdminClass>>('/admin/classes', { params: paramsOf(params) }),
  );

export const getAdminClass = (id: number) => request.get<AdminClass>(`/admin/classes/${id}`);

export const createAdminClass = (data: CreateAdminClassPayload) =>
  request.post<AdminClass>('/admin/classes', data);

export const updateAdminClass = (id: number, data: UpdateAdminClassPayload) =>
  request.put<AdminClass>(`/admin/classes/${id}`, data);

export const deleteAdminClass = (id: number) => request.delete<{ deleted: boolean }>(`/admin/classes/${id}`);

/** 学生列表：服务端分页 + 排序（username/displayName/id）+ classId/keyword/status 筛选。 */
export const listAdminStudents = async (params: ListQueryParams = DEFAULT_LIST_QUERY) =>
  toListResult(
    await request.get<PagedResult<AdminStudent>>('/admin/students', { params: paramsOf(params) }),
  );

export const createAdminStudent = (data: CreateStudentPayload) =>
  request.post<AdminStudent>('/admin/students', data);

export const updateAdminStudent = (id: number, data: UpdateStudentPayload) =>
  request.put<AdminStudent>(`/admin/students/${id}`, data);

export const importAdminStudents = (data: ImportStudentsPayload) =>
  request.post<ImportStudentsResult>('/admin/students/import', data);

export const changeAdminStudentStatus = (id: number, status: StudentStatus) =>
  request.post<AdminStudent>(`/admin/students/${id}/status`, { status });

export const resetAdminStudentPassword = (id: number, data: ResetStudentPasswordPayload) =>
  request.post<{ reset: boolean }>(`/admin/students/${id}/password`, data);

export const listAuditLogs = async (params: ListAuditLogsParams = {}) => {
  const result = await request.get<PagedResult<AuditLogListItem>>('/admin/audit-logs', { params });
  return { list: result.items, total: result.total };
};
