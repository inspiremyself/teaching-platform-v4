import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * 校管列表信息密度与 R3 列规格源码契约测试。
 * 覆盖本批白名单的 7 个校管列表文件，断言：
 *  1. 每个文件均有收敛变更证据（合并后的身份/资源单元格存在）；
 *  2. 指定冗余（当前页计数、开发口径注释、拆列的资源/编码/记录 ID）不存在；
 *  3. 状态、治理/审计证据与主操作保留；
 *  4. R3 列宽下限、真实操作列左对齐与 AuditLogs 同名数据列例外。
 */
const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf-8');

const students = read('../Students.vue');
const subjects = read('../Subjects.vue');
const classes = read('../Classes.vue');
const schools = read('../Schools.vue');
const teachers = read('../Teachers.vue');
const auditLogs = read('../AuditLogs.vue');
const platformContent = read('../components/PlatformContentPanel.vue');

const allFiles: Record<string, string> = {
  'Students.vue': students,
  'Subjects.vue': subjects,
  'Classes.vue': classes,
  'Schools.vue': schools,
  'Teachers.vue': teachers,
  'AuditLogs.vue': auditLogs,
  'PlatformContentPanel.vue': platformContent,
};

// 表格列（不含表单 label）的拆列判定：旧实现用独立列表达可合并的身份/资源信息。
const tableColumnLabel = (label: string) => new RegExp(`<el-table-column[^>]*label="${label}"`);

describe('校管列表信息密度收敛：7 文件均有变更证据（§6）', () => {
  it('7 个目标文件均保留 el-table 列表骨架', () => {
    for (const source of Object.values(allFiles)) {
      expect(source).toContain('<el-table');
    }
  });

  it('Students：姓名+账号、班级名+代码合并为身份单元格，状态与固定操作列保留', () => {
    expect(students).toContain('账号 {{ row.username }}');
    expect(students).toContain('{{ row.className ||');
    expect(students).toContain('{{ row.classCode ||');
    expect(students).toContain("resolveStatusOf('orgStudentStatus'");
    expect(students).toMatch(/<el-table-column label="操作"[^>]*fixed="right"/);
  });

  it('Subjects：学科名+编码合并，来源只表达一次，班级指派与状态保留', () => {
    expect(subjects).toContain('编码 {{ row.code }}');
    expect(subjects).toContain("label=\"来源\"");
    expect(subjects).toContain('globalSubjectCode');
    expect(subjects).toContain('assignmentCount');
    expect(subjects).toContain("resolveStatusOf('orgSubjectStatus'");
  });

  it('Classes：班级名/代码合并，多教师角色不删除，操作可达', () => {
    expect(classes).toContain('{{ row.name }}');
    expect(classes).toContain('代码 {{ row.code }}');
    expect(classes).toContain("t.role === 'HEAD' ? '班主任'");
    expect(classes).toMatch(/<el-table-column label="操作"[^>]*fixed="right"/);
  });

  it('Schools：名称+编码整合为身份单元格，不再拆为两列', () => {
    expect(schools).toContain('<strong class="app-table-title-cell" :title="row.name">{{ row.name }}</strong>');
    expect(schools).toContain('<span>编码 {{ row.code }}</span>');
    expect(schools).not.toMatch(tableColumnLabel('学校名称'));
    expect(schools).not.toMatch(tableColumnLabel('学校编码'));
    expect(schools).toContain("resolveStatusOf('orgSchoolStatus'");
    expect(schools).toContain('adminUsername');
    expect(schools).toContain('formatTime(row.createdAt)');
  });

  it('Teachers：姓名+账号合并为身份单元格，关联班级与状态保留', () => {
    expect(teachers).toContain('账号 {{ row.username }}');
    expect(teachers).toContain('classCount');
    expect(teachers).toContain("resolveStatusOf('orgTeacherStatus'");
    expect(teachers).toMatch(/<el-table-column label="操作"[^>]*fixed="right"/);
  });

  it('AuditLogs：资源类型与 ID 合并为一个单元格，审计证据全保留', () => {
    expect(auditLogs).toContain('{{ row.resourceType ||');
    expect(auditLogs).toContain('ID {{ row.resourceId }}');
    expect(auditLogs).not.toMatch(tableColumnLabel('资源 ID'));
    expect(auditLogs).toContain('formatTime(row.createdAt)');
    expect(auditLogs).toContain('row.displayName');
    expect(auditLogs).toContain('prop="action"');
    expect(auditLogs).toContain('prop="traceId"');
    expect(auditLogs).toContain('查看 JSON');
  });

  it('PlatformContentPanel：编码+名称/标题合并，授权记录 ID 并入辅助信息', () => {
    // 平台学科字典：编码 + 名称合并
    expect(platformContent).toContain('<strong class="app-table-title-cell" :title="row.name">{{ row.name }}</strong>');
    expect(platformContent).toContain('<span>编码 {{ row.code }}</span>');
    expect(platformContent).not.toMatch(tableColumnLabel('编码'));
    // 平台教材目录：编码 + 标题合并为同一身份单元格（课件表的标题列按规格单独保留，不在此合并）
    expect(platformContent).toContain('<strong class="app-table-title-cell" :title="row.title">{{ row.title }}</strong>');
    expect(platformContent).toContain('<span>编码 {{ row.code }}</span>');
    // 授权弹窗：内部记录 ID 并入学校单元格的辅助信息，不再单独占列
    expect(platformContent).toContain('<strong class="app-table-title-cell" :title="row.schoolId">{{ row.schoolId }}</strong>');
    expect(platformContent).toContain('<span>记录 {{ row.id }}</span>');
    expect(platformContent).not.toMatch(tableColumnLabel('记录 id'));
  });
});

