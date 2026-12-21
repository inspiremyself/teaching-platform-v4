/** 表格操作列宽度的唯一来源：按页面互斥可见按钮文案组合计算。 */
export type ActionLabelVariant = readonly string[];

const CJK = /[\u2E80-\u9FFF\uFF00-\uFFEF]/;

const glyphWidth = (ch: string): number => {
  if (/\s/.test(ch)) return 6;
  return CJK.test(ch) ? 18 : 10;
};

const SOLID_LABELS = new Set(['发布']);
const buttonWidth = (label: string): number =>
  [...label].reduce((sum, ch) => sum + glyphWidth(ch), 0) + (SOLID_LABELS.has(label) ? 32 : 6);

export function actionColumnWidth(variants: readonly ActionLabelVariant[]): number {
  if (!variants.length || variants.some((variant) => !variant.length)) {
    throw new RangeError('action variants required');
  }
  const content = Math.max(...variants.map((variant) =>
    variant.reduce((sum, label) => sum + buttonWidth(label), 0) + (variant.length - 1) * 4,
  ));
  return Math.min(440, Math.max(72, Math.ceil((content + 24) / 8) * 8));
}

export const ACTION_COLUMN_WIDTHS = {
  surveys: actionColumnWidth([['编辑', '统计概览', '查看结果', '复制', '发布'], ['编辑', '统计概览', '查看结果', '复制', '关闭']]),
  questions: actionColumnWidth([['编辑', '复制编码', '删除题目']]),
  labList: actionColumnWidth([['步骤配置', '编辑', '复制', '关闭', '查看结果'], ['步骤配置', '编辑', '复制', '发布', '查看结果']]),
  examList: actionColumnWidth([['编辑', '复制', '发布', '查看结果'], ['复制', '关闭', '查看结果'], ['复制', '查看结果']]),
  homeworkList: actionColumnWidth([['编辑', '复制', '发布', '查看结果'], ['编辑', '复制', '关闭', '查看结果'], ['编辑', '复制', '查看结果']]),
  labReportBatchGrade: actionColumnWidth([['详情', '确认', '采纳参考分']]),
  labBlankRegradeBatch: actionColumnWidth([['详情', '刷新', '重判']]),
  labSubmissionOverview: actionColumnWidth([['批改报告', '实验报告']]),
  surveyQuestionLibrary: actionColumnWidth([['编辑', '删除']]),
  participation: actionColumnWidth([['查看名单']]),
  adminStudents: actionColumnWidth([['编辑', '重置密码', '停用'], ['编辑', '重置密码', '启用']]),
  adminTeachers: actionColumnWidth([['编辑', '停用'], ['编辑', '启用']]),
  adminClasses: actionColumnWidth([['编辑', '归档', '删除'], ['编辑', '恢复', '删除']]),
  adminSubjects: actionColumnWidth([['编辑', '停用'], ['编辑', '启用']]),
  adminSchools: actionColumnWidth([['停用'], ['启用']]),
  platformSubjects: actionColumnWidth([['停用'], ['启用']]),
  platformTextbooks: actionColumnWidth([['小节']]),
  platformCourses: actionColumnWidth([['编辑', '预览', '发布', '更多']]),
  platformCredits: actionColumnWidth([['取消授权']]),
  studentHomeworkList: actionColumnWidth([['查看详情']]),
  studentLabList: actionColumnWidth([['查看结果'], ['继续实验'], ['开始实验']]),
  studentExamList: actionColumnWidth([['开始考试'], ['继续考试'], ['暂不可用'], ['查看结果']]),
  studentMaterials: actionColumnWidth([['下载资料']]),
  studentSurveys: actionColumnWidth([['填写'], ['查看详情']]),
} as const;
