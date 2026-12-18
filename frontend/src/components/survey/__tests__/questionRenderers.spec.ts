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
    expect(code).toContain('AppChoiceOptionCard');
    expect(code).toContain(':aria-label="`${question.stem}，${option.label}`"');
    expect(code).toContain(':option-key="option.key"');
    expect(code).toContain(':disabled="readonly"');
    expect(code).toContain("'update:modelValue': [value: string]");
  });

  it('多选渲染器按排他态动态提示并禁用其他项', () => {
    const code = source('../renderers/MultiChoiceRenderer.vue');
    expect(code).toContain('AppChoiceOptionCard');
    expect(code).toContain('v-if="!readonly" class="survey-multi__hint"');
    expect(code).toContain('{{ hintText }}');
    expect(code).toContain('exclusiveLabel && !exclusiveSelected');
    expect(code).toContain('已选择排他项「${exclusiveLabel.value}」，其他选项不可同时选择');
    expect(code).toContain('还可选择 ${remaining.value} 项');
    expect(code).toContain(':disabled="isOptionDisabled(option.key)"');
    expect(code).toContain('props.readonly || (exclusiveSelected.value && key !== props.question.exclusiveOptionKey)');
    expect(code).toContain(':aria-label="`${question.stem}，${option.label}`"');
    expect(code).toContain(':option-key="option.key"');
    expect(code).toContain('applyMultiSelection');
  });

  it('单选只读态沿用共享卡片主文本色且无裸禁用覆盖', () => {
    const code = source('../renderers/SingleChoiceRenderer.vue');
    const card = source('../../ui/AppChoiceOptionCard.vue');
    expect(code).toContain(":class=\"['survey-single', { 'is-readonly': readonly }]\"");
    expect(code).toContain(':disabled="readonly"');
    expect(code).toContain('AppChoiceOptionCard');
    expect(card).toContain('color: var(--color-text-primary);');
    expect(card).not.toContain('\n.is-disabled');
    expect(code).not.toContain(':deep(');
  });

  it('多选只读态沿用共享卡片主文本色且不误伤作答态排他项禁用', () => {
    const code = source('../renderers/MultiChoiceRenderer.vue');
    const card = source('../../ui/AppChoiceOptionCard.vue');
    expect(code).toContain(":class=\"['survey-multi', { 'is-readonly': readonly }]\"");
    expect(code).toContain('AppChoiceOptionCard');
    expect(card).toContain('color: var(--color-text-primary);');
    expect(code).toContain('props.readonly || (exclusiveSelected.value && key !== props.question.exclusiveOptionKey)');
    expect(card).not.toContain('\n.is-disabled');
    expect(code).not.toContain(':deep(');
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

  it('矩阵章节启用纵向堆叠并透传渲染器', () => {
    const matrix = source('../MatrixSection.vue');
    expect(matrix).toContain(':stacked="true"');
    expect(matrix).toContain('minmax(var(--survey-stem-min-width), 2fr)');
    expect(matrix).toContain('minmax(var(--survey-option-min-width), 1fr)');
    expect(matrix).toContain(
      'min-width: calc(var(--survey-option-count, 1) * (var(--survey-option-min-width) + var(--space-3)) + var(--survey-stem-min-width))',
    );
    expect(matrix).toContain('flex: 0 0 var(--survey-option-min-width)');
    expect(matrix).not.toContain(':deep(.el-radio)');

    const single = source('../renderers/SingleChoiceRenderer.vue');
    expect(single).toContain('stacked?: boolean');
    expect(single).toContain(':stacked="stacked"');
  });

  it('多选超过 maxSelect 时丢弃新增项', () => {
    expect(applyMultiSelection(3, ['A', 'B'], ['A', 'B', 'C', 'D'], null)).toEqual(['A', 'B', 'C']);
  });
});
