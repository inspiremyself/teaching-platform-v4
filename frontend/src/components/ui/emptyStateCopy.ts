/** 空态文案单一来源（2026-12-22 全站规范统一 D6）：四类语义，业务对象名通过 label 注入。 */
export const EMPTY_COPY = {
  loadFailed: { title: '加载失败', description: '数据加载失败，请重试' },
  noData: { description: '暂无数据' },
  noSelection: { description: '请选择左侧记录查看详情' },
  noTodo: { description: '当前没有待办任务' },
} as const;

export type EmptyCopyKey = keyof typeof EMPTY_COPY;

/** 带业务对象名的空态描述，按统一句式生成，避免各页自定义文案分叉。 */
export const emptyDescription = (key: EmptyCopyKey, label?: string): string => {
  const base = EMPTY_COPY[key].description;
  return label ? `${base}：${label}` : base;
};
