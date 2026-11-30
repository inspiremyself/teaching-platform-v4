import request from '@/utils/request';
import type {
  CoursewareAssetItem,
  CoursewareDetail,
  CoursewareItem,
  CreatePlatformSubjectPayload,
  CreateTextbookPayload,
  CreateTextbookSectionPayload,
  GenerateCoursewarePayload,
  GrantSchoolsPayload,
  PlatformSubjectItem,
  ShareGrantItem,
  TextbookItem,
  TextbookSectionItem,
  UpdateCoursewarePayload,
  UpdatePlatformSubjectPayload,
  UpdateTextbookPayload,
  UpdateTextbookSectionPayload,
} from '@/types/platformContent';
import type { PagedResult } from '@/types/common';
import type { ListQueryParams, ListResult } from '@/types/list';
import { toListResult } from '@/utils/listQuery';

const BASE = '/admin/platform-content';

export const listPlatformContentSubjects = async (
  params: ListQueryParams = { page: 1, pageSize: 10 },
): Promise<ListResult<PlatformSubjectItem>> =>
  toListResult(
    await request.get<PagedResult<PlatformSubjectItem>>(`${BASE}/subjects`, { params }),
  );

export const createPlatformSubject = (data: CreatePlatformSubjectPayload) =>
  request.post<PlatformSubjectItem>(`${BASE}/subjects`, data);

export const updatePlatformSubject = (id: number, data: UpdatePlatformSubjectPayload) =>
  request.put<PlatformSubjectItem>(`${BASE}/subjects/${id}`, data);

export const changePlatformSubjectStatus = (id: number, status: string) =>
  request.post<PlatformSubjectItem>(`${BASE}/subjects/${id}/status`, { status });

export const listPlatformTextbooks = async (
  globalSubjectId?: number | null,
  params: ListQueryParams = { page: 1, pageSize: 10 },
): Promise<ListResult<TextbookItem>> =>
  toListResult(
    await request.get<PagedResult<TextbookItem>>(`${BASE}/textbooks`, {
      params: {
        ...params,
        ...(globalSubjectId === null || globalSubjectId === undefined ? {} : { globalSubjectId }),
      },
    }),
  );

export const createPlatformTextbook = (data: CreateTextbookPayload) =>
  request.post<TextbookItem>(`${BASE}/textbooks`, data);

export const updatePlatformTextbook = (id: number, data: UpdateTextbookPayload) =>
  request.put<TextbookItem>(`${BASE}/textbooks/${id}`, data);

export const listPlatformTextbookSections = async (
  textbookId: number,
  params: ListQueryParams = { page: 1, pageSize: 10 },
): Promise<ListResult<TextbookSectionItem>> =>
  toListResult(
    await request.get<PagedResult<TextbookSectionItem>>(`${BASE}/textbooks/${textbookId}/sections`, { params }),
  );

export const createPlatformTextbookSection = (textbookId: number, data: CreateTextbookSectionPayload) =>
  request.post<TextbookSectionItem>(`${BASE}/textbooks/${textbookId}/sections`, data);

export const updatePlatformTextbookSection = (
  textbookId: number,
  sectionId: number,
  data: UpdateTextbookSectionPayload,
) => request.put<TextbookSectionItem>(`${BASE}/textbooks/${textbookId}/sections/${sectionId}`, data);

export const generateCourseware = (data: GenerateCoursewarePayload) =>
  request.post<CoursewareDetail>(`${BASE}/coursewares/generate`, data);

export const listPlatformCoursewares = async (
  params: ListQueryParams = { page: 1, pageSize: 10 },
): Promise<ListResult<CoursewareItem>> =>
  toListResult(
    await request.get<PagedResult<CoursewareItem>>(`${BASE}/coursewares`, { params }),
  );

export const getPlatformCourseware = (id: number) => request.get<CoursewareDetail>(`${BASE}/coursewares/${id}`);

export const getPlatformCoursewarePreview = (id: number) =>
  request.get<CoursewareDetail>(`${BASE}/coursewares/${id}/preview`);

export const updatePlatformCourseware = (id: number, data: UpdateCoursewarePayload) =>
  request.put<CoursewareDetail>(`${BASE}/coursewares/${id}`, data);

export const deletePlatformCourseware = (id: number) =>
  request.delete<{ deleted: boolean }>(`${BASE}/coursewares/${id}`);

export const publishCourseware = (id: number) =>
  request.post<CoursewareDetail>(`${BASE}/coursewares/${id}/publish`);

export const unpublishCourseware = (id: number) =>
  request.post<CoursewareDetail>(`${BASE}/coursewares/${id}/unpublish`);

export const listCoursewareGrants = async (
  id: number,
  params: ListQueryParams = { page: 1, pageSize: 10 },
): Promise<ListResult<ShareGrantItem>> =>
  toListResult(
    await request.get<PagedResult<ShareGrantItem>>(`${BASE}/coursewares/${id}/grants`, { params }),
  );

export const grantCoursewareSchools = (id: number, data: GrantSchoolsPayload) =>
  request.post<ShareGrantItem[]>(`${BASE}/coursewares/${id}/grants`, data);

export const revokeCoursewareSchool = (id: number, schoolId: number) =>
  request.delete<{ deleted: boolean }>(`${BASE}/coursewares/${id}/grants/${schoolId}`);

export const uploadCoursewareAsset = (coursewareId: number, file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  return request.post<CoursewareAssetItem>(`${BASE}/coursewares/${coursewareId}/assets`, formData);
};

export const readCoursewareAssetBlob = async (coursewareId: number, assetId: number): Promise<Blob> => {
  const buffer = await request.get<ArrayBuffer>(`${BASE}/coursewares/${coursewareId}/assets/${assetId}`, {
    responseType: 'arraybuffer',
  });
  return new Blob([buffer]);
};
