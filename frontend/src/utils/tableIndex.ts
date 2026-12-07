/** 分页列表的行序号：第 N 页从第 (N-1)*pageSize+1 行起算 */
export function indexWithPage(page: number, pageSize: number): (index: number) => number {
  return (index: number): number => (page - 1) * pageSize + index + 1
}

/** 无分页列表的行序号：从 1 起算 */
export function plainIndex(index: number): number {
  return index + 1
}
