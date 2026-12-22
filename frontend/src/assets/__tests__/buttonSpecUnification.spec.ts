import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(__dirname, '..');
const read = (relative: string) => readFileSync(join(SRC, relative), 'utf8');

const cssBlock = (source: string, selector: string): string => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = source.match(new RegExp(`(?:^|\\n)\\s*${escaped}\\s*\\{([^}]*)\\}`));
  expect(match, selector).not.toBeNull();
  return match?.[1] ?? '';
};

describe('全站页头按钮与按钮变体统一（D1–D8 / I1–I7）', () => {
  it('L1 按钮规格与 token 唯一来源', () => {
    const layout = read('layout.css');
    const tokens = read('tokens.css');
    const button = cssBlock(layout, '.el-button');
    expect(button).toContain('min-height: var(--control-height-md);');
    expect(button).toContain('border-radius: var(--radius-md);');
    expect(button).toContain('font-weight: var(--font-weight-semibold);');
    expect(layout).toContain('.el-button--primary:not(.is-link) { box-shadow: var(--shadow-sm); }');
    for (const token of [
      '--control-height-xs: 30px;',
      '--control-height-sm: 34px;',
      '--control-height-row: 36px;',
      '--control-height-md: 38px;',
      '--control-height-list: 40px;',
      '--control-height-lg: 44px;',
      '--control-height-xl: 48px;',
    ]) {
      expect(tokens, token).toContain(token);
    }
  });

  it('页头按钮组间距与 EP 默认边距中和', () => {
    const global = read('global.css');
    expect(cssBlock(global, '.workbench-header__actions')).toContain('gap: var(--space-3);');
    expect(cssBlock(global, '.workbench-header__actions > .el-button + .el-button')).toContain('margin-left: 0;');
    expect(cssBlock(read('../views/teacher/components/workbench/workbench.css'), '.grading-workspace .workbench-header__actions'))
      .toContain('gap: var(--space-3);');
  });

  it('ActionButton 为 el-button 薄封装且契约不变', () => {
    const source = read('../views/teacher/components/workbench/ActionButton.vue');
    expect(source).toContain('<el-button');
    expect(source).not.toContain('<button');
    expect(source).toContain("defineProps<{ label: string; tone: ActionTone; disabled?: boolean; size?: 'default' | 'roomy' }>()");
    expect(source).toContain("defineEmits<{ click: [] }>()");
    expect(source).toContain("if (tone === 'warning') return { type: 'danger', link: true }");
    expect(source).toContain("if (tone === 'ghost') return { type: 'primary', link: true }");
    expect(source).toContain('font-weight: var(--font-weight-semibold);');
  });

  it('题库页头对齐主 CTA 与次级按钮规格', () => {
    const source = read('../views/teacher/Questions.vue');
    expect(source).toContain('<el-button link type="primary" @click="openPickerDialog">挑选题目配置</el-button>');
    expect(source).toContain('<el-button link type="primary" @click="importVisible = true">批量导入</el-button>');
    expect(source).toContain('<el-button type="primary" @click="openCreateDialog">新增题目</el-button>');
    expect(source).not.toContain('question-console__ghost-button');
    expect(source).not.toContain('question-console__primary-button');
    expect(source).not.toContain('min-height: 42px');
  });

  it('提交实验与问卷标题库按四类变体唯一', () => {
    expect(read('../views/student/components/LabStepAnswerPanel.vue')).toContain('<el-button type="primary" :loading="submitting" :disabled="!canSubmit" @click="submitAll">');
    expect(read('../views/teacher/SurveyEditor.vue')).toContain('<el-button link type="primary" @click="addQuestion(sectionIndex)">添加题目</el-button>');
    expect(read('../views/teacher/SurveyQuestionLibrary.vue')).toContain('<el-button link type="primary" @click="openCreate">添加题目</el-button>');
  });

  it('弹窗中性关闭统一为取消，无局部按钮色值覆盖', () => {
    for (const relative of [
      '../views/admin/Students.vue',
      '../views/admin/components/PlatformContentPanel.vue',
      '../views/teacher/components/ContentBrowsePanel.vue',
      '../views/teacher/components/ParticipationPanel.vue',
    ]) {
      expect(read(relative), relative).not.toContain('>关闭</el-button>');
    }
    for (const relative of [
      '../components/typed-editor/ObjectiveEditor.vue',
      '../views/teacher/components/LabStepEditorPanel.vue',
    ]) {
      expect(read(relative), relative).not.toContain('--el-button-bg-color');
    }
  });
});
