/** 已知值取自后端枚举全集；开放字符串用于兼容后端扩展值，同时保留字面量补全 */
type LiteralUnion<T extends string> = T | (string & {});

export type AssignmentTargetType = LiteralUnion<'CLASS' | 'STUDENT'>;
export type ActivityStatus = LiteralUnion<'DRAFT' | 'PUBLISHED' | 'CLOSED'>;
export type SubmissionStatus = LiteralUnion<'SAVED' | 'SUBMITTED' | 'GRADED'>;
export type ScoreVisibilityMode = LiteralUnion<
  'IMMEDIATE' | 'AFTER_TEACHER_CONFIRM' | 'AFTER_DEADLINE' | 'MANUAL_RELEASE'
>;
export type BackendQuestionType = LiteralUnion<
  'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'FILL_BLANK' | 'SUBJECTIVE'
>;
export type ExamSubmissionStatus = LiteralUnion<
  'IN_PROGRESS' | 'SUBMITTED' | 'AUTO_SUBMITTED' | 'GRADED'
>;
export type ExamIntegrityEventType = LiteralUnion<
  'EXAM_ENTER' | 'EXAM_LEAVE' | 'FULLSCREEN_ENTER' | 'FULLSCREEN_EXIT' |
  'VISIBILITY_HIDDEN' | 'VISIBILITY_VISIBLE' | 'WINDOW_BLUR' | 'WINDOW_FOCUS' |
  'COPY_BLOCKED' | 'CUT_BLOCKED' | 'PASTE_BLOCKED' | 'PASTE_ALLOWED' |
  'CONTEXTMENU_BLOCKED' | 'DRAG_BLOCKED' | 'SESSION_CHANGED' | 'HEARTBEAT' |
  'AUTO_SUBMIT_TRIGGERED'
>;

export const ACTIVITY_STATUS = {
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  CLOSED: 'CLOSED',
} as const;

export const ASSIGNMENT_TARGET_TYPE = {
  CLASS: 'CLASS',
  STUDENT: 'STUDENT',
} as const;

export const SUBMISSION_STATUS = {
  SAVED: 'SAVED',
  SUBMITTED: 'SUBMITTED',
  GRADED: 'GRADED',
} as const;

export const SCORE_VISIBILITY_MODE = {
  IMMEDIATE: 'IMMEDIATE',
  AFTER_TEACHER_CONFIRM: 'AFTER_TEACHER_CONFIRM',
  AFTER_DEADLINE: 'AFTER_DEADLINE',
  MANUAL_RELEASE: 'MANUAL_RELEASE',
} as const;

export const EXAM_SUBMISSION_STATUS = {
  IN_PROGRESS: 'IN_PROGRESS',
  SUBMITTED: 'SUBMITTED',
  AUTO_SUBMITTED: 'AUTO_SUBMITTED',
  GRADED: 'GRADED',
} as const;

export const EXAM_INTEGRITY_EVENT_TYPE = {
  EXAM_ENTER: 'EXAM_ENTER',
  EXAM_LEAVE: 'EXAM_LEAVE',
  FULLSCREEN_ENTER: 'FULLSCREEN_ENTER',
  FULLSCREEN_EXIT: 'FULLSCREEN_EXIT',
  VISIBILITY_HIDDEN: 'VISIBILITY_HIDDEN',
  VISIBILITY_VISIBLE: 'VISIBILITY_VISIBLE',
  WINDOW_BLUR: 'WINDOW_BLUR',
  WINDOW_FOCUS: 'WINDOW_FOCUS',
  COPY_BLOCKED: 'COPY_BLOCKED',
  CUT_BLOCKED: 'CUT_BLOCKED',
  PASTE_BLOCKED: 'PASTE_BLOCKED',
  PASTE_ALLOWED: 'PASTE_ALLOWED',
  CONTEXTMENU_BLOCKED: 'CONTEXTMENU_BLOCKED',
  DRAG_BLOCKED: 'DRAG_BLOCKED',
  SESSION_CHANGED: 'SESSION_CHANGED',
  HEARTBEAT: 'HEARTBEAT',
  AUTO_SUBMIT_TRIGGERED: 'AUTO_SUBMIT_TRIGGERED',
} as const;