describe('校管列表信息密度收敛：指定冗余与开发口径不存在', () => {
  it('5 个列表页删除当前页冗余计数，状态以行内标签与筛选表达', () => {
    for (const source of [students, subjects, classes, teachers, schools]) {
      expect(source).not.toContain('当前页');
    }
  });

  it('删除「统计口径为当前页」开发口径注释', () => {
    for (const source of Object.values(allFiles)) {
      expect(source).not.toContain('统计口径为当前页');
    }
  });

  it('AuditLogs 的 JSON 详情不被固定高度截断', () => {
    expect(auditLogs).toContain('.audit-json');
    expect(auditLogs).not.toContain('max-height');
    expect(auditLogs).not.toContain('height:');
  });

  it('PlatformContentPanel 不新增 sticky 页头（保持在 sticky 收敛边界外）', () => {
    expect(platformContent).not.toContain('sticky-page-header');
    expect(platformContent).not.toMatch(/sticky-page-head(?!er)/);
  });
});

describe('校管列表信息密度收敛：关键操作保留', () => {
  it('Students 保留治理主操作：新增 / 编辑 / 重置密码 / 启停 / 导入', () => {
    expect(students).toContain('openCreateDialog');
    expect(students).toContain('openEditDialog');
    expect(students).toContain('openResetDialog');
    expect(students).toContain('toggleStatus');
    expect(students).toContain('openImportDialog');
  });

  it('Subjects 保留：新增 / 编辑 / 启停 / 从平台启用', () => {
    expect(subjects).toContain('openCreateDialog');
    expect(subjects).toContain('openEditDialog');
    expect(subjects).toContain('toggleStatus');
    expect(subjects).toContain('openPlatformDialog');
  });

  it('Classes 保留：编辑 / 归档恢复 / 删除', () => {
    expect(classes).toContain('openEditDialog');
    expect(classes).toContain('toggleStatus');
    expect(classes).toContain('remove(row.id)');
  });

  it('Schools 保留：开通学校 / 启停', () => {
    expect(schools).toContain('openCreate');
    expect(schools).toContain('toggleStatus');
  });

  it('Teachers 保留：新增 / 编辑 / 启停', () => {
    expect(teachers).toContain('openCreateDialog');
    expect(teachers).toContain('openEditDialog');
    expect(teachers).toContain('toggleStatus');
  });

  it('AuditLogs 保留：刷新 / 查看 JSON 详情', () => {
    expect(auditLogs).toContain('loadLogs');
    expect(auditLogs).toContain('查看 JSON');
  });

  it('PlatformContentPanel 保留课件治理操作：编辑 / 预览 / 发布 / 授权 / 撤销', () => {
    expect(platformContent).toContain('onEdit');
    expect(platformContent).toContain('onPreview');
    expect(platformContent).toContain('onPublish');
    expect(platformContent).toContain('onOpenGrant');
    // 撤销 = 下架 / 取消授权
    expect(platformContent).toContain('onUnpublish');
    expect(platformContent).toContain('onRevoke');
  });
});

