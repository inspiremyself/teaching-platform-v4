import {
  SURVEY_QUESTION_TYPE,
  SURVEY_RENDER_MODE,
  SURVEY_STATUS,
  SURVEY_TARGET_TYPE,
} from '@/types/enums';
import type {
  SurveyAnswerMap,
  SurveyAnswerValue,
  SurveyAnswerView,
  SurveyDetailView,
  SurveyMatrixTemplateGroup,
  SurveyOptionFrequencyRow,
  SurveyQuestionDraft,
  SurveyQuestionOption,
  SurveyQuestionStat,
  SurveyQuestionView,
  SurveySectionDraft,
  SurveySectionView,
  SurveyTargetView,
  SubmitSurveyAnswerInput,
} from '@/types/survey';

type PublishableSurvey = Partial<Omit<SurveyDetailView, 'sections'>> & {
  sections?: SurveySectionDraft[];
};

export const isMatrixSection = (renderMode: string): boolean =>
  renderMode === SURVEY_RENDER_MODE.MATRIX;

/** D15：MATRIX 章节题目恒必填，编辑器不可取消。 */
export const isMatrixRequiredLocked = (renderMode: string): boolean =>
  isMatrixSection(renderMode);

export function normalizeQuestion(
  draft: SurveyQuestionDraft,
  renderMode: string,
  sortOrder: number,
): SurveyQuestionView {
  return {
    id: draft.id,
    sourceQuestionId: draft.sourceQuestionId,
    type: draft.type ?? SURVEY_QUESTION_TYPE.SINGLE,
    stem: draft.stem ?? '',
    sortOrder,
    options: draft.options ?? [],
    maxSelect: draft.maxSelect ?? null,
    exclusiveOptionKey: draft.exclusiveOptionKey ?? null,
    required: isMatrixSection(renderMode) ? true : draft.required ?? false,
    scoringMode: draft.scoringMode ?? 'NONE',
    optionScores: draft.optionScores ?? {},
    sourceDeleted: draft.sourceDeleted,
  };
}

export function normalizeSections(sections: SurveySectionDraft[]): SurveySectionView[] {
  return sections.map((section, sectionIndex) => ({
    id: section.id,
    title: section.title.trim() || `章节 ${sectionIndex + 1}`,
    description: section.description ?? null,
    sortOrder: section.sortOrder ?? sectionIndex + 1,
    renderMode: section.renderMode,
    questions: section.questions.map((question, questionIndex) =>
      normalizeQuestion(question, section.renderMode, question.sortOrder ?? questionIndex + 1),
    ),
  }));
}

/** 量表模板：跨组连续编号生成题干，档位分值按选项顺序递减。 */
export function generateMatrixQuestions(
  groups: SurveyMatrixTemplateGroup[],
  options: SurveyQuestionOption[],
  scoringMode: 'NONE' | 'LIKERT' | 'CUSTOM' = 'LIKERT',
): SurveyQuestionDraft[] {
  let number = 0;
  const scores = Object.fromEntries(
    options.map((option, index) => [option.key, options.length - index]),
  );
  return groups.flatMap(group => {
    const stems = group.stems
      .split('\n')
      .map(stem => stem.trim())
      .filter(Boolean);
    return stems.map(stem => {
      number += 1;
      return {
        type: SURVEY_QUESTION_TYPE.SINGLE,
        stem: `${number} ${stem}`,
        options: options.map(option => ({ ...option })),
        required: true,
        scoringMode,
        optionScores: { ...scores },
      };
    });
  });
}

/** 题库选题只把题目 ID 交给后端快照，前端不复制题干或配置。 */
export function createLibraryQuestionDrafts(questionIds: number[]): SurveyQuestionDraft[] {
  return questionIds.map(sourceQuestionId => ({ sourceQuestionId }));
}

/** 多选题排他项：勾选排他项清空其它项；取消勾选不恢复历史选择。 */
export function applyMultiSelection(
  maxSelect: number | null | undefined,
  current: string[],
  next: string[],
  exclusiveOptionKey?: string | null,
): string[] {
  const exclusive = exclusiveOptionKey ?? null;
  if (exclusive && next.includes(exclusive)) {
    return [exclusive];
  }
  const limit = typeof maxSelect === 'number' && maxSelect > 0 ? maxSelect : Number.POSITIVE_INFINITY;
  if (next.length <= limit) {
    return [...next];
  }
  const currentSet = new Set(current);
  const added = next.filter(key => !currentSet.has(key));
  const kept = [...current.filter(key => next.includes(key)), ...added];
  return kept.slice(0, limit);
}

export const remainingSelections = (
  maxSelect: number | null | undefined,
  selected: string[],
): number => {
  if (typeof maxSelect !== 'number' || maxSelect <= 0) return 0;
  return Math.max(0, maxSelect - selected.length);
};