export const BACKEND_QUESTION_TYPE = {
  SINGLE_CHOICE: 'SINGLE_CHOICE',
  MULTIPLE_CHOICE: 'MULTIPLE_CHOICE',
  TRUE_FALSE: 'TRUE_FALSE',
  FILL_BLANK: 'FILL_BLANK',
  SUBJECTIVE: 'SUBJECTIVE',
} as const;

export type CoursewareStatus = LiteralUnion<'DRAFT' | 'PUBLISHED'>;

export type ContentFilterType = LiteralUnion<
  'ALL' | 'UNMOUNTED' | 'TEXTBOOK' | 'TEXTBOOK_SECTION' | 'COURSEWARE_SECTION'
>;

export type CoursewareAssetKind = LiteralUnion<'IMAGE' | 'AUDIO'>;

export type PlatformSubjectStatus = LiteralUnion<'ACTIVE' | 'DISABLED'>;

export const COURSEWARE_STATUS = {
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
} as const;

export const CONTENT_FILTER_TYPE = {
  ALL: 'ALL',
  UNMOUNTED: 'UNMOUNTED',
  TEXTBOOK: 'TEXTBOOK',
  TEXTBOOK_SECTION: 'TEXTBOOK_SECTION',
  COURSEWARE_SECTION: 'COURSEWARE_SECTION',
} as const;

export const COURSEWARE_ASSET_KIND = {
  IMAGE: 'IMAGE',
  AUDIO: 'AUDIO',
} as const;

export const PLATFORM_SUBJECT_STATUS = {
  ACTIVE: 'ACTIVE',
  DISABLED: 'DISABLED',
} as const;

/** 通用问卷状态：DRAFT → PUBLISHED → CLOSED */
export type SurveyStatus = LiteralUnion<'DRAFT' | 'PUBLISHED' | 'CLOSED'>;

/** 问卷题目类型：矩阵章节复用 SINGLE，不新增 MATRIX 题型 */
export type SurveyQuestionType = LiteralUnion<'SINGLE' | 'MULTI' | 'TEXT'>;

/** 章节渲染模式：MATRIX 按单选题集合渲染为量表 */
export type SurveyRenderMode = LiteralUnion<'LIST' | 'MATRIX'>;

/** 问卷发布目标类型：一期只支持班级与指定学生 */
export type SurveyTargetType = LiteralUnion<'CLASS' | 'STUDENT'>;

/** 身份模式：一期只支持登录绑定学号 */
export type SurveyIdentityMode = LiteralUnion<'BIND_LOGIN'>;

/** 质检规则类型：命中只标记无效卷 */
export type SurveyRuleType = LiteralUnion<'REQUIRED_OPTION' | 'STRAIGHT_LINE' | 'CONSISTENCY'>;

export const SURVEY_STATUS = {
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  CLOSED: 'CLOSED',
} as const;

export const SURVEY_QUESTION_TYPE = {
  SINGLE: 'SINGLE',
  MULTI: 'MULTI',
  TEXT: 'TEXT',
} as const;

export const SURVEY_RENDER_MODE = {
  LIST: 'LIST',
  MATRIX: 'MATRIX',
} as const;

export const SURVEY_TARGET_TYPE = {
  CLASS: 'CLASS',
  STUDENT: 'STUDENT',
} as const;

export const SURVEY_IDENTITY_MODE = {
  BIND_LOGIN: 'BIND_LOGIN',
} as const;

export const SURVEY_RULE_TYPE = {
  REQUIRED_OPTION: 'REQUIRED_OPTION',
  STRAIGHT_LINE: 'STRAIGHT_LINE',
  CONSISTENCY: 'CONSISTENCY',
} as const;
