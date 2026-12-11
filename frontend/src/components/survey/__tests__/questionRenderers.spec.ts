import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyMultiSelection } from '@/utils/surveyForm';

const source = (relative: string): string =>
  readFileSync(new URL(relative, import.meta.url), 'utf8');

describe('问卷题型渲染器注册表', () => {
  it('矩阵章节按父组件传入的全局序号渲染行首编号', () => {
    const code = source('../MatrixSection.vue');
    expect(code).toContain('numbers?: number[]');
    expect(code).toContain('numbers: () => []');
    expect(code).toContain('class="survey-matrix__index"');
    expect(code).toContain('{{ numbers[index] }}.');
    expect(code).not.toContain('globalIndex');
  });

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

  it('单选渲染器包含题干与选项的可访问名称', () => {
    const code = source('../renderers/SingleChoiceRenderer.vue');
    expect(code).toContain('el-radio-group');
    expect(code).toContain(':aria-label="`${question.stem}，${option.label}`"');
    expect(code).toContain('class="survey-sr-only">{{ question.stem }}，</span>');
    expect(code).toContain(':disabled="readonly"');
    expect(code).toContain("'update:modelValue': [value: string]");
  });

  it('多选渲染器按排他态动态提示并禁用其他项', () => {
    const code = source('../renderers/MultiChoiceRenderer.vue');
    expect(code).toContain('el-checkbox-group');
    expect(code).toContain('v-if="!readonly" class="survey-multi__hint"');
    expect(code).toContain('{{ hintText }}');
    expect(code).toContain('exclusiveLabel && !exclusiveSelected');
    expect(code).toContain('已选择排他项「${exclusiveLabel.value}」，其他选项不可同时选择');
    expect(code).toContain('还可选择 ${remaining.value} 项');
    expect(code).toContain(':disabled="isOptionDisabled(option.key)"');
    expect(code).toContain('props.readonly || (exclusiveSelected.value && key !== props.question.exclusiveOptionKey)');
    expect(code).toContain(':aria-label="`${question.stem}，${option.label}`"');
    expect(code).toContain('class="survey-sr-only">{{ question.stem }}，</span>');
    expect(code).toContain('applyMultiSelection');
  });

  it('单选只读态仅在 is-readonly 作用域内恢复 label 主文本色', () => {
    const code = source('../renderers/SingleChoiceRenderer.vue');
    expect(code).toContain(":class=\"['survey-single', { 'is-readonly': readonly }]\"");
    expect(code).toContain('.survey-single.is-readonly :deep(.el-radio.is-disabled .el-radio__label)');
    expect(code).toContain('color: var(--color-text-primary)');
    expect(code).not.toContain('\n.is-disabled');
    expect(code).not.toContain('\n:deep(.el-radio.is-disabled');
  });

  it('多选只读态恢复 label 主文本色且不误伤作答态排他项禁用', () => {
    const code = source('../renderers/MultiChoiceRenderer.vue');
    expect(code).toContain(":class=\"['survey-multi', { 'is-readonly': readonly }]\"");
    expect(code).toContain('.survey-multi.is-readonly :deep(.el-checkbox.is-disabled .el-checkbox__label)');
    expect(code).toContain('color: var(--color-text-primary)');
    expect(code).toContain('props.readonly || (exclusiveSelected.value && key !== props.question.exclusiveOptionKey)');
    expect(code).not.toContain('\n.is-disabled');
    expect(code).not.toContain('\n:deep(.el-checkbox.is-disabled');
  });

  it('文本渲染器只读态为静态文本并保留可访问名称', () => {
    const code = source('../renderers/TextRenderer.vue');
    expect(code).toContain('v-if="readonly" class="survey-text__value"');
    expect(code).toContain('v-else');
    expect(code).toContain('type="textarea"');
    expect(code).toContain(':aria-label="question.stem"');
    expect(code).not.toContain('role="text"');
    expect(code).not.toContain("placeholder=\"readonly ? '' : '请输入答案'\"");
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
