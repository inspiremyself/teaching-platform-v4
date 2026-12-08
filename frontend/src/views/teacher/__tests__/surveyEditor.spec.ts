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
  it('批量录入全局连续编号且不写 dimensionCode', () => {
    const questions = generateMatrixQuestions([
      { stems: '第一题\n第二题' },
      { stems: '第三题' },
    ], options);
    expect(questions).toHaveLength(3);
    expect(questions.map(item => item.stem?.split(' ')[0])).toEqual(['1', '2', '3']);
    expect(questions.every(item => !('dimensionCode' in item))).toBe(true);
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

  it('编辑器使用日期控件与章节折叠，且不含维度与质检规则区块', () => {
    const code = source('../SurveyEditor.vue');
    expect(code).toContain('el-date-picker');
    expect(code).toContain('value-format="YYYY-MM-DDTHH:mm:ssZ"');
    expect(code).not.toContain('placeholder="ISO 时间，可空"');
    expect(code).not.toContain('维度与质检规则');
    expect(code).toContain('el-collapse');
    expect(code).toContain('expandedSections');
    expect(code).toContain('goToSection');
    const payload = code.slice(code.indexOf('const buildPayload'), code.indexOf('const persist'));
    expect(payload).not.toContain('expandedSections');
    expect(code).toContain("const goToSection = async (index: number) => {");
    expect(code).toContain('survey-editor-section-${index}');
  });

  it('选项行、批量录入与发布目标栅格', () => {
    const question = source('../components/survey/SurveyQuestionEditor.vue');
    expect(question).toContain('80px minmax(0, 1fr) 96px 64px');
    expect(question).toContain('max-width: 480px');
    const dialog = source('../components/survey/SurveyMatrixTemplateDialog.vue');
    expect(dialog).toContain('max-width: 320px');
    expect(dialog).toContain(':rows="3"');
    expect(dialog).toContain('minmax(0, 1fr) 64px');
    const target = source('../components/survey/SurveyTargetSelector.vue');
    expect(target).toContain('repeat(auto-fit, minmax(min(100%, 260px), 320px))');
  });

  it('基本信息说明独占第二行、发布目标响应式', () => {
    const editor = source('../SurveyEditor.vue');
    expect(editor).toContain('minmax(200px, 1.2fr) minmax(160px, 1fr) minmax(160px, 1fr)');
    expect(editor).toContain('survey-editor__basic-description');
    expect(editor).toContain('grid-column: 1 / -1;');
    const basic = editor.slice(editor.indexOf('<div class="survey-editor__basic">'), editor.indexOf('</AppToolbarCard>'));
    expect(basic.indexOf('结束时间')).toBeLessThan(basic.indexOf('>说明<'));
    const target = source('../components/survey/SurveyTargetSelector.vue');
    expect(target).not.toContain('repeat(2, minmax(360px, 1fr))');
  });

  it('题目块题干头、选项、计分三处栅格对齐', () => {
    const question = source('../components/survey/SurveyQuestionEditor.vue');
    expect(question).toContain('.survey-question-editor__head {');
    expect(question).toContain('.survey-question-editor__meta {');
    expect(question.match(/grid-template-columns: 80px minmax\(0, 1fr\) 96px 64px/g) ?? []).toHaveLength(2);
    expect(question).toContain('grid-template-columns: 80px minmax(0, 1fr) 64px 64px');
    expect(question).toContain('justify-self: end');
  });

  it('编辑器显式查看态、返回列表与复制新草稿', () => {
    const editor = source('../SurveyEditor.vue');
    expect(editor).toContain("route.query.mode === 'view'");
    expect(editor).toContain('const closed = computed');
    expect(editor).toContain('v-if="!viewing && !closed"');
    expect(editor).toContain('v-else-if="!viewing"');
    expect(editor).toContain('if (viewing.value || closed.value) return;');
    expect(editor).toContain('返回列表');
    expect(editor).toContain('copySurvey');
    expect(editor).toContain('复制为新草稿');
    expect(editor).toContain('问卷已结束，请复制为新草稿后编辑。');
  });

  it('结果页按状态返回编辑或查看', () => {
    const results = source('../SurveyResults.vue');
    expect(results).toContain("import { SURVEY_STATUS } from '@/types/enums'");
    expect(results).toContain('result.status === SURVEY_STATUS.DRAFT');
    expect(results).toContain('返回编辑');
    expect(results).toContain('返回查看');
    expect(results).toContain('/edit?mode=view');
  });
});
