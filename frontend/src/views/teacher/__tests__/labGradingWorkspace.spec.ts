import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(
  new URL('../LabGradingWorkspace.vue', import.meta.url),
  'utf-8',
);
const workspaceSource = readFileSync(new URL('../components/workbench/GradingWorkspace.vue', import.meta.url), 'utf-8');
const workbenchCss = readFileSync(new URL('../components/workbench/workbench.css', import.meta.url), 'utf-8');
const homeworkSource = readFileSync(new URL('../HomeworkSubmissions.vue', import.meta.url), 'utf-8');
const examSource = readFileSync(new URL('../exams/Results.vue', import.meta.url), 'utf-8');
const detailSource = readFileSync(new URL('../LabReportDetail.vue', import.meta.url), 'utf-8');
const batchSource = readFileSync(new URL('../LabReportBatchGrade.vue', import.meta.url), 'utf-8');

describe('实验结果三栏工作区', () => {
  it('使用共享三栏骨架、提交队列与 Facade', () => {
    expect(source).toContain('GradingWorkspace');
    expect(source).toContain('SubmissionQueue');
    expect(source).toContain('useGradingWorkspace');
    expect(source).toContain('createSharedDraftPort');
  });

  it('队列来自全量报告队列并按当前实验 labId 过滤', () => {
    expect(source).toContain('listTeacherLabReportQueue');
    expect(source).toContain('row.labId === labId.value');
  });

  it('学生 ID 与实验标题取详情而非队列 VM', () => {
    expect(source).toContain('detail.value?.studentId');
    expect(source).toMatch(/detail\.value\??\.labTitle/);
    expect(source).not.toContain('QueueItemVM.studentId');
  });

  it('提供班级总览入口并支持 submissionId 首屏选中', () => {
    expect(source).toContain("name: 'teacher-lab-matrix'");
    expect(source).toContain('route.query.submissionId');
    expect(source).toContain('workspace.selectedId.value = initialSelectedId()');
  });

  it('空态有明确文案且行为摘要按 number 类型收窄', () => {
    expect(source).toContain("emptyDescription('noData', '本实验提交')");
    expect(source).toContain('workspace.queue.value.length === 0');
    expect(source).toContain("typeof workspace.selectedId.value === 'number'");
  });

  it('共享骨架统计与操作分行，五个消费方保留正确 slot 分配', () => {
    expect(workspaceSource).toContain('v-if="$slots.headerMeta"');
    expect(workspaceSource).toContain('<slot name="headerMeta" />');
    expect(workspaceSource).toContain('<slot name="headerActions" />');
    for (const consumer of [homeworkSource, examSource, detailSource]) {
      expect(consumer).toContain('#headerMeta');
      expect(consumer).toContain('#headerActions');
    }
    expect(source).toContain('#headerActions');
    expect(source).not.toContain('#headerMeta');
    expect(batchSource).toContain('#headerActions');
    expect(batchSource).not.toContain('#headerMeta');
  });

  it('三档布局使用 1024/1280 移动优先规则并移除 900px 联动', () => {
    expect(workbenchCss).toContain('grid-template-columns: var(--size-240) minmax(0, 1fr);');
    expect(workbenchCss).toContain('grid-template-columns: var(--size-240) minmax(0, 1fr) var(--size-280);');
    expect(workbenchCss).toContain('@media (min-width: 1024px)');
    expect(workbenchCss).toContain('@media (min-width: 1280px)');
    expect(workbenchCss).not.toContain('@media (min-width: 900px)');
    expect(workbenchCss).not.toContain('max-width: 1280px');
  });

  it('实验操作完整且批量页只有右栏提交入口', () => {
    for (const action of ['班级总览', '实验报告', '批量重判', '批量快捷批改', '打回', '刷新']) {
      expect(source).toContain(`label="${action}"`);
    }
    expect(batchSource.match(/label="提交全部评分"/g)).toHaveLength(1);
    expect(batchSource).toContain(':width="ACTION_COLUMN_WIDTHS.labReportBatchGrade" align="left" fixed="right"');
    expect(batchSource).not.toMatch(/<el-table-column[^>]*label="操作"[^>]*width="(?:160|220|320|440)"/);
  });
});
