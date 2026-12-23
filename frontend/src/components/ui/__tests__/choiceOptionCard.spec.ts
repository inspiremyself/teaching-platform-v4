import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = (relative: string): string =>
  readFileSync(new URL(relative, import.meta.url), 'utf8');

describe('AppChoiceOptionCard 共享选中卡片', () => {
  const code = source('../AppChoiceOptionCard.vue');

  it('根元素为 el-button 中性载体且暴露 toggle 事件与选中可访问语义', () => {
    expect(code).toContain('<el-button');
    expect(code).toContain('app-custom-button');
    expect(code).toContain("defineEmits<{ toggle: [] }>()");
    expect(code).toContain(':aria-label="ariaLabel"');
    expect(code).toContain(':aria-pressed="selected"');
    expect(code).toContain('@click="$emit(\'toggle\')"');
  });

  it('props 契约齐全', () => {
    for (const prop of [
      'optionKey: string',
      'label?: string',
      'selected: boolean',
      'disabled?: boolean',
      "tone?: 'student' | 'teacher'",
      'stateText?: string',
      'compact?: boolean',
      'ariaLabel?: string',
    ]) {
      expect(code).toContain(prop);
    }
  });

  it('选中态使用学生品牌 token', () => {
    expect(code).toContain('.app-choice-option-card.is-selected');
    expect(code).toContain('border-color: var(--color-brand-student-border)');
    expect(code).toContain('background: var(--color-brand-student-soft)');
    expect(code).toContain('color: var(--color-brand-student);');
    expect(code).toContain('background: var(--color-brand-student-border);');
    expect(code).toContain('color: var(--color-text-inverse);');
  });

  it('教师 tone 使用教师品牌 token', () => {
    expect(code).toContain('app-choice-option-card--teacher');
    expect(code).toContain('border-color: var(--color-brand-teacher-border)');
    expect(code).toContain('background: var(--color-brand-teacher-soft)');
    expect(code).toContain('color: var(--color-brand-teacher);');
  });

  it('未选中态与尺寸全部 token 化，无颜色字面量与 !important', () => {
    expect(code).toContain('border: 1px solid var(--color-border-strong)');
    expect(code).toContain('background: var(--color-surface)');
    expect(code).toContain('border-radius: var(--radius-lg)');
    expect(code).toContain('padding: var(--space-3) var(--space-4)');
    expect(code).toContain('width: var(--space-7)');
    expect(code).not.toMatch(/#[0-9a-fA-F]{3,6}/);
    expect(code).not.toContain('!important');
  });

  it('compact 形态与响应式保留', () => {
    expect(code).toContain('app-choice-option-card--compact');
    expect(code).toContain('grid-template-columns: auto auto');
    expect(code).toContain('@media (max-width: 900px)');
  });

  it('stacked 纵向变体供矩阵窄列使用', () => {
    expect(code).toContain('stacked?: boolean');
    expect(code).toContain("'app-choice-option-card--stacked': stacked");
    expect(code).toContain('.app-choice-option-card--stacked {');
    expect(code).toContain('grid-template-columns: minmax(0, 1fr)');
    expect(code).toContain('padding: var(--space-2) var(--space-3)');
    expect(code).toContain('font-size: var(--font-size-sm)');
    expect(code).toContain('justify-items: center');
    const media = code.slice(code.indexOf('@media (max-width: 900px)'));
    expect(media).toContain('.app-choice-option-card--stacked {');
    expect(media).toContain('grid-template-columns: minmax(0, 1fr)');
  });
});
