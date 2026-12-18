import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  buildSubmitAnswerInputs,
  firstUnansweredQuestion,
  isSurveyReadOnly,
  normalizeReviewAnswers,
  questionMeta,
  studentSurveyStatusPresentation,
  surveyDescriptionParagraphs,
  surveyQuestionTypeLabel,
  unansweredRequiredQuestions,
} from '@/utils/surveyForm';
import { SURVEY_QUESTION_TYPE, SURVEY_RENDER_MODE, SURVEY_STATUS } from '@/types/enums';
import type { SurveyAnswerMap, SurveyAnswerView, SurveyQuestionView, SurveySectionView } from '@/types/survey';

const detailSource = (): string =>
  readFileSync(new URL('../SurveyDetail.vue', import.meta.url), 'utf8');
const listSource = (): string =>
  readFileSync(new URL('../Surveys.vue', import.meta.url), 'utf8');
const matrixSource = (): string =>
  readFileSync(new URL('../../../components/survey/MatrixSection.vue', import.meta.url), 'utf8');
const teacherEditorSource = (): string =>
  readFileSync(new URL('../../teacher/SurveyEditor.vue', import.meta.url), 'utf8');

const question = (
  id: number,
  type: SurveyQuestionView['type'] = SURVEY_QUESTION_TYPE.SINGLE,
  required = true,
): SurveyQuestionView => ({
  id,
  type,
  stem: `题目 ${id}`,
  required,
  options: [
    { key: 'A', label: 'A' },
    { key: 'B', label: 'B' },
    { key: 'C', label: 'C' },
  ],
  scoringMode: 'NONE',
  optionScores: {},
});

const matrixSections = (): SurveySectionView[] => [
  {
    title: '量表',
    sortOrder: 1,
    renderMode: SURVEY_RENDER_MODE.MATRIX,
    questions: [question(1), question(2), question(3)],
  },
];