export const hasSurveyAnswer = (question: SurveyQuestionView, value: SurveyAnswerValue): boolean => {
  if (question.type === SURVEY_QUESTION_TYPE.MULTI) {
    return Array.isArray(value) && value.length > 0;
  }
  if (typeof value !== 'string') return false;
  return value.trim().length > 0;
};

const hasAnswer = hasSurveyAnswer;

/** 题目导航题型短标：MATRIX 章节统一显示量表，其余题型按 question.type 映射。 */
export function surveyQuestionTypeLabel(
  section: SurveySectionView,
  question: SurveyQuestionView,
): string {
  if (section.renderMode === SURVEY_RENDER_MODE.MATRIX) return '量表';
  if (question.type === SURVEY_QUESTION_TYPE.SINGLE) return '单选';
  if (question.type === SURVEY_QUESTION_TYPE.MULTI) return '多选';
  if (question.type === SURVEY_QUESTION_TYPE.TEXT) return '文本';
  return '其他';
}

export interface SurveyDescriptionParagraph {
  label: string;
  text: string;
}

/** 问卷说明按“填写说明”标记拆分；无标记时保留为单段，不改写存储文案。 */
export function surveyDescriptionParagraphs(description?: string | null): SurveyDescriptionParagraph[] {
  const raw = (description ?? '').trim();
  if (!raw) return [];
  const parts = raw.split(/填写说明[:：]?\s*/);
  if (parts.length > 1) {
    return [
      { label: '问卷用途', text: parts[0].trim() },
      { label: '填写说明', text: parts.slice(1).join('').trim() },
    ];
  }
  return [{ label: '问卷说明', text: raw }];
}

export interface SurveyQuestionMeta {
  id: number | null;
  globalIndex: number;
  required: boolean;
  sectionIndex: number;
  questionIndex: number;
}

/** 展平全部题目并从 1 开始全局编号；MATRIX 章节题目恒必填。 */
export function questionMeta(sections: SurveySectionView[]): SurveyQuestionMeta[] {
  let globalIndex = 0;
  return sections.flatMap((section, sectionIndex) =>
    section.questions.map((question, questionIndex) => {
      globalIndex += 1;
      return {
        id: question.id ?? null,
        globalIndex,
        required: isMatrixSection(section.renderMode) ? true : question.required,
        sectionIndex,
        questionIndex,
      };
    }),
  );
}

/** 提交前未答必答题清单，按全局序号升序。 */
export function unansweredRequiredQuestions(
  sections: SurveySectionView[],
  answers: SurveyAnswerMap,
): SurveyQuestionMeta[] {
  const metas = questionMeta(sections);
  return metas.filter(meta => {
    if (!meta.required) return false;
    const section = sections[meta.sectionIndex];
    const question = section?.questions[meta.questionIndex];
    return !question || !hasAnswer(question, answers[meta.id ?? -1]);
  });
}

/** 未答定位：MATRIX 全行必填，普通章节只看 required。 */
export function firstUnansweredQuestion(
  sections: SurveySectionView[],
  answers: SurveyAnswerMap,
): number | null {
  for (const section of sections) {
    for (const question of section.questions) {
      const required = isMatrixSection(section.renderMode) ? true : question.required;
      if (required && !hasAnswer(question, answers[question.id ?? -1])) {
        return question.id ?? null;
      }
    }
  }
  return null;
}

export function buildSubmitAnswerInputs(
  sections: SurveySectionView[],
  answers: SurveyAnswerMap,
): SubmitSurveyAnswerInput[] {
  const inputs: SubmitSurveyAnswerInput[] = [];
  for (const section of sections) {
    for (const question of section.questions) {
      if (question.id === undefined) continue;
      const value = answers[question.id];
      if (question.type === SURVEY_QUESTION_TYPE.TEXT) {
        inputs.push({ questionId: question.id, textValue: typeof value === 'string' ? value : '' });
      } else if (question.type === SURVEY_QUESTION_TYPE.MULTI) {
        inputs.push({ questionId: question.id, optionKeys: Array.isArray(value) ? value : [] });
      } else {
        inputs.push({ questionId: question.id, optionKeys: typeof value === 'string' && value ? [value] : [] });
      }
    }
  }
  return inputs;
}

/** 班级切换时清空已选学生；changed=false 时调用方不应丢弃在途请求。 */
export function applyClassSelection(
  previousClassIds: number[],
  nextClassIds: number[],
): { changed: boolean; students: number[] } {
  const previous = [...previousClassIds].sort((a, b) => a - b).join(',');
  const next = [...nextClassIds].sort((a, b) => a - b).join(',');
  return { changed: previous !== next, students: [] };
}

export function mergeClassTargets(
  classIds: number[],
  studentIds: number[],
): SurveyTargetView[] {
  return [
    ...classIds.map(targetId => ({ targetType: SURVEY_TARGET_TYPE.CLASS, targetId })),
    ...studentIds.map(targetId => ({ targetType: SURVEY_TARGET_TYPE.STUDENT, targetId })),
  ];
}

