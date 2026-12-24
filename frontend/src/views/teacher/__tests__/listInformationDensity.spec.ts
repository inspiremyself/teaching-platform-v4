import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * 源码契约测试：教师侧列表/表格单项信息密度收敛。
 *
 * 覆盖技术方案 §6（18 张 el-table）与 §7（7 个自定义重复项）中落在本批白名单的
 * 12 个文件，断言：
 *   1. 12 个文件均存在且有变更证据（新标记出现 / 冗余标记消失）；
 *   2. 指定的开发口径、重复字段、内部 ID、占位说明不存在；
 *   3. 关键字段、排序、筛选、主操作、治理/审计/风险/详情证据保留；
 *   4. 题干/解析/答案/图片/评语等详情证据未被截断。
 *
 * 仅做源码静态断言，不挂载组件，不改 API / 路由 / 权限 / schema。
 */
const read = (relative: string) => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');

const FILES = {
  homework: '../components/HomeworkListPanel.vue',
  exam: '../components/ExamListPanel.vue',
  lab: '../components/LabListPanel.vue',
  participation: '../components/ParticipationPanel.vue',
  contentBrowse: '../components/ContentBrowsePanel.vue',
  questions: '../Questions.vue',
  overview: '../LabSubmissionOverview.vue',
  batch: '../LabBlankRegradeBatch.vue',
  regrade: '../LabBlankRegrade.vue',
  materials: '../Materials.vue',
  studentSubmissions: '../StudentLabSubmissions.vue',
  answersWall: '../LabItemAnswersWall.vue',
} as const;

type FileKey = keyof typeof FILES;

const src = (key: FileKey) => read(FILES[key]);

const count = (text: string, needle: string | RegExp) =>
  typeof needle === 'string' ? text.split(needle).length - 1 : (text.match(needle) ?? []).length;

