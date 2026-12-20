import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls = vi.hoisted(() => ({
  urls: [] as string[],
  bodies: [] as unknown[],
  configs: [] as Array<Record<string, unknown> | undefined>,
  getResponse: {} as unknown,
}));

vi.mock('@/utils/request', () => {
  const record = (url: string, body?: unknown, config?: Record<string, unknown>) => {
    calls.urls.push(url);
    calls.configs.push(config);
    if (body !== undefined) {
      calls.bodies.push(body);
    }
    return Promise.resolve(calls.getResponse);
  };
  return {
    default: {
      get: (url: string, config?: Record<string, unknown>) => record(url, undefined, config),
      post: (url: string, body?: unknown, config?: Record<string, unknown>) => record(url, body, config),
      put: (url: string, body?: unknown, config?: Record<string, unknown>) => record(url, body, config),
      delete: (url: string, config?: Record<string, unknown>) => record(url, undefined, config),
    },
  };
});

import { listClassStudents } from '@/api/classes';
import {
  changeSubjectStatus,
  createSubject,
  enablePlatformSubject,
  listPlatformSubjects,
  listSubjects,
  updateSubject,
} from '@/api/admin';
import { copyExam, createExam, getExamDetail, listExams, updateExam } from '@/api/exams';
import { addHomeworkQuestionFromBank, copyHomework, createHomework, listTeacherHomeworks, updateHomework } from '@/api/homeworks';
import * as labsApi from '@/api/labs';
import { createTeacherLab, updateTeacherLab } from '@/api/labs';
import { uploadMaterial } from '@/api/materials';
import { createQuestion, listQuestions, updateQuestion } from '@/api/questions';
import type { CreateSubjectPayload, UpdateSubjectPayload } from '@/types/admin';
import type { CreateExamPayload, UpdateExamPayload } from '@/types/exam';
import type { AddHomeworkQuestionFromBankRequest, CreateHomeworkRequest, UpdateHomeworkRequest } from '@/types/homework';
import type { CopyLabPayload, CreateLabPayload, UpdateLabPayload } from '@/types/lab';
import type { UploadMaterialPayload } from '@/types/material';
import type { CreateQuestionPayload, SaveQuestionPayload } from '@/types/question';
import {
  changePlatformSubjectStatus,
  createPlatformSubject,
  deletePlatformCourseware,
  grantCoursewareSchools,
  listPlatformContentSubjects,
  listPlatformCoursewares,
  publishCourseware,
  revokeCoursewareSchool,
  unpublishCourseware,
  updatePlatformSubject,
} from '@/api/platformContent';
import { getTeacherParticipation } from '@/api/teacher';
import {
  createCoursewareAssignment,
  getTeacherCoursewareVisibility,
  listCoursewareAssignments,
  listTeacherCoursewareSections,
  listTeacherCoursewares,
  listTeacherTextbookSections,
  listTeacherTextbooks,
} from '@/api/teacherContent';
import {
  getStudentSection,
  listStudentAssignments,
  readStudentAsset,
} from '@/api/studentContent';
import {
  closeSurvey,
  copySurvey,
  createSurvey,
  createSurveyLibraryQuestion,
  deleteSurvey,
  deleteSurveyLibraryQuestion,
  exportSurveyCsv,
  getAdminSurveySummary,
  getStudentSurveyDetail,
  getSurveyDetail,
  getSurveyResults,
  listAdminSurveys,
  listStudentSurveys,
  listSurveyLibraryQuestions,
  listSurveyResponses,
  listTeacherSurveys,
  previewSurvey,
  publishSurvey,
  submitStudentSurvey,
  updateSurvey,
  updateSurveyLibraryQuestion,
} from '@/api/surveys';
import type { CreatePlatformSubjectPayload, UpdatePlatformSubjectPayload } from '@/types/platformContent';
import type { CreateSurveyPayload, SaveLibraryQuestionPayload, SubmitSurveyPayload } from '@/types/survey';

const SRC_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const walkSource = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? walkSource(full) : [full];
  });

