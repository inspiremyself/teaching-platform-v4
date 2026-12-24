import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const surveysSource = readFileSync(
  new URL('../Surveys.vue', import.meta.url),
  'utf8',
);

describe('教师问卷列表壳层与真实计数', () => {
  it('使用 WorkbenchShell 并补齐四槽', () => {
    expect(surveysSource).toContain('<WorkbenchShell');
    expect(surveysSource).toContain('sticky-header');
    expect(surveysSource).toContain('<template #actions>');
    expect(surveysSource).toContain('<template #meta>');
    expect(surveysSource).toContain('<template #toolbar>');
    expect(surveysSource).toContain('</WorkbenchShell>');
  });

  it('页头动作与三项业务汇总文案固定', () => {
    for (const label of ['题目库', '新建问卷']) {
      expect(surveysSource).toContain(`<ActionButton label="${label}"`);
    }
    for (const label of ['问卷总数', '进行中', '已关闭']) {
      expect(surveysSource).toContain(`</strong> ${label}`);
    }
    expect(surveysSource).not.toContain('筛选结果');
  });

  it('移除查询按钮并写死 300ms 防抖', () => {
    expect(surveysSource).not.toContain('>查询</el-button>');
    expect(surveysSource).toContain('const DEBOUNCE_MS = 300;');
    expect(surveysSource).toContain('@input="onKeywordInput"');
    expect(surveysSource).toContain('@change="onStatusChange"');
  });

  it('页头三项业务汇总来自 summary 接口', () => {
    expect(surveysSource).toContain('getTeacherSurveySummary');
    for (const field of ['total', 'inProgress', 'closed']) {
      expect(surveysSource).toContain(`summary.${field}`);
    }
    expect(surveysSource).not.toContain('summary.filtered');
    expect(surveysSource).toContain('Promise.all([');
  });
});