describe('教师侧列表/表格单项信息密度收敛（12 个白名单文件）', () => {
  const expectColumnsInOrder = (s: string, labels: string[]) => {
    const positions = labels.map(label => s.indexOf(`label="${label}"`));
    expect(positions.every((position, index) => position >= 0 && (index === 0 || position > positions[index - 1]))).toBe(true);
  };
  const expectFourColumns = (s: string) => expectColumnsInOrder(s, ['任务', '状态', '进度', '操作']);
  const taskCell = (s: string) => {
    const start = s.indexOf('label="任务"');
    const end = s.indexOf('label="状态"', start);
    return end > start ? s.slice(start, end) : '';
  };

  it('12 个白名单文件全部存在且非空', () => {
    (Object.keys(FILES) as FileKey[]).forEach((key) => {
      expect(src(key).length).toBeGreaterThan(0);
    });
  });

  describe('三域 ListPanel（作业 / 考试 / 实验）', () => {
    it('HomeworkListPanel：任务格单行，说明限 1 行，主操作保留', () => {
      const s = src('homework');
      // 变更证据：重复的「任务节奏」列与任务格第二行 meta 已删除
      expect(s).not.toContain('label="任务节奏"');
      expect(s).not.toContain('<span>状态</span><strong>{{ row.statusLabel }}</strong>');
      expect(taskCell(s)).not.toContain('workbench-cell__meta');
      // 四列统一：任务 / 状态 / 进度 / 操作
      expectFourColumns(s);
      // 说明最多 1 行
      expect(s).toContain('-webkit-line-clamp: 1');
      // 关键字段保留：标题 / 状态 / 提交指标
      expect(s).toContain('<AppStatusTag');
      expect(s).toContain('submissionCount');
      expect(s).toContain("提交 {{ row.submissionCount ?? '—' }} · 批改 {{ row.raw.gradedCount ?? '—' }}/{{ row.raw.pendingCount ?? '—' }}");
      expect(s).not.toContain('label="提交概览"');
      expect(s).not.toContain('暂无统计');
      // 主操作保留且左对齐、按钮单行
      expect(s).toContain('workbench.actionsOf(row)');
      expect(s).toContain('<AppActionCell>');
      expect(s).not.toContain('workbench-actions');
      expect(s).toContain('align="left" fixed="right"');
      // 真实数据链路保留
      expect(s).toContain(':data="p.rows.value"');
      // 列表一键复制：行级 loading 绑定策略 copy 动作
      expect(s).toContain(`:loading="item.key === 'copy' && copyingId === row.id"`);
      const composable = read('../../../composables/useHomeworks.ts');
      expect(composable).toContain('await copyHomework(row.id)');
      expect(composable).toContain("ElMessage.success('已复制为草稿')");
      expect(composable).toContain('await fetchHomeworks()');
      expect(composable).toContain('await openEditDialog(target)');
      expect(read('../../../api/homeworks.ts')).toContain('`/teacher/homeworks/${id}/copy`');
    });

    it('ExamListPanel：任务格单行，移除失效 import，主操作保留', () => {
      const s = src('exam');
      // 变更证据：重复「任务节奏」列与任务格第二行 meta 删除，冗余时长与题数不再占行
      expect(s).not.toContain('label="任务节奏"');
      expect(s).not.toContain('{{ row.raw.durationMinutes }} 分钟');
      expect(taskCell(s)).not.toContain('workbench-cell__meta');
      expectFourColumns(s);
      // 失效的 formatDateTime import 已清理
      expect(s).not.toContain("import { formatDateTime } from '@/utils/format';");
      // 说明最多 1 行
      expect(s).toContain('-webkit-line-clamp: 1');
      // 关键字段保留：状态（D7：共享 AppStatusTag，不再自绘 StatusPill）/ 真实进度文案
      expect(s).toContain('<AppStatusTag');
      expect(s).toContain('progressText(row)');
      expect(s).toContain('答卷 ${count} · 可批改');
      expect(s).toContain('答卷 ${count} · 待提交');
      expect(s).toContain('答卷 ${count} · 已关闭');
      expect(s).not.toContain('submissionHint(row.raw)');
      // 主操作保留：新建考试 + 发布/结果
      expect(s).toContain('<ActionButton label="新建考试"');
      expect(s).toContain('workbench.actionsOf(row)');
      expect(s).toContain('align="left" fixed="right"');
      expect(s).toContain(':data="p.rows.value"');
      // 列表一键复制：行级 loading 绑定策略 copy 动作
      expect(s).toContain(`:loading="item.key === 'copy' && copyingId === row.id"`);
      const composable = read('../../../composables/useExamList.ts');
      expect(composable).toContain('await copyExam(row.id)');
      expect(composable).toContain("ElMessage.success('已复制为草稿')");
      expect(composable).toContain('await fetchExams()');
      expect(composable).toContain('await openEditDialog(target)');
      expect(read('../../../api/exams.ts')).toContain('`/exams/${id}/copy`');
    });

    it('LabListPanel：任务格单行，题数留在进度列，操作左对齐', () => {
      const s = src('lab');
      // 变更证据：占位文案、重复「任务节奏」列与任务格第二行 meta 删除
      expect(s).not.toContain('实验暂不统计');
      expect(s).not.toContain('label="任务节奏"');
      expect(taskCell(s)).not.toContain('workbench-cell__meta');
      // 四列统一：任务 / 状态 / 进度 / 操作
      expectFourColumns(s);
      // 进度列只保留题数单行主指标
      expect(s).toContain('{{ row.itemCount ?? 0 }} 题');
      expect(s).not.toContain('updatedLabel(row.raw)');
      // 关键字段保留：标题 / 状态（D7：共享 AppStatusTag，不再自绘 StatusPill）
      expect(s).toContain('<AppStatusTag');
      // 主操作左对齐
      expect(s).toContain('goBlankRegrade');
      expect(s).toContain('align="left" fixed="right"');
      expect(s).toContain(':data="p.rows.value"');
      // 列表一键复制：旧弹窗复制入口已移除，列表行级 loading 绑定 copy 动作
      expect(s).not.toContain('从已有实验复制');
      expect(s).not.toContain('lab-copy-preview');
      expect(s).toContain(`:loading="item.key === 'copy' && copyingId === row.id"`);
      const composable = read('../../../composables/useLabs.ts');
      expect(composable).not.toContain('createMode');
      expect(composable).not.toContain('sourceLabId');
      expect(composable).toContain('await copyTeacherLab(row.id, {');
      expect(composable).toContain("ElMessage.success('已复制为草稿')");
      expect(composable).toContain('await fetchData()');
      expect(composable).toContain('openEditDialog(target)');
    });
  });

  describe('题库与资料（Questions / Materials）', () => {
    it('Questions：资产格与题干格单行，解析不再占行，健康与主操作保留', () => {
      const s = src('questions');
      // 开发口径删除
      expect(s).not.toContain('高密度教师视图');
      expect(s).not.toContain('保留真实新增/编辑/删除链路');
      expect(s).not.toContain('页面内真实复用 QuestionConfigList');
      // 变更证据：资产格只留 code + 题型，解析行删除
      expect(s).not.toContain('question-row__identity-tags');
      expect(s).not.toContain('question-row__analysis');
      expect(s).toContain('question-chip--type');
      expect(s).toContain(':title="`${row.code} · ${getSourceLabel(row.sourceType)} · 难度 ${getDifficultyLabel(row.difficulty)}`"');
      expect(s).not.toContain('summarizeText');
      expect(s).not.toContain('解析摘要');
      // 健康列单点表达
      expect(s).not.toContain("{{ row.analysisText?.trim() ? '含解析' : '缺解析' }}");
      expect(s).toContain('getHealthStatus');
      // 题干单行省略，全文由 title 提供
      expectColumnsInOrder(s, ['资产标识', '题干内容', '校验状态', '操作']);
      expect(s).toContain('text-overflow: ellipsis');
      expect(s).not.toContain('label="来源"');
      expect(s).not.toContain('label="校验指标"');
      // 列宽与操作列规格
      expect(s).toContain('label="资产标识" min-width="280" fixed sortable="custom"');
      expect(s).toContain('label="校验状态" min-width="140"');
      expect(s).toContain('label="操作" :width="ACTION_COLUMN_WIDTHS.questions" align="left" fixed="right"');
      expect(s).toContain('<AppActionCell>');
      // 主操作保留：编辑 / 复制 / 删除
      expect(s).toContain('openEditDialog(row)');
      expect(s).toContain('copyCode');
      expect(s).toContain('remove(row.id)');
      // 操作列删除文案统一「删除」；title 保留为门禁识别标签
      expect(s).toContain('title="删除题目" @click="remove(row.id)">删除</el-button>');
      // 筛选区对齐全站 .toolbar-row + 快捷视图横向 chip
      expect(s).toContain('<div class="toolbar-row">');
      expect(s).toContain('class="toolbar-search app-search-field"');
      expect(count(s, 'class="app-filter-field"')).toBe(3);
      expect(s).toContain('.question-console__quick-tags {\n  display: flex;\n  margin-top: var(--space-3);');
      expect(s).toContain('.question-console__quick-tag-list {\n  display: flex;\n  flex-wrap: nowrap;');
      expect(s).not.toContain('question-console__summary-chip');
      expect(s).not.toContain('未启用附加筛选');
      // 关键字段保留：题型 / 难度
      expect(s).toContain('getTypeLabel');
      expect(s).toContain('getDifficultyLabel');
    });

    it('Materials：删除上传者 ID，可见性只出现一次，说明限 1 行，操作左对齐', () => {
      const s = src('materials');
      // 上传者 ID 删除
      expect(s).not.toContain('上传者 #');
      // 可见性只出现一次（行内 chip，不再独立成块）
      expect(s).not.toContain('class="material-row__visibility"');
      expect(count(s, 'visibilityLabel(row.visibility)')).toBe(1);
      // 表头与行共用列模板 token，说明限 1 行
      expect(s).toContain('--app-list-columns: var(--list-columns-materials-teacher);');
      expect(s).toContain('class="app-list-head" role="row"');
      expect(s).toContain('-webkit-line-clamp: 1');
      // 关键字段保留：标题 / 类别 / 文件名 / 可见性
      expect(s).toContain('categoryLabel(row.category)');
      expect(s).toContain('row.fileName');
      expect(s).toContain('visibilityLabel(row.visibility)');
      // 主操作保留且按钮单行左对齐
      expect(s).toContain('下载');
      expect(s).toContain('编辑资料信息');
      expect(s).toContain('删除');
      expect(s).toContain('class="material-row__actions app-action-cell"');
      expect(s).toContain('class="app-table-title-cell" :title="row.title"');
      // 筛选控件使用共享比例类，卡片无重复阴影
      expect(s).toContain('class="toolbar-search app-search-field"');
      expect(count(s, 'class="app-filter-field"')).toBe(3);
      expect(s).not.toContain('box-shadow: var(--shadow-lg)');
      expect(s).not.toContain('flex: 0 0 260px');
    });
  });

  describe('实验提交与答题墙（StudentLabSubmissions / LabItemAnswersWall）', () => {
    it('StudentLabSubmissions：首行身份+状态+总分+报告入口，次行提交时间，状态不复制', () => {
      const s = src('studentSubmissions');
      // 变更证据：两行结构
      expect(s).toContain('submission-row__head');
      expect(s).toContain('submission-row__sub');
      expect(s).not.toContain('submission-row__meta');
      // 首行：实验 + 班级 + 状态 + 总分 + 报告入口
      expect(s).toContain('row.labTitle');
      expect(s).toContain("row.className || '未标注班级'");
      expect(s).toContain('statusLabel(row.submitStatus)');
      expect(s).toContain('总分 {{ row.totalScore ?? \'-\' }}');
      expect(s).toContain('查看报告');
      // 次行：提交时间
      expect(s).toContain('formatDateTime(row.submitStatus, row.submittedAt)');
      // 状态不复制：模板中 AppStatusTag 只出现一次
      expect(count(s, /<AppStatusTag/g)).toBe(1);
      // 吸顶头保留
      expect(s).toContain('class="sticky-page-head sticky-page-header"');
    });

    it('LabItemAnswersWall：头行合并身份/状态/得分，答案正文/图片/评语完整展示不截断', () => {
      const s = src('answersWall');
      // 变更证据：头行合并
      expect(s).toContain('answers-wall-card__identity');
      expect(s).toContain('.answers-wall-card__meta');
      // 答案正文不截断
      expect(s).not.toContain('-webkit-line-clamp');
      expect(s).toContain('white-space: pre-wrap;');
      // 关键证据保留：学生身份 / 状态 / 得分 / 答案 / 图片 / 评语
      expect(s).toContain('entry.studentName');
      expect(s).toContain('entry.studentNo');
      expect(s).toContain('statusLabel');
      expect(s).toContain('得分 {{ entry.score }}');
      expect(s).toContain('LabAnswerImageGallery');
      expect(s).toContain('教师评语');
      expect(s).toContain('entry.teacherComment');
    });
  });

  describe('实验重判相关表格（Overview / Batch / Regrade）', () => {
    it('LabSubmissionOverview：合并行为列，题项矩阵与风险证据、批改操作保留', () => {
      const s = src('overview');
      // 变更证据：时长 / 粘贴合并为作答行为列
      expect(s).toContain('作答行为');
      expect(s).not.toContain('label="时长"');
      expect(s).not.toContain('label="粘贴"');
      // 行为证据全部保留
      expect(s).toContain('formatTotalDuration(student.behavior)');
      expect(s).toContain('student.behavior.pasteCount');
      expect(s).toContain('student.behavior.pastedChars');
      // 题项动态矩阵保留
      expect(s).toContain('第${item.stepNo}题');
      expect(s).toContain('已答');
      expect(s).toContain('未答');
      // 风险证据保留
      expect(s).toContain('风险');
      // 批改主操作保留（工作区跳转 / 实验报告）
      expect(s).toContain('批改操作');
      expect(s).toContain('批改报告');
      expect(s).toContain('实验报告');
      // 与现有契约对齐的标记保留
      expect(s).toContain('overview-matrix__action-head');
      expect(s).toContain('student.submissionId != null');
    });

    it('LabBlankRegradeBatch：压缩说明与重复标签，缩窄操作列，重判链路保留', () => {
      const s = src('batch');
      // 变更证据：压缩头部说明，题项单元格去重复「题项」标签
      expect(s).not.toContain('独立批量界面集中展示');
      expect(s).toContain('第{{ scope.row.stepNo }}题 · ');
      expect(s).not.toContain('题项 {{ scope.row.stepNo }} / ');
      // 操作列按 3 按钮分档并左对齐，首列固定
      expect(s).toContain('label="操作" :width="ACTION_COLUMN_WIDTHS.labBlankRegradeBatch" align="left" fixed="right"');
      expect(s).toContain('label="题项" min-width="280" fixed sortable="custom"');
      expect(s).toContain('<AppActionCell>');
      // 关键证据与操作保留：答案分布 / 可接受答案 / 详情 / 刷新 / 重判
      expect(s).toContain('答案分布');
      expect(s).toContain('可接受答案');
      expect(s).toContain('详情');
      expect(s).toContain('刷新');
      expect(s).toContain('重判');
      // 吸顶头保留
      expect(s).toContain('class="sticky-page-head sticky-page-header"');
    });

    it('LabBlankRegrade：合并重复身份、移除内部 ID，答案不截断，重判链路保留', () => {
      const s = src('regrade');
      // 变更证据：侧边栏重复题号合并，内部 ID 删除
      expect(s).not.toContain('题项 {{ item.stepNo }}');
      expect(s).not.toContain('ID #{{ item.id }}');
      // 答案不截断：移除 show-overflow-tooltip
      expect(s).not.toContain('show-overflow-tooltip');
      // 关键列保留：勾选 / 学生答案 / 归一化答案 / 人数 / 当前判对
      expect(s).toContain('type="selection"');
      expect(s).toContain('label="学生答案"');
      expect(s).toContain('label="归一化答案"');
      expect(s).toContain('label="人数"');
      expect(s).toContain('当前判对');
      // 重判操作保留：刷新分布 / 保存可接受答案触发重判 / 批量总览
      expect(s).toContain('刷新');
      expect(s).toContain('保存可接受答案');
      expect(s).toContain('批量重判总览');
      // 吸顶头保留
      expect(s).toContain('class="sticky-page-head sticky-page-header"');
    });
  });

  describe('参与与内容浏览（ParticipationPanel / ContentBrowsePanel）', () => {
    it('ParticipationPanel：合并重复身份表达，参与与完成事实、查看名单操作保留', () => {
      const s = src('participation');
      // 变更证据：学号 + 姓名合并为单一学生列
      expect(s).toContain('participation-student-cell');
      expect(s).not.toContain('label="学号"');
      expect(s).not.toContain('label="姓名"');
      // 参与与完成事实均保留
      expect(s).toContain('参与状态');
      expect(s).toContain('完成情况');
      expect(s).toContain('未开始');
      expect(s).toContain('已参与');
      // 过程指标保留
      expect(s).toContain('participationRate');
      expect(s).toContain('completionRate');
      // 主操作可达：查看名单左对齐、按钮单行
      expect(s).toContain('查看名单');
      expect(s).toContain('label="操作" :width="ACTION_COLUMN_WIDTHS.participation" align="left" fixed="right"');
      expect(s).toContain('<AppActionCell>');
      // 空态保留
      expect(s).toContain("emptyDescription('noData', '活动数据')");
    });

    it('ContentBrowsePanel：内部 ID 并入辅助信息，副标题限 1 行，操作右对齐', () => {
      const s = src('contentBrowse');
      // 变更证据：目标 ID / 小节 ID 不再单独占列，并入布置目标
      expect(s).not.toContain('label="目标 ID"');
      expect(s).not.toContain('label="小节 ID"');
      expect(s).toContain('label="布置目标"');
      expect(s).toContain('scope.row.targetId');
      // 卡片区副标题最多 1 行
      expect(s).toContain('-webkit-line-clamp: 1');
      // 操作按钮单行左对齐
      expect(s).toContain('class="teacher-content__actions app-action-cell"');
      expect(s).not.toContain('.filter-toolbar__item {\n  width: 200px;\n}');
      // 关键操作保留：查看小节 / 布置
      expect(s).toContain('查看小节');
      expect(s).toContain('布置');
      // 筛选工具栏契约保留（不破坏现有一致性门禁）
      expect(s).toContain('await onSearch()');
      expect(s).not.toContain('>筛选<');
    });
  });

  describe('R3 列宽与操作列规格（D1/D2/D4/D5）', () => {
    it('三张 ListPanel 按列存在性应用像素下限、首尾固定与按钮数分档', () => {
      (['homework', 'exam', 'lab'] as const).forEach((key) => {
        const s = src(key);
        expect(s).toContain('label="任务" min-width="280" fixed sortable="custom"');
        expect(s).toContain('workbench-cell__title app-table-title-cell');
        expect(s).toContain('label="状态" min-width="140"');
        expect(s).toContain('label="进度" min-width="200"');
        expect(s).toContain('label="操作" :width="ACTION_COLUMN_WIDTHS.' + (key === 'lab' ? 'labList' : key + 'List') + '" align="left" fixed="right"');
        expect(s).toContain('<AppActionCell>');
        expect(s).not.toContain('workbench-actions');
        expect(s).not.toContain('min-width="340"');
        expect(s).not.toContain('align="right"');
      });
    });

    it('实验总览与批量批改表套用首列固定和按钮数分档', () => {
      const overview = src('overview');
      expect(overview).toContain('label="学生" min-width="280" fixed sortable="custom"');
      expect(overview).toContain('label="提交状态" min-width="140"');
      expect(overview).toContain('label="风险" min-width="140"');
      expect(overview).toContain('label="批改操作" :width="ACTION_COLUMN_WIDTHS.labSubmissionOverview" align="left" fixed="right"');
      expect(overview).toContain('<AppActionCell>');
      expect(overview).not.toContain('workbench-actions');

      const report = read('../LabReportBatchGrade.vue');
      expect(report).toContain('label="题项" min-width="280" fixed');
      expect(report).toContain('label="操作" :width="ACTION_COLUMN_WIDTHS.labReportBatchGrade" align="left" fixed="right"');
      expect(report).toContain('<AppActionCell>');

      const regrade = src('regrade');
      expect(regrade).toContain('label="当前判对" min-width="140"');
    });

    it('进度文案只取真实字段，不引入待批造假或冗余说明', () => {
      const lab = src('lab');
      expect(lab).toContain('{{ row.itemCount ?? 0 }} 题');
      expect(lab).not.toContain('暂无更新时间');

      const homework = src('homework');
      expect(homework).toContain("提交 {{ row.submissionCount ?? '—' }} · 批改 {{ row.raw.gradedCount ?? '—' }}/{{ row.raw.pendingCount ?? '—' }}");
      expect(homework).not.toContain('待批改');

      const exam = src('exam');
      expect(exam).toContain('const progressText = (row: { status: string; submissionCount: number | null }): string =>');
      expect(exam).toContain('formatWindow, workbench, p } = inject(ExamListKey)!;');
      expect(exam).toContain('答卷 ${count} · 可批改');
      expect(exam).not.toContain('已有 ${count} 份提交');
    });
  });
});

