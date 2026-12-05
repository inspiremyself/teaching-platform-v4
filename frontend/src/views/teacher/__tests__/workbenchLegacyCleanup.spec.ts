import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf-8');

const labsSource = read('../../../composables/useLabs.ts');
const homeworksSource = read('../../../composables/useHomeworks.ts');
const examListSource = read('../../../composables/useExamList.ts');
const labPanelSource = read('../components/LabListPanel.vue');
const homeworkPanelSource = read('../components/HomeworkListPanel.vue');
const examPanelSource = read('../components/ExamListPanel.vue');

const legacySymbols = [
  'searchKeyword',
  'searchQuery',
  'statusFilter',
  'classFilter',
  'dueFilter',
  'filteredRows',
  'highlightedExam',
];

const sliceResetFilters = (source: string) => {
  const startMarker = 'const resetFilters = () => {';
  const start = source.indexOf(startMarker);
  expect(start).toBeGreaterThan(-1);
  const end = source.indexOf('};', start);
  expect(end).toBeGreaterThan(start);
  return source.slice(start, end + 2);
};

const sliceFormReset = (source: string, startMarker: string, endMarker: string) => {
  const start = source.indexOf(startMarker);
  expect(start).toBeGreaterThan(-1);
  const end = source.indexOf(endMarker, start);
  expect(end).toBeGreaterThan(start);
  return source.slice(start, end);
};

describe('教师三域旧筛选层清理', () => {
  it('三个 composable 不再包含旧筛选符号', () => {
    for (const source of [labsSource, homeworksSource, examListSource]) {
      for (const symbol of legacySymbols) {
        expect(source).not.toContain(symbol);
      }
    }
  });

  it('resetFilters 通过 p.setFilter 重置筛选四项', () => {
    for (const source of [labsSource, homeworksSource]) {
      const block = sliceResetFilters(source);
      expect(block).toContain("p.setFilter('keyword'");
      expect(block).toContain("p.setFilter('status'");
      expect(block).toContain("p.setFilter('classId'");
      expect(block).toContain("p.setFilter('deadlineBucket'");
      expect(block).toContain('p.onFilterChange()');
      expect(block).not.toContain('search');
      expect(block).not.toContain('classFilter');
      expect(block).not.toContain('dueFilter');
    }
  });

  it('三域 reset 把布置目标复位为整班空名单', () => {
    const resets = [
      [labsSource, 'const resetCreateForm = () => {', 'const resetFilters = () => {'],
      [homeworksSource, 'const resetForm = () => {', 'const resetFilters = () => {'],
      [examListSource, 'const resetForm = () => {', 'const openCreateDialog = () => {'],
    ] as const;
    for (const [source, startMarker, endMarker] of resets) {
      const block = sliceFormReset(source, startMarker, endMarker);
      expect(block).toMatch(/targetType\s*[:=]\s*ASSIGNMENT_TARGET_TYPE\.CLASS/);
      expect(block).toMatch(/studentIds\s*[:=]\s*\[\]/);
    }
  });

  it('三 composable 导出班级学生列表与加载函数', () => {
    for (const source of [labsSource, homeworksSource, examListSource]) {
      const returnStart = source.indexOf('  return {');
      expect(returnStart).toBeGreaterThan(-1);
      const returnBlock = source.slice(returnStart);
      expect(returnBlock).toContain('classStudents');
      expect(returnBlock).toContain('loadClassStudents');
    }
  });

  it('三个面板绑定 p.rows 并接入统一分页', () => {
    for (const source of [labPanelSource, homeworkPanelSource, examPanelSource]) {
      expect(source).toContain(':data="p.rows.value"');
      expect(source).toContain('AppListPagination');
      expect(source).not.toContain('workbench.filteredRows');
    }
  });

  it('保留符号与删除符号符合预期', () => {
    expect(labsSource).toContain('rows, classOptions');
    expect(examListSource).not.toContain('examDescription');
    expect(examPanelSource).not.toContain('highlightedExamTitle');
  });
});

describe('批改页单一数据源（P8 双筛选层收敛）', () => {
  const homeworkSubmissionsSource = read('../HomeworkSubmissions.vue');
  const examResultsSource = read('../exams/Results.vue');

  it('作业提交与考试结果队列绑定 workspace.queue，不再绑定 filteredQueue', () => {
    for (const source of [homeworkSubmissionsSource, examResultsSource]) {
      expect(source).toContain(':items="workspace.queue.value"');
      expect(source).not.toContain('workspace.filteredQueue');
    }
  });

  it('批改页不保留本地 filteredRows / searchQuery 独立筛选层', () => {
    for (const source of [homeworkSubmissionsSource, examResultsSource]) {
      expect(source).not.toContain('const filteredRows =');
      expect(source).not.toContain('const searchQuery =');
    }
  });

  it('统计与导航基于统一分页数据源 p.rows', () => {
    for (const source of [homeworkSubmissionsSource, examResultsSource]) {
      expect(source).toContain('p.rows.value.filter');
    }
  });
});
