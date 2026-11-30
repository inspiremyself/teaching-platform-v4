import request from '@/utils/request';
import { toListResult } from '@/utils/listQuery';
import type { AxiosRequestConfig } from 'axios';
import type { ListQueryParams } from '@/types/list';
import type { PagedResult } from '@/types/common';
import type { CreateQuestionPayload, QuestionItem, SaveQuestionPayload } from '@/types/question';

export const listQuestions = async (params: ListQueryParams = { page: 1, pageSize: 10 }) =>
  toListResult(await request.get<PagedResult<QuestionItem>>('/questions', { params }));

export const createQuestion = (data: CreateQuestionPayload, config?: AxiosRequestConfig) =>
  request.post<QuestionItem>('/questions', data, config);

export const updateQuestion = (id: number, data: SaveQuestionPayload) => request.put<QuestionItem>(`/questions/${id}`, data);

export const deleteQuestion = (id: number) => request.delete<{ deleted: boolean }>(`/questions/${id}`);
