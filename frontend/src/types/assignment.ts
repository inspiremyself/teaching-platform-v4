import type { AssignmentTargetType } from './enums';

/** 三域创建/编辑/复制请求共用的布置目标字段。 */
export interface AssignmentTargetFields {
  targetType?: AssignmentTargetType;
  studentIds?: number[];
}