/** 发布前置校验：与后端 saveDesign / publish 的硬约束保持一致。 */
export function validateSurveyForPublish(
  detail: PublishableSurvey | null | undefined,
): string[] {
  if (!detail) return ['问卷不存在或加载失败'];
  const problems: string[] = [];
  if (!detail.title?.trim()) problems.push('请填写问卷标题');
  if (!detail.targets?.length) problems.push('请至少选择一个发布目标');
  const sections = (detail.sections ?? []) as SurveySectionDraft[];
  if (!sections.some(section => section.questions.length > 0)) problems.push('请至少添加一道题目');
  sections.forEach(section => {
    section.questions.forEach(question => {
      if (isMatrixSection(section.renderMode) && !question.required) {
        problems.push('矩阵章节题目必须必填');
      }
      if (question.type === SURVEY_QUESTION_TYPE.MULTI) {
        const optionCount = question.options?.length ?? 0;
        const maxSelect = question.maxSelect ?? 0;
        if (maxSelect < 1 || maxSelect > optionCount) {
          problems.push(`题目“${question.stem || '未命名'}”的最多可选数必须在 1 到选项数之间`);
        }
        if (question.exclusiveOptionKey && !question.options?.some(option => option.key === question.exclusiveOptionKey)) {
          problems.push(`题目“${question.stem || '未命名'}”的排他项不是有效选项`);
        }
      }
    });
  });
  return [...new Set(problems)];
}

export function isSurveyReadOnly(detail: Pick<SurveyDetailView, 'status' | 'submitted' | 'startAt' | 'endAt'> | null | undefined): boolean {
  if (!detail || detail.submitted || detail.status !== SURVEY_STATUS.PUBLISHED) return true;
  const now = Date.now();
  const start = detail.startAt ? new Date(detail.startAt).getTime() : null;
  const end = detail.endAt ? new Date(detail.endAt).getTime() : null;
  if (start !== null && !Number.isNaN(start) && now < start) return true;
  if (end !== null && !Number.isNaN(end) && now > end) return true;
  return false;
}

/** D1：把后端 optionKeys 数组按题型归一化为渲染/校验共用的答案形状。 */
export function normalizeReviewAnswers(
  sections: SurveySectionView[],
  answers: SurveyAnswerView[],
): SurveyAnswerMap {
  const types = new Map<number, SurveyQuestionView['type']>();
  for (const section of sections) {
    for (const question of section.questions) {
      if (question.id !== undefined) types.set(question.id, question.type);
    }
  }
  const normalized: SurveyAnswerMap = {};
  for (const answer of answers) {
    const questionId = answer.questionId;
    const type = types.get(questionId);
    if (type === undefined) continue;
    if (type === SURVEY_QUESTION_TYPE.MULTI) {
      if (Array.isArray(answer.optionKeys) && answer.optionKeys.length > 0) {
        normalized[questionId] = [...answer.optionKeys];
      }
      continue;
    }
    if (type === SURVEY_QUESTION_TYPE.TEXT) {
      normalized[questionId] = typeof answer.textValue === 'string' ? answer.textValue : '';
      continue;
    }
    const key = answer.optionKeys?.[0];
    if (key !== undefined && key !== '') {
      normalized[questionId] = key;
    } else if (typeof answer.textValue === 'string') {
      normalized[questionId] = answer.textValue;
    }
  }
  return normalized;
}

/** D3：学生详情标签——已提交优先显示作答态，否则显示问卷生命周期态。 */
export function studentSurveyStatusPresentation(
  status: string,
  submitted: boolean | undefined,
): { label: string; tone: 'neutral' | 'success' | 'info' | 'warning' | 'danger' } {
  if (submitted === true) return { label: '已提交', tone: 'info' };
  return { label: surveyStatusLabel(status), tone: surveyStatusTone(status) };
}

export function surveyStatusTone(status: string): 'neutral' | 'success' | 'info' | 'warning' | 'danger' {
  if (status === SURVEY_STATUS.PUBLISHED) return 'success';
  if (status === SURVEY_STATUS.CLOSED) return 'info';
  if (status === SURVEY_STATUS.DRAFT) return 'warning';
  return 'neutral';
}

export function surveyStatusLabel(status: string): string {
  if (status === SURVEY_STATUS.PUBLISHED) return '进行中';
  if (status === SURVEY_STATUS.CLOSED) return '已结束';
  if (status === SURVEY_STATUS.DRAFT) return '草稿';
  return status;
}

/** 频次表：把后端选项、计数与百分比按选项 key 合并。 */
export function toFrequencyRows(stat: SurveyQuestionStat): SurveyOptionFrequencyRow[] {
  return (stat.options ?? []).map(option => ({
    optionKey: option.key,
    label: option.label,
    count: stat.optionCounts?.[option.key] ?? 0,
    percent: stat.percent?.[option.key] ?? 0,
  }));
}
