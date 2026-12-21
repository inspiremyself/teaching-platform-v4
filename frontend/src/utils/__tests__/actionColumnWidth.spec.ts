import { describe, expect, it } from 'vitest';
import { ACTION_COLUMN_WIDTHS, actionColumnWidth } from '../actionColumnWidth';

describe('actionColumnWidth', () => {
  it.each(Object.entries({
    surveys: 352,
    questions: 232,
    labList: 352,
    examList: 272,
    homeworkList: 272,
    labReportBatchGrade: 216,
    labBlankRegradeBatch: 160,
    labSubmissionOverview: 184,
    surveyQuestionLibrary: 112,
    participation: 104,
    adminStudents: 200,
    adminTeachers: 112,
    adminClasses: 160,
    adminSubjects: 112,
    adminSchools: 72,
    platformSubjects: 72,
    platformTextbooks: 72,
    platformCourses: 232,
    platformCredits: 104,
    studentHomeworkList: 104,
    studentLabList: 104,
    studentExamList: 104,
    studentMaterials: 104,
    studentSurveys: 104,
  }))('%s -> %ipx', (key, expected) => {
    expect(ACTION_COLUMN_WIDTHS[key as keyof typeof ACTION_COLUMN_WIDTHS]).toBe(expected);
  });

  it('学生实验列宽不含已下线的「查看详情」变体', () => {
    expect(actionColumnWidth([['查看结果'], ['继续实验'], ['开始实验']])).toBe(ACTION_COLUMN_WIDTHS.studentLabList);
  });

  it('按互斥组合取最大宽度', () => {
    expect(actionColumnWidth([['查看'], ['逐份查看']])).toBe(104);
    expect(actionColumnWidth([['编辑', '删除'], ['重置密码']])).toBe(112);
  });

  it('中英混排与实心按钮按 18/10/6/32px 计宽', () => {
    expect(actionColumnWidth([['查看 AB']])).toBe(96);
    expect(actionColumnWidth([['A B C D E']])).toBe(104);
    expect(actionColumnWidth([['发布']])).toBe(96);
    expect(actionColumnWidth([['编辑']])).toBe(72);
  });

  it('拒绝空入参或空组合', () => {
    expect(() => actionColumnWidth([])).toThrow(RangeError);
    expect(() => actionColumnWidth([[]])).toThrow(RangeError);
  });

  it('超长文案被 440px 上限截断', () => {
    expect(actionColumnWidth([['超长'.repeat(20)]])).toBe(440);
  });
});