describe('问卷列表时间口径与列宽', () => {
  it('创建时间格式化且列宽总和不超过 888px', () => {
    const survey = read('../Surveys.vue');
    expect(survey).toContain('formatDateTime(row.createdAt)');
    expect(survey).not.toContain('prop="createdAt"');
    expect(survey).toContain('label="问卷标题" min-width="240"');
    expect(survey).toContain('label="状态" min-width="100"');
    expect(survey).toContain('label="答卷数" min-width="100"');
    expect(survey).toContain('label="创建时间" min-width="180"');
    expect(survey).toContain('label="操作" :width="ACTION_COLUMN_WIDTHS.surveys" align="left" fixed="right"');
    const library = read('../SurveyQuestionLibrary.vue');
    expect(library).toContain('label="操作" :width="ACTION_COLUMN_WIDTHS.surveyQuestionLibrary" align="left" fixed="right"');
  });

  it('操作列按状态展示编辑、统计概览、查看结果、发布与关闭', () => {
    const survey = read('../Surveys.vue');
    expect(survey).toContain("row.status === SURVEY_STATUS.DRAFT");
    expect(survey).toContain("row.status === SURVEY_STATUS.PUBLISHED");
    expect(survey).toContain('>编辑</el-button>');
    expect(survey).toContain('>统计概览</el-button>');
    expect(survey).toContain('>查看结果</el-button>');
    expect(survey).toContain('>发布</el-button>');
    expect(survey).toContain('@click="publishRow(row.id)"');
    expect(survey).toContain('>关闭</el-button>');
    expect(survey).toContain('/teacher/surveys/${row.id}/edit');
    expect(survey).not.toContain('/edit?mode=view');
    expect(survey).not.toContain('>查看</el-button>');
    expect(survey).not.toContain('逐份查看');
    expect(survey).toContain('const closingId = ref<number | null>(null)');
    expect(survey).toContain('<AppActionCell>');
    expect(survey).not.toContain('survey-list__actions');
    expect(survey).not.toMatch(/\.app-action-cell[^{]*\{[^}]*(gap|margin-left):/);
  });

  it('问卷按钮组使用共享 tight 且无页面局部间距补丁', () => {
    const layout = read('../../../assets/layout.css');
    expect(layout).toContain('.app-action-cell .el-button + .el-button {\n  margin-left: 0;\n}');
    expect(layout).toContain('.app-action-cell--tight {\n  gap: var(--space-1);\n}');

    const library = read('../SurveyQuestionLibrary.vue');
    expect(library).toContain('<AppActionCell>');
    expect(library).not.toMatch(/\.app-action-cell[^{]*\{[^}]*(gap|margin-left):/);

    const editor = read('../SurveyEditor.vue');
    expect(editor).toContain('<AppReadonlyAnchor class="survey-editor__section-anchors">');
    expect(editor).not.toMatch(/\.survey-editor__section-anchors\s*\{[^}]*(gap|margin-left):/);

    const detail = read('../../student/SurveyDetail.vue');
    expect(detail).toContain('<AppReadonlyAnchor class="student-survey-detail-anchors">');
    expect(detail).not.toMatch(/\.student-survey-detail-anchors\s*\{[^}]*(gap|margin-left):/);
  });
});

describe('问卷结果页汇总与逐题子卡', () => {
  it('汇总使用 AppToolbarCard，逐题子卡保留频次表与 CSV', () => {
    const panel = read('../components/survey/SurveyResultsPanel.vue');
    expect(panel).toContain("import AppToolbarCard from '@/components/ui/AppToolbarCard.vue'");
    expect(panel).toContain('<AppToolbarCard class="survey-results-panel__summary">');
    expect(panel).toContain('答卷总数');
    expect(panel).toContain('导出 CSV');
    expect(panel).toContain('downloadCsv');
    expect(panel).toContain('exportSurveyCsv');
    expect(panel).toContain('class="survey-results-panel__question"');
    expect(panel).toContain('v-for="stat in results.questionStats ?? []"');
    expect(panel).toContain('class="survey-results-panel__question-card"');
    expect(panel).toContain('<h3>{{ stat.stem }}</h3>');
    expect(panel).toContain(':data="toFrequencyRows(stat)"');
    expect(panel).toContain(":empty-text=\"emptyDescription('noData', '该题选项统计')\"");
    expect(panel).toContain('<AppSectionCard>');
    expect(panel).toContain('.survey-results-panel__question-card {');
    expect(panel).not.toContain('padding: var(--space-4) 0;');
    expect(panel).not.toContain('border-top: 1px solid var(--color-border-soft);');
    expect(panel).toContain('.survey-results-panel__question {\n  display: flex;\n  flex-direction: column;\n  gap: var(--space-3);\n}');
  });

  it('结果页提供三口径切换且导出跟随 scope', () => {
    const results = read('../SurveyResults.vue');
    expect(results).toContain('SURVEY_RESULT_SCOPE');
    expect(results).toContain('v-model="scope"');
    expect(results).toContain('@change="onScopeChange"');
    expect(results).not.toContain('<el-tabs');
    expect(results).not.toContain('activeTab');
    expect(results).toContain('<SurveyResultsPanel :results="result" :scope="scope" />');
    expect(results).toContain('label="全部答卷" value="ALL"');
    expect(results).toContain('label="有效答卷"');
    expect(results).toContain('value="VALID"');
    expect(results).toContain('label="无效答卷"');
    expect(results).toContain('value="INVALID"');
    expect(results).toContain('请先在编辑器配置核查题');
    expect(results).toContain('var(--color-text-primary)');
    expect(results).toContain(':scope="scope"');
    expect(results).toContain('getSurveyResults(surveyId.value, scope.value)');

    const panel = read('../components/survey/SurveyResultsPanel.vue');
    expect(panel).toContain('scope: SurveyResultScope');
    expect(panel).toContain('SCOPE_LABEL[props.scope]');
    expect(panel).toContain('exportSurveyCsv(props.results.surveyId, props.scope, filename)');
    expect(panel).toContain('link type="primary"');
  });

  it('题项导航改选中切换并合并共享队列组件（Q5）', () => {
    const detail = read('../LabReportDetail.vue');
    expect(detail).toContain('<SubmissionQueue');
    expect(detail).toContain('mode="question"');
    expect(detail).toContain('summary-kind="question"');
    expect(detail).toContain(':show-search="false"');
    expect(detail).toContain('selectedAnswerKey');
    expect(detail).toContain('v-if="selectedAnswerItem"');
    expect(detail).toContain('selectAnswerFromQuery');
    expect(detail).not.toContain('scrollToAnswer');
    expect(detail).not.toContain('data-scroll-anchor');
    expect(detail).not.toContain('sidebar-step-list');

    const blank = read('../LabBlankRegrade.vue');
    expect(blank).toContain('<SubmissionQueue');
    expect(blank).toContain('mode="question"');
    expect(blank).toContain('summary-kind="question"');
    expect(blank).toContain('questionQueueItems');
  });
});

describe('W6 卡片 / 嵌套块 / 状态空态规格', () => {
  it('共享卡片与表头规格由 layout.css 单点供给', () => {
    const layout = read('../../../assets/layout.css');
    expect(layout).toContain('.table-card {\n  padding: 0 var(--space-4) var(--space-2);');
    expect(layout).toMatch(/\.table-card\s*\{[^}]*border-radius: var\(--radius-md\);/);
    expect(layout).toMatch(/\.app-table-card__header\s*\{[^}]*padding: var\(--space-3\) 0;/);
    expect(layout).not.toMatch(/\.app-table-card__header\s*\{[^}]*padding: 14px 16px;/);
    expect(layout).toContain('.app-section-card__body {\n  display: flex;\n  flex-direction: column;\n  gap: var(--space-3);');
  });

  it('AppTableCard 不承载非表格内容：无卡中卡 / 双缩进', () => {
    const dashboard = read('../../student/Dashboard.vue');
    expect(dashboard).not.toContain('<el-card class="student-card"');
    expect(dashboard).toMatch(/\.student-card\s*\{[^}]*display: flex;/);
    expect(dashboard).not.toMatch(/\.student-card\s*\{[^}]*(border:|box-shadow:)/);

    const scores = read('../../student/components/ScoresPanel.vue');
    expect(scores).not.toContain('<el-card class="scores-card"');
    expect(count(scores, '<AppTableCard')).toBe(4);
    expect(scores).toMatch(/\.group-section\s*\{[^}]*gap: var\(--space-3\);/);
    expect(scores).not.toMatch(/\.group-section\s*\{[^}]*(border:|background:|border-radius:|padding:)/);

    const questions = read('../Questions.vue');
    expect(questions).toContain('<template #header>');
    expect(questions).toContain('<AppStatusTag :tone="healthToneOf(row)"');
    expect(questions).not.toContain('question-row__health-dot');
  });

  it('状态 / 空态 / 失败态由共享组件承载且入口可验证', () => {
    const surveys = read('../Surveys.vue');
    expect(surveys.indexOf('<AppEmptyState')).toBeLessThan(surveys.indexOf('<AppTableCard'));
    expect(surveys).toContain('<AppTableCard v-else>');

    const library = read('../SurveyQuestionLibrary.vue');
    expect(library.indexOf('<AppEmptyState')).toBeLessThan(library.indexOf('<AppTableCard'));
    expect(library).toContain('<AppTableCard v-else>');

    const materials = read('../../student/Materials.vue');
    expect(materials).toContain('<AppErrorState v-if="loadError"');
    expect(materials).toContain('@retry="fetchData"');
    expect(materials).toContain('v-loading="loading"');
    expect(materials).toContain(":empty-text=\"emptyDescription('noData', '匹配资料')\"");
  });
});