describe('学生问卷作答约束', () => {
  it('MATRIX 全行必填且定位首个未答行', () => {
    const answers: SurveyAnswerMap = { 1: 'A' };
    expect(firstUnansweredQuestion(matrixSections(), answers)).toBe(2);
    answers[2] = 'B';
    answers[3] = 'C';
    expect(firstUnansweredQuestion(matrixSections(), answers)).toBeNull();
  });

  it('普通章节只校验 required 题', () => {
    const sections: SurveySectionView[] = [{
      title: '普通',
      sortOrder: 1,
      renderMode: SURVEY_RENDER_MODE.LIST,
      questions: [question(4, SURVEY_QUESTION_TYPE.TEXT, false), question(5, SURVEY_QUESTION_TYPE.TEXT, true)],
    }];
    expect(firstUnansweredQuestion(sections, {})).toBe(5);
    expect(firstUnansweredQuestion(sections, { 5: '反馈' })).toBeNull();
  });

  it('多选上限由提交载荷统一构造', () => {
    const sections: SurveySectionView[] = [{
      title: '多选',
      sortOrder: 1,
      renderMode: SURVEY_RENDER_MODE.LIST,
      questions: [{ ...question(6, SURVEY_QUESTION_TYPE.MULTI), maxSelect: 3 }],
    }];
    const payload = buildSubmitAnswerInputs(sections, { 6: ['A', 'B', 'C'] });
    expect(payload).toEqual([{ questionId: 6, optionKeys: ['A', 'B', 'C'] }]);
    expect(payload[0].optionKeys?.length).toBeLessThanOrEqual(3);
  });

  it('提交后或已关闭问卷只读', () => {
    expect(isSurveyReadOnly({ status: SURVEY_STATUS.PUBLISHED, submitted: true })).toBe(true);
    expect(isSurveyReadOnly({ status: SURVEY_STATUS.CLOSED, submitted: false })).toBe(true);
    expect(isSurveyReadOnly({ status: SURVEY_STATUS.PUBLISHED, submitted: false })).toBe(false);
  });

  it('未开始、已结束与非发布问卷只读', () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const past = new Date(Date.now() - 86_400_000).toISOString();
    expect(isSurveyReadOnly({ status: SURVEY_STATUS.PUBLISHED, submitted: false, startAt: future })).toBe(true);
    expect(isSurveyReadOnly({ status: SURVEY_STATUS.PUBLISHED, submitted: false, endAt: past })).toBe(true);
    expect(isSurveyReadOnly({ status: SURVEY_STATUS.DRAFT, submitted: false })).toBe(true);
    expect(isSurveyReadOnly({
      status: SURVEY_STATUS.PUBLISHED,
      submitted: false,
      startAt: past,
      endAt: future,
    })).toBe(false);
  });

  it('答卷回显按题型归一化，选项数组不再作为单选值', () => {
    const sections: SurveySectionView[] = [{
      title: '混合',
      sortOrder: 1,
      renderMode: SURVEY_RENDER_MODE.LIST,
      questions: [
        question(1, SURVEY_QUESTION_TYPE.SINGLE),
        { ...question(2, SURVEY_QUESTION_TYPE.MULTI), maxSelect: 3 },
        question(3, SURVEY_QUESTION_TYPE.TEXT),
      ],
    }];
    const answers: SurveyAnswerView[] = [
      { questionId: 1, optionKeys: ['A'] },
      { questionId: 2, optionKeys: ['B', 'C'] },
      { questionId: 3, textValue: '嘻嘻' },
      { questionId: 99, optionKeys: ['A'] },
      { questionId: 1, optionKeys: [] },
    ];
    expect(normalizeReviewAnswers(sections, answers)).toEqual({
      1: 'A',
      2: ['B', 'C'],
      3: '嘻嘻',
    });
    expect(normalizeReviewAnswers(sections, [{ questionId: 1, optionKeys: ['A'] }])).toEqual({ 1: 'A' });
    expect(normalizeReviewAnswers(matrixSections(), [{ questionId: 1, optionKeys: ['B'] }])).toEqual({ 1: 'B' });
  });

  it('学生详情状态：已提交固定显示已提交/info，未提交按问卷状态', () => {
    for (const status of [SURVEY_STATUS.DRAFT, SURVEY_STATUS.PUBLISHED, SURVEY_STATUS.CLOSED]) {
      expect(studentSurveyStatusPresentation(status, true)).toEqual({ label: '已提交', tone: 'info' });
    }
    expect(studentSurveyStatusPresentation(SURVEY_STATUS.PUBLISHED, false)).toEqual({ label: '进行中', tone: 'success' });
    expect(studentSurveyStatusPresentation(SURVEY_STATUS.CLOSED, false)).toEqual({ label: '已结束', tone: 'info' });
    expect(studentSurveyStatusPresentation(SURVEY_STATUS.DRAFT, false)).toEqual({ label: '草稿', tone: 'warning' });
    expect(studentSurveyStatusPresentation('UNKNOWN', undefined)).toEqual({ label: 'UNKNOWN', tone: 'neutral' });
  });

  it('页面接入答卷回填与已提交错误收敛', () => {
    const source = detailSource();
    expect(source).toContain('normalizeReviewAnswers(loaded.sections ?? [], loaded.answers ?? [])');
    expect(source).not.toContain('surveyStatusLabel');
    expect(source).toContain('studentSurveyStatusPresentation');
    expect(source).toContain('ApiError');
    expect(source).toContain("error.message.includes('该问卷已提交')");
    expect(source).toContain('await loadDetail()');
    expect(source).not.toContain('setBreadcrumbLabel');
    expect(source).toContain('clearBreadcrumbLabel');
  });

  it('页面接入未答清单、跳题、只读回看与加载失败文案', () => {
    const source = detailSource();
    expect(source).toContain('unansweredRequiredQuestions');
    expect(source).toContain('focusQuestion');
    expect(source).toContain('buildSubmitAnswerInputs');
    expect(source).toContain(':readonly="readOnly"');
    expect(source).toContain('问卷加载失败');
  });

  it('题目元信息展平编号，未答必答题按全局序号列出', () => {
    const sections: SurveySectionView[] = [
      { title: '普通', sortOrder: 1, renderMode: SURVEY_RENDER_MODE.LIST,
        questions: [question(4, SURVEY_QUESTION_TYPE.TEXT, false), question(5, SURVEY_QUESTION_TYPE.TEXT, true)] },
      ...matrixSections(),
    ];
    const metas = questionMeta(sections);
    expect(metas.map(meta => meta.globalIndex)).toEqual([1, 2, 3, 4, 5]);
    expect(metas.filter(meta => meta.required).map(meta => meta.id)).toEqual([5, 1, 2, 3]);
    const unanswered = unansweredRequiredQuestions(sections, { 1: 'A' });
    expect(unanswered.map(meta => meta.globalIndex)).toEqual([2, 4, 5]);
    expect(unanswered.map(meta => meta.id)).toEqual([5, 2, 3]);
  });

  it('题目面板 FAB、抽屉与状态样式由 token 驱动', () => {
    const source = detailSource();
    expect(source).toContain('survey-map-fab');
    expect(source).toContain('survey-map-drawer');
    expect(source).toContain('survey-map-grid');
    expect(source).toContain('surveyMapTone');
    expect(source).toContain('is-optional');
    expect(source).toContain('还有 ${unanswered.length} 题未作答');
    expect(source).toContain('必答 {{ questionCount }} 题');
    expect(source).not.toMatch(/#ecfeff/i);
    expect(source).toMatch(/font-size: var\(--font-size-/);
  });

  it('题目导航采用已答优先四态、头部吸顶与中性描边关闭按钮', () => {
    const source = detailSource();
    const toneStart = source.indexOf('const surveyMapTone');
    const toneBody = source.slice(toneStart, source.indexOf('const toggleMap', toneStart));
    expect(toneBody).toContain('hasSurveyAnswer');
    expect(toneBody.indexOf('hasSurveyAnswer')).toBeLessThan(toneBody.indexOf('!meta.required'));
    expect(toneBody).not.toContain('is-current');
    expect(source).toContain("{ 'is-current': item.meta.globalIndex === currentQuestionIndex }");
    expect(source).toContain('.survey-map-item.is-current:not(.is-done)');
    expect(source).toContain('.survey-map-item.is-done.is-current');

    const headerStart = source.indexOf('<header class="survey-map-drawer__header"');
    const header = source.slice(headerStart, source.indexOf('</header>', headerStart));
    expect(header).toContain('survey-map-progress');
    expect(source).toMatch(/\.survey-map-drawer__header \{[\s\S]*?position: sticky;[\s\S]*?top: 0;/);
    const closeStart = source.indexOf('.survey-map-drawer__close {');
    const closeBlock = source.slice(closeStart, source.indexOf('}', closeStart));
    expect(closeBlock).toContain('height: var(--control-height-md)');
    expect(closeBlock).toContain('padding: 0 var(--space-3)');
    expect(closeBlock).toContain('border-radius: var(--radius-md)');

    expect(source).toContain('bottom: var(--space-7)');
    expect(source).toContain('calc(var(--space-6) * 6 + var(--space-3) + var(--control-height-md))');
    expect(source).toContain('class="question-map-title"');
    expect(source).toContain('.question-map-title::before');
    expect(source).toContain('background: var(--color-action-primary)');
  });

  it('长问卷提供进度、章节锚点、双提交入口与滚动避让', () => {
    const source = detailSource();
    expect(source).toContain('el-progress');
    expect(source).toContain('progressPercent');
    expect(source).toContain('sectionAnchors');
    expect(source).toContain('goToSection');
    expect(source).toContain('survey-section-${sectionIndex}');
    expect(source.match(/type="primary" :loading="submitting" @click="submit"/g) ?? []).toHaveLength(2);
    expect(source).toContain('scroll-margin-top: var(--sticky-page-offset)');
    expect(source).toContain('formatDateTime');
    expect(source).toContain('behavior: \'smooth\'');
  });

  it('题型短标按 MATRIX章节与题型映射，未知题型不崩溃', () => {
    const section: SurveySectionView = {
      title: '普通',
      sortOrder: 1,
      renderMode: SURVEY_RENDER_MODE.LIST,
      questions: [
        question(1, SURVEY_QUESTION_TYPE.SINGLE),
        question(2, SURVEY_QUESTION_TYPE.MULTI),
        question(3, SURVEY_QUESTION_TYPE.TEXT),
      ],
    };
    expect(surveyQuestionTypeLabel(section, section.questions[0])).toBe('单选');
    expect(surveyQuestionTypeLabel(section, section.questions[1])).toBe('多选');
    expect(surveyQuestionTypeLabel(section, section.questions[2])).toBe('文本');
    expect(surveyQuestionTypeLabel(matrixSections()[0], question(9))).toBe('量表');
    expect(surveyQuestionTypeLabel(section, {
      ...question(10),
      type: 'UNKNOWN' as SurveyQuestionView['type'],
    })).toBe('其他');
  });

  it('问卷说明按填写说明标记分段，无标记时单段回退', () => {
    expect(surveyDescriptionParagraphs('亲爱的同学：本问卷用于改进课程。 填写说明：学号为必填项。')).toEqual([
      { label: '问卷用途', text: '亲爱的同学：本问卷用于改进课程。' },
      { label: '填写说明', text: '学号为必填项。' },
    ]);
    expect(surveyDescriptionParagraphs('请如实填写')).toEqual([
      { label: '问卷说明', text: '请如实填写' },
    ]);
    expect(surveyDescriptionParagraphs('')).toEqual([]);
  });

  it('详情页头去学号与动态标题覆盖，说明分段与章节导航落地', () => {
    const source = detailSource();
    expect(source).not.toContain('学号：<strong>');
    expect(source).not.toContain('const studentNo');
    expect(source).toContain('surveyDescriptionParagraphs');
    expect(source).toContain('student-survey-detail__description-label');
    expect(source).toContain('surveyMapGroups');
    expect(source).toContain('survey-map-group__title');
    expect(source).toContain('survey-map-item__type');
  });

  it('题目序号由 questionMeta 派生并渲染到列表、矩阵与教师查看态', () => {
    const detail = detailSource();
    const matrix = matrixSource();
    const editor = teacherEditorSource();

    expect(detail).toContain('student-survey-detail__index');
    expect(detail).toContain('sectionNumbers');
    expect(detail).toContain('numbersForSection(sectionIndex)');
    expect(detail).toContain('{{ sectionNumbers[sectionIndex]?.[questionIndex] }}.');

    expect(matrix).toContain('numbers?: number[]');
    expect(matrix).toContain('numbers: () => []');
    expect(matrix).toContain('survey-matrix__index');
    expect(matrix).toContain('{{ numbers[index] }}.');

    expect(editor).toContain('questionMeta(previewSections.value)');
    expect(editor).toContain('previewSectionNumbers');
    expect(editor).toContain('survey-editor__view-index');
    expect(editor).toContain(':numbers="previewSectionNumbers[index] ?? []"');

    expect(detail).not.toMatch(/globalIndex\s*\+\+|let\s+globalIndex/);
    expect(matrix).not.toContain('globalIndex');
  });

  it('学生列表筛选区对齐其他列表页，不再使用状态 Tab', () => {
    const source = listSource();
    expect(source).toContain('app-search-field');
    expect(source).toContain('app-filter-field');
    expect(source).toContain('AppToolbarCard');
    expect(source).toContain('@click="resetFilters"');
    expect(source).toContain('清空筛选');
    expect(source).toContain('@media (max-width: 768px)');
    expect(source).toContain('statusFilter');
    expect(source).toContain('keyword');
    expect(source).toContain('暂无匹配问卷');
    expect(source).not.toContain('el-tabs');
    expect(source).not.toContain('student-surveys-tabs');
    expect(source).not.toContain('共 {{ total }}');
    expect(source).toContain('AppEmptyState');
    expect(source).not.toContain('AppSectionCard');
    expect(source).not.toContain('<h2>{{ group.label }}</h2>');
    expect(source).toContain('AppStatusTag');
    expect(source).toContain("group.key === 'ongoing' ? '填写' : '查看'");
  });
});