describe('api 端点契约', () => {
  beforeEach(() => {
    calls.urls.length = 0;
    calls.bodies.length = 0;
    calls.configs.length = 0;
    calls.getResponse = {};
  });

  it('教师参与名单端点路径', async () => {
    await getTeacherParticipation('LAB', 910001);
    expect(calls.urls).toEqual(['/analysis/teacher/participation/LAB/910001']);
  });

  it('考试端点路径', async () => {
    await listExams();
    await getExamDetail(12);
    await createExam({} as CreateExamPayload);
    expect(calls.urls).toEqual(['/exams', '/exams/12', '/exams']);
  });

  it('考试/作业整份复制端点路径', async () => {
    await copyExam(12);
    await copyHomework(3);
    expect(calls.urls).toEqual(['/exams/12/copy', '/teacher/homeworks/3/copy']);
  });

  it('教师班级学生端点路径', async () => {
    await listClassStudents(7);
    expect(calls.urls).toEqual(['/teacher/classes/7/students']);
  });

  it('三域 create/update/copy 目标字段原样透传且 URL 不变', async () => {
    const targetType = 'STUDENT';
    const studentIds = [11, 22];
    await createExam({ targetType, studentIds } as CreateExamPayload);
    await updateExam(12, { targetType, studentIds } as UpdateExamPayload);
    await createHomework({ targetType, studentIds } as CreateHomeworkRequest);
    await updateHomework(3, { targetType, studentIds } as CreateHomeworkRequest);
    await createTeacherLab({ targetType, studentIds } as CreateLabPayload);
    await updateTeacherLab(4, { targetType, studentIds } as UpdateLabPayload);
    await labsApi.copyTeacherLab(9, { classId: 7, targetType, studentIds } as CopyLabPayload);
    expect(calls.urls).toEqual([
      '/exams', '/exams/12',
      '/teacher/homeworks', '/teacher/homeworks/3',
      '/teacher/labs', '/teacher/labs/4',
      '/teacher/labs/9/copy',
    ]);
    expect(calls.bodies).toEqual(
      Array.from({ length: 7 }, () => expect.objectContaining({ targetType, studentIds })),
    );
  });

  it('考试详情 adapter 统一填充别名字段', async () => {
    calls.getResponse = {
      id: 12,
      questions: [{ questionId: 9, type: 'SINGLE', score: 5, answer: 'A' }],
    };
    const detail = await getExamDetail(12);
    expect(detail.questions[0]).toMatchObject({
      questionType: 'SINGLE',
      questionScore: 5,
      studentAnswer: 'A',
    });
  });

  it('作业端点路径', async () => {
    await listTeacherHomeworks();
    await addHomeworkQuestionFromBank(3, {} as AddHomeworkQuestionFromBankRequest);
    expect(calls.urls).toEqual(['/teacher/homeworks', '/teacher/homeworks/3/questions/bank']);
  });

  it('题库端点路径', async () => {
    await listQuestions();
    await createQuestion({} as CreateQuestionPayload);
    await updateQuestion(9, {} as SaveQuestionPayload);
    expect(calls.urls).toEqual(['/questions', '/questions', '/questions/9']);
  });

  it('学科端点路径不变', async () => {
    await listSubjects();
    await createSubject({} as CreateSubjectPayload);
    await updateSubject(9, {} as UpdateSubjectPayload);
    await changeSubjectStatus(9, 'ACTIVE');
    expect(calls.urls).toEqual([
      '/admin/subjects',
      '/admin/subjects',
      '/admin/subjects/9',
      '/admin/subjects/9/status',
    ]);
  });

  it('5 处任务 create/update URL 不变且 subjectId 原样透传', async () => {
    const subjectId = 7;
    await createExam({ subjectId } as CreateExamPayload);
    await updateExam(12, { subjectId } as UpdateExamPayload);
    await createHomework({ subjectId } as CreateHomeworkRequest);
    await updateHomework(3, { subjectId } as CreateHomeworkRequest);
    await createTeacherLab({ subjectId } as CreateLabPayload);
    await updateTeacherLab(4, { subjectId } as UpdateLabPayload);
    await createQuestion({ subjectId } as CreateQuestionPayload);
    await updateQuestion(9, { subjectId } as SaveQuestionPayload);
    await uploadMaterial({
      title: '讲义', category: 'COURSE', description: '', visibility: 'ALL', subjectId,
      file: new Blob(['x']),
    } as unknown as UploadMaterialPayload);
    expect(calls.urls).toEqual([
      '/exams', '/exams/12',
      '/teacher/homeworks', '/teacher/homeworks/3',
      '/teacher/labs', '/teacher/labs/4',
      '/questions', '/questions/9',
      '/materials',
    ]);
    expect(calls.bodies.slice(0, 8)).toEqual(
      Array.from({ length: 8 }, () => expect.objectContaining({ subjectId })),
    );
    expect((calls.bodies[8] as FormData).get('subjectId')).toBe('7');
  });

  it('编辑态省略 subjectId 时原样透传、不注入默认值', async () => {
    await updateExam(12, {} as UpdateExamPayload);
    await updateHomework(3, {} as UpdateHomeworkRequest);
    await updateTeacherLab(4, {} as UpdateLabPayload);
    await updateQuestion(9, {} as SaveQuestionPayload);
    expect(calls.urls).toEqual(['/exams/12', '/teacher/homeworks/3', '/teacher/labs/4', '/questions/9']);
    expect(calls.bodies).toEqual([{}, {}, {}, {}]);
  });

  it('实验成绩发布前端封装已删除（后端端点保留零改动）', () => {
    expect(labsApi).not.toHaveProperty('releaseTeacherLabScores');
  });

  it('平台学科启用端点路径', async () => {
    await listPlatformSubjects();
    await enablePlatformSubject(7);
    expect(calls.urls).toEqual(['/admin/subjects/platform', '/admin/subjects/platform/7/enable']);
  });

  it('学科映射字段与自建行 null 原样解包', async () => {
    calls.getResponse = {
      id: 3,
      name: '数学',
      code: 'MATH',
      status: 'ACTIVE',
      assignmentCount: 0,
      globalSubjectId: 7,
      globalSubjectCode: 'MATH',
    };
    const mapped = await createSubject({} as CreateSubjectPayload);
    expect(mapped.globalSubjectId).toBe(7);
    expect(mapped.globalSubjectCode).toBe('MATH');

    calls.getResponse = {
      id: 4,
      name: '软件体系结构',
      code: 'SE-ARCH',
      status: 'ACTIVE',
      assignmentCount: 0,
      globalSubjectId: null,
      globalSubjectCode: null,
    };
    const local = await createSubject({} as CreateSubjectPayload);
    expect(local.globalSubjectId).toBeNull();
    expect(local.globalSubjectCode).toBeNull();
    expect(local).toMatchObject({
      id: 4,
      name: '软件体系结构',
      code: 'SE-ARCH',
      status: 'ACTIVE',
      assignmentCount: 0,
    });
  });

  it('平台内容端点路径', async () => {
    await listPlatformContentSubjects();
    await createPlatformSubject({} as CreatePlatformSubjectPayload);
    await updatePlatformSubject(3, {} as UpdatePlatformSubjectPayload);
    await changePlatformSubjectStatus(3, 'ACTIVE');
    await listPlatformCoursewares();
    await publishCourseware(5);
    await unpublishCourseware(5);
    await grantCoursewareSchools(5, { schoolIds: [1] });
    await revokeCoursewareSchool(5, 1);
    await deletePlatformCourseware(5);
    expect(calls.urls).toEqual([
      '/admin/platform-content/subjects',
      '/admin/platform-content/subjects',
      '/admin/platform-content/subjects/3',
      '/admin/platform-content/subjects/3/status',
      '/admin/platform-content/coursewares',
      '/admin/platform-content/coursewares/5/publish',
      '/admin/platform-content/coursewares/5/unpublish',
      '/admin/platform-content/coursewares/5/grants',
      '/admin/platform-content/coursewares/5/grants/1',
      '/admin/platform-content/coursewares/5',
    ]);
  });

  it('教师内容端点路径', async () => {
    await listTeacherCoursewares({ filterType: 'ALL' });
    await listTeacherCoursewareSections(5);
    await getTeacherCoursewareVisibility(5);
    await listTeacherTextbooks();
    await listTeacherTextbookSections(3);
    expect(calls.urls).toEqual([
      '/teacher/content/coursewares',
      '/teacher/content/coursewares/5/sections',
      '/teacher/content/coursewares/5/visibility',
      '/teacher/content/textbooks',
      '/teacher/content/textbooks/3/sections',
    ]);
  });

  it('阶段 4 布置与学生学习端点路径', async () => {
    await createCoursewareAssignment({
      coursewareId: 5,
      sectionIds: [1],
      targets: [{ classId: 1, studentIds: [] }],
    });
    await listCoursewareAssignments(1);
    await listStudentAssignments();
    await getStudentSection(5, 1);
    await readStudentAsset(5, 3);
    expect(calls.urls).toEqual([
      '/teacher/content/assignments',
      '/teacher/content/assignments',
      '/student/content/assignments',
      '/student/content/coursewares/5/sections/1',
      '/student/content/coursewares/5/assets/3',
    ]);
  });

  it('问卷 17 个端点与题目库端点路径', async () => {
    await listTeacherSurveys();
    await createSurvey({} as CreateSurveyPayload);
    await getSurveyDetail(1);
    await updateSurvey(1, {} as CreateSurveyPayload);
    await deleteSurvey(1);
    await publishSurvey(1);
    await closeSurvey(1);
    await copySurvey(1);
    await previewSurvey(1);
    await getSurveyResults(1);
    await listSurveyResponses(1);
    await listStudentSurveys();
    await getStudentSurveyDetail(2);
    await submitStudentSurvey(2, { answers: [] } as SubmitSurveyPayload);
    await listAdminSurveys();
    await getAdminSurveySummary(3);
    await listSurveyLibraryQuestions();
    await createSurveyLibraryQuestion({} as SaveLibraryQuestionPayload);
    await updateSurveyLibraryQuestion(4, {} as SaveLibraryQuestionPayload);
    await deleteSurveyLibraryQuestion(4);
    expect(calls.urls).toEqual([
      '/surveys/teacher',
      '/surveys',
      '/surveys/1',
      '/surveys/1',
      '/surveys/1',
      '/surveys/1/publish',
      '/surveys/1/close',
      '/surveys/1/copy',
      '/surveys/1/preview',
      '/surveys/1/results',
      '/surveys/1/responses',
      '/student/surveys',
      '/student/surveys/2',
      '/student/surveys/2/responses',
      '/admin/surveys',
      '/admin/surveys/3/summary',
      '/teacher/survey-questions',
      '/teacher/survey-questions',
      '/teacher/survey-questions/4',
      '/teacher/survey-questions/4',
    ]);
  });

  it('问卷分页在 api 层映射为 list/total', async () => {
    calls.getResponse = { items: [{ id: 7 }], total: 11, page: 1, pageSize: 10 };
    const teacher = await listTeacherSurveys();
    const admin = await listAdminSurveys();
    const responses = await listSurveyResponses(7);
    expect(teacher).toEqual({ list: [{ id: 7 }], total: 11 });
    expect(admin).toEqual({ list: [{ id: 7 }], total: 11 });
    expect(responses).toEqual({ list: [{ id: 7 }], total: 11 });
  });

  it('问卷三端点均传 scope 口径', async () => {
    await getSurveyResults(1, 'VALID');
    await listSurveyResponses(1, { page: 1, pageSize: 10, scope: 'INVALID' });
    expect(calls.configs.at(-2)).toMatchObject({ params: { scope: 'VALID' } });
    expect(calls.configs.at(-1)).toMatchObject({ params: { scope: 'INVALID' } });
  });

  it('CSV 导出走 blob 配置且不扩大 fetch 白名单', async () => {
    calls.getResponse = new Blob(['csv']);
    await exportSurveyCsv(9, 'ALL', '问卷-全部.csv');
    expect(calls.urls).toEqual(['/surveys/9/export']);
    expect(calls.configs.at(-1)).toMatchObject({ responseType: 'blob', params: { scope: 'ALL' } });
  });

  it('问卷详情契约含答卷回显 answers 字段', () => {
    const types = readFileSync(join(SRC_ROOT, 'types/survey.ts'), 'utf8');
    const detail = types.slice(types.indexOf('export interface SurveyDetailView'), types.indexOf('export interface SurveyListItem'));
    expect(detail).toContain('answers?: SurveyAnswerView[]');
    const backendSource = readFileSync(join(SRC_ROOT, '../../backend/src/main/java/com/opencode/teachingplatform/survey/dto/SurveyDetailView.java'), 'utf8');
    expect(backendSource).toContain('List<SurveyResponseAnswerView> answers');
  });

  it('/api/v1 字面量只出现在 request.ts', () => {
    const requestSource = readFileSync(join(SRC_ROOT, 'utils/request.ts'), 'utf8');
    expect(requestSource.match(/\/api\/v1/g)).toHaveLength(1);
    const offenders = walkSource(SRC_ROOT).filter(file => {
      if (!/\.(ts|vue)$/.test(file)) return false;
      if (file.includes(`${sep}__tests__${sep}`) || file.endsWith(`${sep}request.ts`)) return false;
      return readFileSync(file, 'utf8').includes('/api/v1');
    });
    expect(offenders).toEqual([]);
  });
});
