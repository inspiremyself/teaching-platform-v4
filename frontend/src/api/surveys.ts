import request from '@/utils/request';
import { toListResult } from '@/utils/listQuery';
import type { ListQueryParams } from '@/types/list';
import type { PagedResult } from '@/types/common';
import type {
  CreateSurveyPayload,
  LibraryQuestionItem,
  SaveLibraryQuestionPayload,
  ScreeningConfigPayload,
  StudentSurveyItem,
  SubmitSurveyPayload,
  SurveyDetailView,
  SurveyGroupedView,
  SurveyListItem,
  SurveyResponseItem,
  SurveyResultScope,
  SurveyResultView,
  SurveySummaryView,
  SurveyTeacherSummary,
  UpdateSurveyPayload,
} from '@/types/survey';

type DeleteResult = { deleted: boolean };

const DEFAULT_PAGE: ListQueryParams = { page: 1, pageSize: 10 };

/** 教师问卷列表：后端 PagedResult 在 api 层映射为 { list, total }。 */
export const listTeacherSurveys = async (params: ListQueryParams = DEFAULT_PAGE) =>
  toListResult(await request.get<PagedResult<SurveyListItem>>('/surveys/teacher', { params }));

export const getTeacherSurveySummary = (
  params: { keyword?: string; status?: string } = {},
) => request.get<SurveyTeacherSummary>('/surveys/teacher/summary', {
  params: { keyword: params.keyword, status: params.status },
});

export const createSurvey = (data: CreateSurveyPayload) =>
  request.post<SurveyDetailView>('/surveys', data);

export const getSurveyDetail = (id: string | number) =>
  request.get<SurveyDetailView>(`/surveys/${id}`);

export const updateSurvey = (id: string | number, data: UpdateSurveyPayload) =>
  request.put<SurveyDetailView>(`/surveys/${id}`, data);

/** 受限编辑态：仅保存核查配置两字段，后端不重建题目。 */
export const saveScreeningConfig = (id: string | number, data: ScreeningConfigPayload) =>
  request.put<SurveyDetailView>(`/surveys/${id}/screening-config`, data);

export const deleteSurvey = (id: string | number) =>
  request.delete<DeleteResult>(`/surveys/${id}`);

export const publishSurvey = (id: string | number) =>
  request.post<SurveyDetailView>(`/surveys/${id}/publish`);

export const closeSurvey = (id: string | number) =>
  request.post<SurveyDetailView>(`/surveys/${id}/close`);

export const copySurvey = (id: string | number) =>
  request.post<SurveyDetailView>(`/surveys/${id}/copy`);

export const previewSurvey = (id: string | number) =>
  request.get<SurveyDetailView>(`/surveys/${id}/preview`);

export const getSurveyResults = (id: string | number, scope: SurveyResultScope = 'ALL') =>
  request.get<SurveyResultView>(`/surveys/${id}/results`, { params: { scope } });

export const listSurveyResponses = async (
  id: string | number,
  params: ListQueryParams & { scope?: SurveyResultScope } = DEFAULT_PAGE,
) =>
  toListResult(await request.get<PagedResult<SurveyResponseItem>>(`/surveys/${id}/responses`, { params }));

/** CSV 由后端直接返回二进制流，前端只负责触发浏览器下载，不扩大 fetch 白名单。
 *  blob URL 不携带 Content-Disposition，下载名必须由调用方按 scope 传入。 */
export const exportSurveyCsv = async (
  id: string | number,
  scope: SurveyResultScope,
  filename: string,
): Promise<Blob> => {
  const blob = await request.get<Blob>(`/surveys/${id}/export`, {
    params: { scope },
    responseType: 'blob',
  });
  if (
    typeof document !== 'undefined' &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function' &&
    typeof URL.revokeObjectURL === 'function'
  ) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }
  return blob;
};

/** 学生分组列表不分页，直接返回四个分组数组。 */
export const listStudentSurveys = () =>
  request.get<SurveyGroupedView>('/student/surveys');

export const getStudentSurveyDetail = (id: string | number) =>
  request.get<SurveyDetailView>(`/student/surveys/${id}`);

export const submitStudentSurvey = (id: string | number, data: SubmitSurveyPayload) =>
  request.post<SurveyResponseItem>(`/student/surveys/${id}/responses`, data);

export const listAdminSurveys = async (params: ListQueryParams = DEFAULT_PAGE) =>
  toListResult(await request.get<PagedResult<SurveyListItem>>('/admin/surveys', { params }));

export const getAdminSurveySummary = (id: string | number) =>
  request.get<SurveySummaryView>(`/admin/surveys/${id}/summary`);

/** 题目库与问卷共用同一份 API 文件，避免第二套契约来源。 */
export const listSurveyLibraryQuestions = async (params: ListQueryParams = DEFAULT_PAGE) =>
  toListResult(await request.get<PagedResult<LibraryQuestionItem>>('/teacher/survey-questions', { params }));

export const createSurveyLibraryQuestion = (data: SaveLibraryQuestionPayload) =>
  request.post<LibraryQuestionItem>('/teacher/survey-questions', data);

export const updateSurveyLibraryQuestion = (id: string | number, data: SaveLibraryQuestionPayload) =>
  request.put<LibraryQuestionItem>(`/teacher/survey-questions/${id}`, data);

export const deleteSurveyLibraryQuestion = (id: string | number) =>
  request.delete<DeleteResult>(`/teacher/survey-questions/${id}`);
