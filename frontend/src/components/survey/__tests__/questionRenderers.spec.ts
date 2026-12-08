import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyMultiSelection } from '@/utils/surveyForm';

const source = (relative: string): string =>
  readFileSync(new URL(relative, import.meta.url), 'utf8');

describe('问卷题型渲染器注册表', () => {
  it('一期只注册 SINGLE/MULTI/TEXT 三个渲染器', () => {
    const code = source('../renderers/index.ts');
    expect(code).toContain('questionRenderers: Record<string, Component>');
    expect(code).toContain('[SURVEY_QUESTION_TYPE.SINGLE]: SingleChoiceRenderer');
    expect(code).toContain('[SURVEY_QUESTION_TYPE.MULTI]: MultiChoiceRenderer');
    expect(code).toContain('[SURVEY_QUESTION_TYPE.TEXT]: TextRenderer');
    expect(code).not.toContain('MATRIX');
  });

  it('未注册题型返回只读占位而不是白屏', () => {
    const code = source('../renderers/index.ts');
    expect(code).toContain('questionRenderers[type] ?? UnknownQuestionRenderer');
    expect(source('../renderers/UnknownQuestionRenderer.vue')).toContain('暂不支持的题型');
  });

  it('单选渲染器声明 question/modelValue/readonly 与 update:modelValue', () => {
    const code = source('../renderers/SingleChoiceRenderer.vue');
    expect(code).toContain('el-radio-group');
    expect(code).toContain('modelValue?: string');
    expect(code).toContain('readonly?: boolean');
    expect(code).toContain("'update:modelValue': [value: string]");
  });

  it('多选渲染器声明复选框组与剩余可选数', () => {
    const code = source('../renderers/MultiChoiceRenderer.vue');
    expect(code).toContain('el-checkbox-group');
    expect(code).toContain('还可选择 {{ remaining }} 项');
    expect(code).toContain('applyMultiSelection');
  });

  it('文本渲染器统一使用 textarea', () => {
    const code = source('../renderers/TextRenderer.vue');
    expect(code).toContain('type="textarea"');
    expect(code).not.toContain('v-if');
  });

  it('勾选排他项清空其它项，取消勾选不恢复', () => {
    const question = { exclusiveOptionKey: 'C' };
    expect(applyMultiSelection(3, ['A', 'B'], ['A', 'B', 'C'], question.exclusiveOptionKey)).toEqual(['C']);
    expect(applyMultiSelection(3, ['C'], [], question.exclusiveOptionKey)).toEqual([]);
  });

  it('多选超过 maxSelect 时丢弃新增项', () => {
    expect(applyMultiSelection(3, ['A', 'B'], ['A', 'B', 'C', 'D'], null)).toEqual(['A', 'B', 'C']);
  });
});
