import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  applyClassSelection,
  createLibraryQuestionDrafts,
  generateMatrixQuestions,
  validateSurveyForPublish,
} from '@/utils/surveyForm';
import { SURVEY_IDENTITY_MODE, SURVEY_RENDER_MODE, SURVEY_STATUS, SURVEY_TARGET_TYPE } from '@/types/enums';
import type { SurveyQuestionOption } from '@/types/survey';

const source = (relative: string): string =>
  readFileSync(new URL(relative, import.meta.url), 'utf8');

const options: SurveyQuestionOption[] = [
  { key: 'A', label: 'A' },
  { key: 'B', label: 'B' },
  { key: 'C', label: 'C' },
  { key: 'D', label: 'D' },
  { key: 'E', label: 'E' },
];

describe('教师问卷编辑器约束', () => {
  it('量表模板按维度生成 R1/R2/S1 编号并写入 dimensionCode', () => {
    const questions = generateMatrixQuestions([
      { dimensionCode: 'R', stems: '第一题\n第二题' },
      { dimensionCode: 'S', stems: '第三题' },
    ], options);
    expect(questions).toHaveLength(3);
    expect(questions.map(item => item.dimensionCode)).toEqual(['R', 'R', 'S']);
    expect(questions.map(item => item.stem?.split(' ')[0])).toEqual(['R1', 'R2', 'S1']);
    expect(questions.map(item => item.optionScores?.A)).toEqual([5, 5, 5]);
  });

  it('题库选题只传 ID，不复制题干与选项', () => {
    const drafts = createLibraryQuestionDrafts([3, 4]);
    expect(drafts).toEqual([{ sourceQuestionId: 3 }, { sourceQuestionId: 4 }]);
    expect(drafts.every(item => !('stem' in item) && !('options' in item))).toBe(true);
  });

  it('发布前校验目标、题目与矩阵必填', () => {
    const base = {
      title: '示例问卷',
      status: SURVEY_STATUS.DRAFT,
      identityMode: SURVEY_IDENTITY_MODE.BIND_LOGIN,
      dimensions: [],
      rules: [],
      targets: [],
      sections: [],
    };
    expect(validateSurveyForPublish(base)).toContain('请至少选择一个发布目标');
    const withTargets = {
      ...base,
      targets: [{ targetType: SURVEY_TARGET_TYPE.CLASS, targetId: 1 }],
      sections: [{ title: '量表', sortOrder: 1, renderMode: SURVEY_RENDER_MODE.MATRIX, questions: [
        { type: 'SINGLE', stem: '题目', required: false, options, scoringMode: 'LIKERT' as const },
      ] }],
    };
    expect(validateSurveyForPublish(withTargets)).toContain('矩阵章节题目必须必填');
    expect(validateSurveyForPublish({
      ...withTargets,
      sections: [{ ...withTargets.sections[0], questions: [
        { ...withTargets.sections[0].questions[0], required: true },
      ] }],
    })).toEqual([]);
  });

  it('班级切换清空学生并用 generation 丢弃过期响应', () => {
    expect(applyClassSelection([1], [2])).toEqual({ changed: true, students: [] });
    expect(applyClassSelection([1, 2], [2, 1])).toEqual({ changed: false, students: [] });
    const code = source('../components/survey/SurveyTargetSelector.vue');
    expect(code).toContain('generation');
    expect(code).toContain('studentIds.value = []');
  });

  it('编辑器接入量表模板、题库选题与发布前置校验', () => {
    const code = source('../SurveyEditor.vue');
    expect(code).toContain('SurveyMatrixTemplateDialog');
    expect(code).toContain('SurveyLibraryPicker');
    expect(code).toContain('validateSurveyForPublish');
    expect(code).toContain('createLibraryQuestionDrafts');
  });
});
