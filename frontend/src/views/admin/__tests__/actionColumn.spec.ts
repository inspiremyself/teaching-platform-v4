import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = (relative: string): string =>
  readFileSync(new URL(`../${relative}`, import.meta.url), 'utf8');

const students = source('Students.vue');
const teachers = source('Teachers.vue');
const subjects = source('Subjects.vue');
const classes = source('Classes.vue');
const schools = source('Schools.vue');
const platform = source('components/PlatformContentPanel.vue');

describe('校管与平台超管操作列文案 / 变体 / 宽度 / 语义', () => {
  it('校管状态切换拆为两静态分支，danger=终止、primary=恢复', () => {
    for (const [page, danger, primary, handler] of [
      [students, '停用', '启用', 'toggleStatus'],
      [teachers, '停用', '启用', 'toggleStatus'],
      [subjects, '停用', '启用', 'toggleStatus'],
      [classes, '归档', '恢复', 'toggleStatus'],
      [schools, '停用', '启用', 'toggleStatus'],
      [platform, '停用', '启用', 'onToggleSubject'],
    ] as const) {
      expect(page).toContain(`v-if="row.status === 'ACTIVE'" link type="danger" @click="${handler}(row)">${danger}</el-button>`);
      expect(page).toContain(`v-else link type="primary" @click="${handler}(row)">${primary}</el-button>`);
      expect(page).not.toMatch(/<el-button\s+link\s+:type="row\.status/);
    }
  });

  it('学生管理三按钮文案与变体固定，宽度走 manifest', () => {
    expect(students).toContain('@click="openEditDialog(row)">编辑</el-button>');
    expect(students).toContain('@click="openResetDialog(row)">重置密码</el-button>');
    expect(students).toContain(':width="ACTION_COLUMN_WIDTHS.adminStudents"');
    expect(students).not.toContain('width="152"');
  });

  it('班级操作列含归档 / 删除且删除为 link danger', () => {
    expect(classes).toContain('link type="danger" @click="remove(row.id)">删除</el-button>');
    expect(classes).toContain(':width="ACTION_COLUMN_WIDTHS.adminClasses"');
  });

  it('平台课件下拉下架 / 删除带 danger 语义 class，授权保持普通色', () => {
    expect(platform).toContain('class="is-danger" :disabled="row.status !== \'PUBLISHED\'" @click="onUnpublish(row.id)"');
    expect(platform).toContain('class="is-danger" divided @click="onRemove(row.id)"');
    expect(platform).toContain(':deep(.el-dropdown-menu__item.is-danger) {');
    expect(platform).toContain('color: var(--color-danger)');
    expect(platform).not.toContain('<el-dropdown-item type="danger"');
    const grant = platform.match(/<el-dropdown-item\s+:disabled="row\.status !== 'PUBLISHED'"[^>]*@click="onOpenGrant/);
    expect(grant?.[0]).not.toContain('is-danger');
  });

  it('平台页骨架与 token 规格', () => {
    expect(platform).toContain('<section class="workbench-header">');
    expect(platform).toContain('<h1>平台内容管理</h1>');
    expect(platform).not.toContain('sticky-page-head');
    expect(platform.match(/<AppTableCard>/g)?.length).toBe(5);
    expect(platform).toContain('width: calc(var(--space-6) * 8 + var(--space-2))');
    expect(platform).toContain('@media (max-width: 900px)');
    expect(platform).toContain('@media (max-width: 640px)');
    expect(platform).not.toMatch(/margin-bottom: \d+px/);
    expect(platform).not.toMatch(/gap: \d+px/);
  });

  it('校管页面 SFC 无局部 box-shadow', () => {
    for (const page of [students, teachers, subjects, classes, schools, platform]) {
      expect(page).not.toContain('box-shadow');
    }
  });
});
