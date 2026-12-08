import {
  SURVEY_QUESTION_TYPE,
  SURVEY_RENDER_MODE,
  SURVEY_STATUS,
  SURVEY_TARGET_TYPE,
} from '@/types/enums';
import type {
  SurveyAnswerMap,
  SurveyAnswerValue,
  SurveyDetailView,
  SurveyDimension,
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
    dimensionCode: draft.dimensionCode ?? null,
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

/** 量表模板：按维度分组生成 `${dimensionCode}${index}` 编号并写入 dimensionCode。 */
export function generateMatrixQuestions(
  groups: SurveyMatrixTemplateGroup[],
  options: SurveyQuestionOption[],
  scoringMode: 'NONE' | 'LIKERT' | 'CUSTOM' = 'LIKERT',
): SurveyQuestionDraft[] {
  const scores = Object.fromEntries(
    options.map((option, index) => [option.key, options.length - index]),
  );
  return groups.flatMap(group => {
    const stems = group.stems
      .split('\n')
      .map(stem => stem.trim())
      .filter(Boolean);
    const code = group.dimensionCode.trim();
    return stems.map((stem, index) => {
      const number = `${code}${index + 1}`;
      return {
        type: SURVEY_QUESTION_TYPE.SINGLE,
        stem: `${number} ${stem}`,
        options: options.map(option => ({ ...option })),
        required: true,
        scoringMode,
        optionScores: { ...scores },
        dimensionCode: code,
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

const hasAnswer = (question: SurveyQuestionView, value: SurveyAnswerValue): boolean => {
  if (question.type === SURVEY_QUESTION_TYPE.MULTI) {
    return Array.isArray(value) && value.length > 0;
  }
  if (typeof value !== 'string') return false;
  return value.trim().length > 0;
};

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
  dimensionsOverride?: SurveyDimension[],
): string[] {
  if (!detail) return ['问卷不存在或加载失败'];
  const problems: string[] = [];
  if (!detail.title?.trim()) problems.push('请填写问卷标题');
  if (!detail.targets?.length) problems.push('请至少选择一个发布目标');
  const sections = (detail.sections ?? []) as SurveySectionDraft[];
  if (!sections.some(section => section.questions.length > 0)) problems.push('请至少添加一道题目');
  const dimensions = dimensionsOverride ?? detail.dimensions ?? [];
  const codes = new Set(dimensions.map(item => item.code));
  if (codes.size !== dimensions.length) problems.push('维度代码不能重复');
  sections.forEach(section => {
    section.questions.forEach(question => {
      if (question.dimensionCode && !codes.has(question.dimensionCode)) {
        problems.push(`题目“${question.stem || '未命名'}”的维度代码不在维度集合中`);
      }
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

export function isSurveyReadOnly(detail: Pick<SurveyDetailView, 'status' | 'submitted'> | null | undefined): boolean {
  return Boolean(detail?.submitted) || detail?.status === SURVEY_STATUS.CLOSED;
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

export const dimensionEffectiveRate = (stat: {
  answeredCount: number;
  expectedCount: number;
}): number => (stat.expectedCount > 0 ? stat.answeredCount / stat.expectedCount : 0);

/** D17：进阶幅度 = 维度均分 − 3，由前端展示。 */
export const dimensionImprovement = (mean: number): number => Number((mean - 3).toFixed(1));