describe('校管 R3 列规格：列宽下限、固定首列与标题折行', () => {
  it('含真实操作列的 9 张表均固定首个非 selection 列', () => {
    const firstFixedColumns: Record<string, string[]> = {
      'Subjects.vue': ['<el-table-column prop="name" label="学科" min-width="280" sortable="custom" fixed>'],
      'Teachers.vue': ['<el-table-column prop="displayName" label="教师" min-width="280" sortable="custom" fixed>'],
      'Schools.vue': ['<el-table-column label="学校" min-width="280" sortable="custom" prop="name" fixed>'],
      'Students.vue': ['<el-table-column prop="displayName" label="学生" min-width="280" sortable="custom" fixed>'],
      'Classes.vue': ['<el-table-column prop="name" label="班级" min-width="280" sortable="custom" fixed>'],
      'PlatformContentPanel.vue': [
        '<el-table-column label="学科" min-width="280" sortable="custom" prop="name" fixed>',
        '<el-table-column label="教材" min-width="280" sortable="custom" prop="title" fixed>',
        '<el-table-column prop="title" label="标题" min-width="280" sortable="custom" fixed>',
        '<el-table-column label="授权学校" min-width="280" sortable="custom" prop="schoolId" fixed>',
      ],
    };
    for (const [file, columns] of Object.entries(firstFixedColumns)) {
      const source = allFiles[file]!;
      for (const column of columns) {
        expect(source, file).toContain(column);
      }
    }
  });

  it('名称/标题/任务类列统一 min-width=280', () => {
    const titleColumns: Record<string, string[]> = {
      'Subjects.vue': ['<el-table-column prop="name" label="学科" min-width="280" sortable="custom" fixed>'],
      'Teachers.vue': ['<el-table-column prop="displayName" label="教师" min-width="280" sortable="custom" fixed>'],
      'Schools.vue': ['<el-table-column label="学校" min-width="280" sortable="custom" prop="name" fixed>'],
      'Students.vue': [
        '<el-table-column prop="displayName" label="学生" min-width="280" sortable="custom" fixed>',
        '<el-table-column label="班级" min-width="280">',
      ],
      'Classes.vue': [
        '<el-table-column prop="name" label="班级" min-width="280" sortable="custom" fixed>',
        '<el-table-column label="教师" min-width="280">',
      ],
      'AuditLogs.vue': [
        '<el-table-column label="操作者" min-width="280">',
        '<el-table-column label="资源" min-width="280">',
      ],
      'PlatformContentPanel.vue': [
        '<el-table-column label="学科" min-width="280" sortable="custom" prop="name" fixed>',
        '<el-table-column label="教材" min-width="280" sortable="custom" prop="title" fixed>',
        '<el-table-column prop="title" label="标题" min-width="280" sortable="custom" fixed>',
        '<el-table-column prop="title" label="小节" min-width="280" sortable="custom">',
        '<el-table-column label="授权学校" min-width="280" sortable="custom" prop="schoolId" fixed>',
      ],
    };
    for (const [file, columns] of Object.entries(titleColumns)) {
      const source = allFiles[file]!;
      for (const column of columns) {
        expect(source, file).toContain(column);
      }
    }
  });

  it('状态列统一 min-width=140，不再保留旧宽度', () => {
    expect((subjects.match(/<el-table-column label="状态" min-width="140">/g) ?? [])).toHaveLength(1);
    expect((teachers.match(/<el-table-column label="状态" min-width="140">/g) ?? [])).toHaveLength(1);
    expect((schools.match(/<el-table-column label="状态" min-width="140">/g) ?? [])).toHaveLength(1);
    expect((students.match(/<el-table-column label="状态" min-width="140">/g) ?? [])).toHaveLength(1);
    expect((classes.match(/<el-table-column label="状态" min-width="140">/g) ?? [])).toHaveLength(1);
    expect((platformContent.match(/<el-table-column label="状态" min-width="140">/g) ?? [])).toHaveLength(2);
    for (const [file, source] of Object.entries(allFiles)) {
      expect(source, file).not.toMatch(/<el-table-column[^>]*label="状态"[^>]*width="(?:100|104|110|120|160)"/);
    }
  });

  it('其它辅助列统一 min-width=160', () => {
    const supportColumns: Record<string, string[]> = {
      'Subjects.vue': [
        '<el-table-column label="来源" min-width="160">',
        '<el-table-column prop="assignmentCount" label="班级指派" min-width="160" />',
      ],
      'Teachers.vue': ['<el-table-column prop="classCount" label="关联班级" min-width="160" />'],
      'Schools.vue': [
        '<el-table-column prop="adminUsername" label="首位校管" min-width="160">',
        '<el-table-column label="创建时间" min-width="160">',
      ],
      'Students.vue': [
        '<el-table-column prop="row" label="行号" min-width="160" />',
        '<el-table-column prop="reason" label="失败原因" min-width="160" />',
      ],
      'Classes.vue': [
        '<el-table-column prop="studentCount" label="学生" min-width="160" />',
        '<el-table-column label="角色" min-width="160">',
      ],
      'AuditLogs.vue': [
        '<el-table-column label="时间" min-width="160">',
        '<el-table-column label="详情" min-width="160">',
        '<el-table-column prop="traceId" label="Trace" min-width="160" show-overflow-tooltip />',
      ],
      'PlatformContentPanel.vue': [
        '<el-table-column label="小节数" min-width="160">',
        '<el-table-column prop="sortOrder" label="次序" min-width="160" sortable="custom" />',
        '<el-table-column label="叶子" min-width="160">',
      ],
    };
    for (const [file, columns] of Object.entries(supportColumns)) {
      const source = allFiles[file]!;
      for (const column of columns) {
        expect(source, file).toContain(column);
      }
    }
  });

  it('名称/标题类单元格均带两行省略类与 title 全文', () => {
    const titleCells: Record<string, string[]> = {
      'Subjects.vue': ['<strong class="app-table-title-cell" :title="row.name">{{ row.name }}</strong>'],
      'Teachers.vue': ['<strong class="app-table-title-cell" :title="row.displayName">{{ row.displayName }}</strong>'],
      'Schools.vue': ['<strong class="app-table-title-cell" :title="row.name">{{ row.name }}</strong>'],
      'Students.vue': [
        '<strong class="app-table-title-cell" :title="row.displayName">{{ row.displayName }}</strong>',
        `<strong class="app-table-title-cell" :title="row.className || '未分配'">{{ row.className || '未分配' }}</strong>`,
      ],
      'Classes.vue': [
        '<strong class="app-table-title-cell" :title="row.name">{{ row.name }}</strong>',
        '<span class="app-table-title-cell" :title="t.teacherName">{{ t.teacherName }}</span>',
      ],
      'AuditLogs.vue': [
        `<strong class="app-table-title-cell" :title="row.displayName || '—'">{{ row.displayName || '—' }}</strong>`,
        `<strong class="app-table-title-cell" :title="row.resourceType || '—'">{{ row.resourceType || '—' }}</strong>`,
      ],
      'PlatformContentPanel.vue': [
        '<strong class="app-table-title-cell" :title="row.name">{{ row.name }}</strong>',
        '<strong class="app-table-title-cell" :title="row.title">{{ row.title }}</strong>',
        '<span class="app-table-title-cell" :title="row.title">{{ row.title }}</span>',
        '<span class="app-table-title-cell" :title="row.heading">{{ row.heading }}</span>',
        '<strong class="app-table-title-cell" :title="row.schoolId">{{ row.schoolId }}</strong>',
      ],
    };
    for (const [file, cells] of Object.entries(titleCells)) {
      const source = allFiles[file]!;
      for (const cell of cells) {
        expect(source, file).toContain(cell);
      }
    }
  });
});

