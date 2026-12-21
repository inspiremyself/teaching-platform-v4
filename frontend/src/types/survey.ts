import type {
  SurveyIdentityMode,
  SurveyQuestionType,
  SurveyRenderMode,
  SurveyStatus,
  SurveyTargetType,
} from '@/types/enums';

/** 问卷选项形状，与后端 options_json 元素一致。 */
export interface SurveyQuestionOption {
  key: string;
  label: string;
}

/** 计分口径：不落枚举表，只作为问卷题配置字符串。 */
export type SurveyScoringMode = 'NONE' | 'LIKERT' | 'CUSTOM';

/** 学生答案：单选为字符串，多选为字符串数组，文本为字符串。 */
export type SurveyAnswerValue = string | string[] | undefined;
export type SurveyAnswerMap = Record<number, SurveyAnswerValue>;

export interface SurveyQuestionView {
  id?: number;
  sourceQuestionId?: number | null;
  type: SurveyQuestionType;
  stem: string;
  sortOrder?: number;
  options: SurveyQuestionOption[];
  maxSelect?: number | null;
  exclusiveOptionKey?: string | null;
  required: boolean;
  scoringMode: SurveyScoringMode;
  optionScores: Record<string, number>;
  /** 来源题目库已删除时由后端或列表接口给出提示。 */
  sourceDeleted?: boolean;
}

/** 编辑器中的题目草稿：题库选题只允许携带 sourceQuestionId，其余配置由后端快照填充。 */
export type SurveyQuestionDraft = Partial<Omit<SurveyQuestionView, 'type' | 'stem'>> & {
  type?: SurveyQuestionType;
  stem?: string;
};

export interface SurveySectionView {
  id?: number;
  title: string;
  description?: string | null;
  sortOrder: number;
  renderMode: SurveyRenderMode;
  questions: SurveyQuestionView[];
}

export interface SurveySectionDraft {
  id?: number;
  title: string;
  description?: string | null;
  sortOrder: number;
  renderMode: SurveyRenderMode;
  questions: SurveyQuestionDraft[];
}

export interface SurveyTargetView {
  id?: number;
  targetType: SurveyTargetType;
  targetId: number;
  targetName?: string;
}

export interface SurveyDetailView {
  id: number;
  title: string;
  description?: string | null;
  status: SurveyStatus;
  identityMode: SurveyIdentityMode;
  startAt?: string | null;
  endAt?: string | null;
  sections: SurveySectionView[];
  targets: SurveyTargetView[];
  sourceSurveyId?: number | null;
  createdBy?: number;
  /** 学生详情提交后为 true；教师预览可缺省。 */
  submitted?: boolean;
  /** 已提交答卷只读展示用，不参与再次提交。 */
  studentNo?: string;
  /** 学生本人答卷的逐题答案；教师预览为空数组。 */
  answers?: SurveyAnswerView[];
  /** 质量核查题 ID；null/undefined 表示未配置。 */
  screeningQuestionId?: number | null;
  /** 核查题命中即有效的选项 key 列表。 */
  screeningValidOptionKeys?: string[] | null;
}

export interface SurveyListItem {
  id: number;
  title: string;
  status: SurveyStatus;
  startAt?: string | null;
  endAt?: string | null;
  responseCount?: number;
  sourceSurveyId?: number | null;
  createdAt?: string;
}

export interface SurveyTeacherSummary {
  total: number;
  filtered: number;
  inProgress: number;
  closed: number;
}

export interface StudentSurveyItem {
  id: number;
  title: string;
  description?: string | null;
  status: SurveyStatus;
  startAt?: string | null;
  endAt?: string | null;
  submitted?: boolean;
}

export interface SurveyGroupedView {
  todo: StudentSurveyItem[];
  ongoing: StudentSurveyItem[];
  submitted: StudentSurveyItem[];
  closed: StudentSurveyItem[];
}

export interface SurveyAnswerView {
  questionId: number;
  optionKeys?: string[] | null;
  textValue?: string | null;
}

export interface SurveyResponseItem {
  id: number;
  surveyId: number;
  studentNo: string;
  studentName: string;
  studentUserId?: number | null;
  status: string;
  submittedAt: string;
  answers?: SurveyAnswerView[];
}

export interface LibraryQuestionItem {
  id: number;
  type: SurveyQuestionType;
  stem: string;
  options: SurveyQuestionOption[];
  maxSelect?: number | null;
  exclusiveOptionKey?: string | null;
  scoringMode: SurveyScoringMode;
  optionScores: Record<string, number>;
  createdBy?: number;
}

/** 频次表展示行：由后端 optionCounts / percent 与 options 在前端合并。 */
export interface SurveyOptionFrequencyRow {
  optionKey: string;
  label: string;
  count: number;
  percent: number;
}

export interface SurveyQuestionStat {
  questionId: number;
  stem: string;
  type: SurveyQuestionType;
  options: SurveyQuestionOption[];
  optionCounts: Record<string, number>;
  percent: Record<string, number>;
  totalAnswers: number;
}

export interface SurveyCrossTab {
  groupQuestionId: number;
  groupOptionKey: string;
  optionKey: string;
  count: number;
}

export interface SurveyTextQuote {
  questionId: number;
  stem: string;
  studentNo: string;
  textValue: string;
}

export const SURVEY_RESULT_SCOPE = { ALL: 'ALL', VALID: 'VALID', INVALID: 'INVALID' } as const;
export type SurveyResultScope = (typeof SURVEY_RESULT_SCOPE)[keyof typeof SURVEY_RESULT_SCOPE];
export const SCOPE_LABEL: Record<SurveyResultScope, string> = {
  ALL: '全部',
  VALID: '有效',
  INVALID: '无效',
};

export interface SurveyResultView {
  surveyId: number;
  title: string;
  status: SurveyStatus;
  responseCount: number;
  questionStats?: SurveyQuestionStat[];
  crossTabs?: SurveyCrossTab[];
  textAnswers?: SurveyTextQuote[];
  crossTabQuestionId?: number | null;
  screeningConfigured: boolean;
}

export interface SurveySummaryView {
  surveyId: number;
  title: string;
  status: SurveyStatus;
  responseCount: number;
}

export interface CreateSurveyPayload {
  title: string;
  description?: string | null;
  identityMode: SurveyIdentityMode;
  startAt?: string | null;
  endAt?: string | null;
  sections: SurveySectionDraft[];
  targets: SurveyTargetView[];
  screeningQuestionId?: number | null;
  screeningValidOptionKeys?: string[];
}

export interface UpdateSurveyPayload {
  title: string;
  description?: string | null;
  startAt?: string | null;
  endAt?: string | null;
  sections: SurveySectionDraft[];
  targets: SurveyTargetView[];
  screeningQuestionId?: number | null;
  screeningValidOptionKeys?: string[];
}

/** 受限编辑态只保存核查配置两字段，不携带题目/目标/时间窗。 */
export interface ScreeningConfigPayload {
  screeningQuestionId: number | null;
  screeningValidOptionKeys: string[];
}

export interface SubmitSurveyAnswerInput {
  questionId: number;
  optionKeys?: string[] | null;
  textValue?: string | null;
}

export interface SubmitSurveyPayload {
  answers: SubmitSurveyAnswerInput[];
}

export interface SaveLibraryQuestionPayload {
  type: SurveyQuestionType;
  stem: string;
  options: SurveyQuestionOption[];
  maxSelect?: number | null;
  exclusiveOptionKey?: string | null;
  scoringMode: SurveyScoringMode;
  optionScores: Record<string, number>;
}

export interface SurveyMatrixTemplateGroup {
  stems: string;
}
