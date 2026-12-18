import type { UnifiedQuestionAnswerPayload } from './question-answer';
import type { QuestionItem } from './question';

import type { ActivityStatus, ScoreVisibilityMode, SubmissionStatus } from './enums';
import type { AssignmentTargetFields } from './assignment';

export type { ScoreVisibilityMode };

export type HomeworkStatus = ActivityStatus;

export type HomeworkSubmissionStatus = SubmissionStatus;

/** 复制作业接口返回的副本标识 */
export interface CreatedCopy {
  id: number;
  title: string;
  classId: number;
  status: 'DRAFT';
}

type QuestionOption = { key: string; label: string };

/** 后端可能返回选项数组或 JSON 字符串 */
export type QuestionOptions = string | QuestionOption[];

export interface HomeworkQuestionAnswer {
  id: number;
  homeworkQuestionId: number;
  answerText?: string | null;
  answerJson?: string | null;
  attachmentPath?: string | null;
  score?: number | null;
  autoScore?: number | null;
  suggestedScore?: number | null;
  scoreSource?: string | null;
  judgeDetail?: string | null;
  teacherComment?: string | null;
  acceptedAutoScore?: boolean | null;
}

export interface HomeworkQuestionItem {
  id: number;
  questionId?: number | null;
  sortOrder: number;
  type: string;
  stem: string;
  options?: QuestionOptions | null;
  score: number;
  answer?: HomeworkQuestionAnswer | null;
}

export interface HomeworkListItem {
  id: number;
  title: string;
  description: string;
  classId: number;
  className: string;
  status: HomeworkStatus;
  attachmentPath?: string | null;
  startAt?: string | null;
  dueAt?: string | null;
  scoreVisibilityMode?: ScoreVisibilityMode | null;
  submissionCount?: number;
  submittedCount?: number;
  gradedCount?: number;
  pendingCount?: number;
  submissionStatus?: HomeworkSubmissionStatus | null;
  totalScore?: number | null;
  targetType?: AssignmentTargetFields['targetType'];
  targetCount?: number;
  targetLocked?: boolean;
}

export interface StudentHomeworkDetail {
  id: number;
  title: string;
  description: string;
  classId: number;
  className: string;
  status: HomeworkStatus;
  attachmentPath?: string | null;
  answerFilePath?: string | null;
  attachmentAnswerPath?: string | null;
  hasSubmittedAttachment?: boolean;
  remainingMinutes?: number | null;
  startAt?: string | null;
  dueAt?: string | null;
  scoreVisibilityMode?: ScoreVisibilityMode | null;
  submissionStatus?: HomeworkSubmissionStatus | null;
  answerText?: string | null;
  questions?: HomeworkQuestionItem[];
  totalScore?: number | null;
  teacherComment?: string | null;
}

export interface HomeworkSubmissionItem {
  id: number;
  homeworkId: number;
  homeworkTitle: string;
  studentId: number;
  studentName: string;
  studentUsername: string;
  studentNo?: string;
  submitStatus: HomeworkSubmissionStatus;
  answerText: string;
  answerFilePath?: string | null;
  totalScore?: number | null;
  teacherComment?: string | null;
  questions?: HomeworkQuestionItem[];
  classStudentCount?: number;
  submittedAt?: string | null;
  updatedAt?: string | null;
}

export interface CreateHomeworkRequest extends AssignmentTargetFields {
  title: string;
  description: string;
  classId: number;
  status: HomeworkStatus;
  scoreVisibilityMode?: ScoreVisibilityMode | null;
  attachmentPath?: string | null;
  startAt?: string | null;
  dueAt?: string | null;
  /** 新建必填；指向本校 ACTIVE 的 school_subject.id */
  subjectId: number;
}

/** 编辑历史作业可省略 subjectId：省略表示保持原值（TD12） */
export interface UpdateHomeworkRequest extends Omit<CreateHomeworkRequest, 'subjectId'> {
  subjectId?: number;
}

export interface GradeHomeworkRequest {
  totalScore: number;
  teacherComment: string;
}

export interface SubmitHomeworkRequest {
  answerText?: string;
  attachment?: string | null;
  attachmentPath?: string | null;
  answers?: SubmitHomeworkAnswerItem[];
}

export interface SubmitHomeworkAnswerItem extends Omit<UnifiedQuestionAnswerPayload, 'questionRefId'> {
  homeworkQuestionId: number;
}

/** 学生保存草稿后的最小回执：用于状态条与“重置为已保存内容”。 */
export interface SaveHomeworkDraftResult {
  submissionId: number;
  status: 'SAVED';
  savedAt: string;
}

export interface ChangeHomeworkStatusRequest {
  status: HomeworkStatus;
}

export interface GradeHomeworkResult {
  graded: boolean;
  totalScore: number;
}

/** 教师打回作业提交后的结果：提交状态回到 SAVED，学生可重新编辑提交。 */
export interface HomeworkSubmissionReturnResult {
  submissionId: number;
  status: HomeworkSubmissionStatus;
  homeworkId: number;
  studentId: number;
}

export interface AddHomeworkQuestionFromBankRequest {
  questionId: number;
  sortOrder: number;
  questionScore: number;
}

/** 作业内联题 / 作业内 BANK 题快照的统一保存请求。 */
export interface SaveHomeworkQuestionRequest {
  type: string;
  stem: string;
  questionScore: number;
  optionsJson?: string | null;
  answerJson: string;
  analysisText?: string | null;
  scoringConfigJson?: string | null;
  sortOrder: number;
}

/** 教师作业详情中的题目视图（含快照内容与来源）。 */
export interface TeacherHomeworkQuestionItem {
  id: number;
  questionId: number | null;
  sortOrder: number;
  type: string;
  stem: string;
  options: Array<{ key: string; content: string }>;
  optionsJson: string | null;
  answerJson: string;
  analysisText: string;
  scoringConfigJson: string | null;
  score: number;
  sourceType: 'BANK' | 'INLINE';
  difficulty: string;
}

export interface CopyQuestionToBankRequest {
  code?: string | null;
}

export interface CopyQuestionToBankResult {
  created: boolean;
  question: QuestionItem;
  duplicateQuestionId: number | null;
}

/** 教师作业详情：编辑弹窗回显与增量提交的数据来源。 */
export interface TeacherHomeworkDetail {
  id: number;
  title: string;
  description: string;
  classId: number;
  className: string;
  status: string;
  scoreVisibilityMode: ScoreVisibilityMode;
  startAt: string | null;
  dueAt: string | null;
  attachmentPath: string | null;
  targetType: AssignmentTargetFields['targetType'];
  targetCount: number;
  targetLocked: boolean;
  studentIds: number[];
  questions: TeacherHomeworkQuestionItem[];
}

export interface GradeHomeworkAnswerRequest {
  score?: number;
  teacherComment?: string;
  acceptSuggested?: boolean;
}