describe('校管 R3 真实操作列：manifest 宽度、左对齐与按钮单行', () => {
  const operationColumns: Record<string, string[]> = {
    'Subjects.vue': ['<el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.adminSubjects" align="left" fixed="right">'],
    'Teachers.vue': ['<el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.adminTeachers" align="left" fixed="right">'],
    'Schools.vue': ['<el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.adminSchools" align="left" fixed="right">'],
    'Students.vue': ['<el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.adminStudents" align="left" fixed="right">'],
    'Classes.vue': ['<el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.adminClasses" align="left" fixed="right">'],
    'PlatformContentPanel.vue': [
      '<el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.platformSubjects" align="left" fixed="right">',
      '<el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.platformTextbooks" align="left" fixed="right">',
      '<el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.platformCourses" align="left" fixed="right">',
      '<el-table-column label="操作" :width="ACTION_COLUMN_WIDTHS.platformCredits" align="left" fixed="right">',
    ],
  };

  it('9 个真实操作列绑定 manifest 且统一 align=left / fixed=right', () => {
    for (const [file, expected] of Object.entries(operationColumns)) {
      const source = allFiles[file]!;
      expect(source.match(/<el-table-column[^>]*label="操作"[^>]*>/g) ?? [], file).toEqual(expected);
    }
  });

  it('每个真实操作列均使用 AppActionCell 包裹按钮，且无右对齐', () => {
    for (const [file, expected] of Object.entries(operationColumns)) {
      const source = allFiles[file]!;
      const expectedCount = file === 'Classes.vue' ? expected.length + 1 : expected.length;
      expect((source.match(/<AppActionCell\b/g) ?? []).length, file).toBe(expectedCount);
      expect(source, file).not.toMatch(/\btype="(warning|success)"/);
    }
    for (const [file, source] of Object.entries(allFiles)) {
      expect(source, file).not.toContain('align="right"');
    }
    for (const file of ['Subjects.vue', 'Teachers.vue', 'Students.vue', 'Schools.vue', 'Classes.vue']) {
      const source = allFiles[file]!;
      expect(source, file).toContain("row.status === 'ACTIVE'");
      expect(source, file).toContain('v-if="row.status === \'ACTIVE\'" link type="danger"');
      expect(source, file).toContain('v-else link type="primary"');
    }
  });

  it('AuditLogs 操作列是纯数据列，保持 width=160 且不套固定/对齐', () => {
    expect(auditLogs).toContain('<el-table-column prop="action" label="操作" width="160" />');
    expect(auditLogs).not.toMatch(/<el-table-column prop="action"[^>]*fixed/);
    expect(auditLogs).not.toMatch(/<el-table-column prop="action"[^>]*align=/);
  });
});

describe('校管 R3 筛选区：沿用共享弹性类且不写页面级固定宽度', () => {
  it('六个筛选页继续使用 app-search-field / app-filter-field', () => {
    const filterPages = [subjects, teachers, schools, students, classes, auditLogs];
    for (const source of filterPages) {
      expect(source).toMatch(/class="app-search-field"|class="app-filter-field(?:--md|--wide)?"/);
      expect(source).not.toMatch(/\.toolbar-card\s*\{[^}]*box-shadow/s);
      expect(source).not.toMatch(/width:\s*(?:140|220|260)px/);
    }
  });
});
