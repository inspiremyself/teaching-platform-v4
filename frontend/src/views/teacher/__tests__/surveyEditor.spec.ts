import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  applyClassSelection,
  createLibraryQuestionDrafts,
  generateMatrixQuestions,
  validateSurveyForPublish,
} from '@/utils/surveyForm';
import { toRendererAnswerMap } from '@/composables/useSurveyResponseWorkspace';
import {
  SURVEY_IDENTITY_MODE,
  SURVEY_QUESTION_TYPE,
  SURVEY_RENDER_MODE,
  SURVEY_STATUS,
  SURVEY_TARGET_TYPE,
} from '@/types/enums';
import type { SurveyQuestionOption, SurveySectionView } from '@/types/survey';

const source = (relative: string): string =>
  readFileSync(new URL(relative, import.meta.url), 'utf8');

const options: SurveyQuestionOption[] = [
  { key: 'A', label: 'A' },
  { key: 'B', label: 'B' },
  { key: 'C', label: 'C' },
  { key: 'D', label: 'D' },
  { key: 'E', label: 'E' },
];

describe('教师问卷编辑器约束', () => {
  it('批量录入全局连续编号且不写 dimensionCode', () => {
    const questions = generateMatrixQuestions([
      { stems: '第一题\n第二题' },
      { stems: '第三题' },
    ], options);
    expect(questions).toHaveLength(3);
    expect(questions.map(item => item.stem?.split(' ')[0])).toEqual(['1', '2', '3']);
    expect(questions.every(item => !('dimensionCode' in item))).toBe(true);
    expect(questions.map(item => item.optionScores?.A)).toEqual([5, 5, 5]);
  });

  it('题库选题只传 ID，不复制题干与选项', () => {
    const drafts = createLibraryQuestionDrafts([3, 4]);
    expect(drafts).toEqual([{ sourceQuestionId: 3 }, { sourceQuestionId: 4 }]);
    expect(drafts.every(item => !('stem' in item) && !('options' in item))).toBe(true);
  });

  it('发布前校验目标、题目与矩阵必填', () => {
    const base = {
      title: '示例问卷',
      status: SURVEY_STATUS.DRAFT,
      identityMode: SURVEY_IDENTITY_MODE.BIND_LOGIN,
      targets: [],
      sections: [],
    };
    expect(validateSurveyForPublish(base)).toContain('请至少选择一个发布目标');
    const withTargets = {
      ...base,
      targets: [{ targetType: SURVEY_TARGET_TYPE.CLASS, targetId: 1 }],
      sections: [{ title: '量表', sortOrder: 1, renderMode: SURVEY_RENDER_MODE.MATRIX, questions: [
        { type: 'SINGLE', stem: '题目', required: false, options, scoringMode: 'LIKERT' as const },
      ] }],
    };
    expect(validateSurveyForPublish(withTargets)).toContain('矩阵章节题目必须必填');
    expect(validateSurveyForPublish({
      ...withTargets,
      sections: [{ ...withTargets.sections[0], questions: [
        { ...withTargets.sections[0].questions[0], required: true },
      ] }],
    })).toEqual([]);
  });

  it('班级切换清空学生并用 generation 丢弃过期响应', () => {
    expect(applyClassSelection([1], [2])).toEqual({ changed: true, students: [] });
    expect(applyClassSelection([1, 2], [2, 1])).toEqual({ changed: false, students: [] });
    const code = source('../components/survey/SurveyTargetSelector.vue');
    expect(code).toContain('generation');
    expect(code).toContain('studentIds.value = []');
  });

  it('编辑器接入量表模板、题库选题与发布前置校验', () => {
    const code = source('../SurveyEditor.vue');
    expect(code).toContain('SurveyMatrixTemplateDialog');
    expect(code).toContain('SurveyLibraryPicker');
    expect(code).toContain('validateSurveyForPublish');
    expect(code).toContain('createLibraryQuestionDrafts');
  });

  it('编辑器使用日期控件与章节折叠，且不含维度与质检规则区块', () => {
    const code = source('../SurveyEditor.vue');
    expect(code).toContain('el-date-picker');
    expect(code).toContain('value-format="YYYY-MM-DDTHH:mm:ssZ"');
    expect(code).not.toContain('placeholder="ISO 时间，可空"');
    expect(code).not.toContain('维度与质检规则');
    expect(code).toContain('el-collapse');
    expect(code).toContain('expandedSections');
    expect(code).toContain('goToSection');
    const payload = code.slice(code.indexOf('const buildPayload'), code.indexOf('const persist'));
    expect(payload).not.toContain('expandedSections');
    expect(code).toContain("const goToSection = async (index: number) => {");
    expect(code).toContain('survey-editor-section-${index}');
  });

  it('选项行、批量录入与发布目标栅格', () => {
    const question = source('../components/survey/SurveyQuestionEditor.vue');
    expect(question).toContain('var(--survey-columns-question-head)');
    expect(question).toContain('max-width: var(--survey-max-title);');
    const dialog = source('../components/survey/SurveyMatrixTemplateDialog.vue');
    expect(dialog).toContain('max-width: var(--survey-max-option);');
    expect(dialog).toContain(':rows="3"');
    expect(dialog).toContain('var(--survey-columns-matrix-group)');
    const target = source('../components/survey/SurveyTargetSelector.vue');
    expect(target).toContain('var(--survey-max-option)');
  });

  it('基本信息说明独占第二行、发布目标响应式', () => {
    const editor = source('../SurveyEditor.vue');
    expect(editor).toContain('grid-template-columns: var(--survey-columns-basic);');
    expect(editor).toContain('survey-editor__basic-description');
    expect(editor).toContain('grid-column: 1 / -1;');
    const basicStart = editor.indexOf('<div class="survey-editor__basic">');
    const basic = editor.slice(basicStart, editor.indexOf('</AppToolbarCard>', basicStart));
    expect(basic.indexOf('结束时间')).toBeLessThan(basic.indexOf('>说明<'));
    const target = source('../components/survey/SurveyTargetSelector.vue');
    expect(target).not.toContain('repeat(2, minmax(360px, 1fr))');
  });

  it('题目块题干头、选项、计分三处栅格对齐', () => {
    const question = source('../components/survey/SurveyQuestionEditor.vue');
    expect(question).toContain('.survey-question-editor__head {');
    expect(question).toContain('.survey-question-editor__meta {');
    expect(question.match(/grid-template-columns: var\(--survey-columns-question-head\)/g) ?? []).toHaveLength(2);
    expect(question).toContain('grid-template-columns: var(--survey-columns-question-meta)');
    expect(question).toContain('justify-self: end');
    expect(question).toContain('.survey-question-editor__option .el-input-number {\n  width: 100%;\n}');
    expect(question).toContain('white-space: nowrap');
  });

  it('编辑器三态语义、唯一只读来源与按钮精简', () => {
    const editor = source('../SurveyEditor.vue');
    expect(editor).toContain("resolveBreadcrumbTrail(route, undefined, '')");
    expect(editor).toContain('<h1>{{ pageTitle }}</h1>');
    expect(editor).not.toContain("const viewing = computed(() => route.query.mode === 'view');");
    expect(editor).not.toContain('copyAsDraft');
    expect(editor).not.toContain('copySurvey');
    expect(editor).not.toContain('/edit?mode=view');
    expect(editor).not.toContain('>返回列表</el-button>');
    expect(editor).toContain('const restricted = computed(() => !isNew.value && (');
    expect(editor).toContain('form.value.status === SURVEY_STATUS.PUBLISHED || form.value.status === SURVEY_STATUS.CLOSED');
    expect(editor).toContain('v-if="!restricted"');
    expect(editor).toContain('v-else');
    expect(editor).toContain('if (restricted.value) return;');
    expect(editor).toContain('v-if="closed"');
    expect(editor).toContain('>保存核查配置</el-button>');
    expect(editor).toContain('问卷内容');
    expect(editor).toContain('readonly');
    expect(editor).toContain("emptyDescription('noData', '可查看题目')");
    expect(editor).toContain('问卷已结束，仅可修改质量核查配置；如需修改题目请在列表复制为新草稿。');
    expect(editor).not.toContain('>复制为新草稿</el-button>');
    expect(editor).not.toContain('v-else-if="closed"');
    expect(editor).not.toContain('previewVisible');
    expect(editor).not.toContain('openPreview');
    expect(editor).not.toContain('学生视图预览');
    expect(editor).not.toContain('>预览</el-button>');
  });

  it('查看态章节使用统一子卡且矩阵样式仅在子卡内中和', () => {
    const editor = source('../SurveyEditor.vue');
    const viewStart = editor.indexOf('<div class="survey-editor__preview">');
    const view = editor.slice(viewStart, editor.indexOf('</AppSectionCard>', viewStart));
    expect(view).toContain('class="survey-editor__view-section"');
    expect(view).toContain('<h3>{{ section.title }}</h3>');
    expect(view).toContain('class="survey-editor__view-questions"');
    expect(view).toContain('class="survey-editor__view-question"');
    expect(view).toContain(':model-value="question.type === \'MULTI\' ? [] : \'\'"');
    expect(view).toContain(':answers="{}"');
    expect(view).not.toContain('survey-editor__preview-list');
    expect(view).not.toContain('survey-editor__preview-question');
    expect(editor).toContain('.survey-editor__preview {\n  display: flex;\n  flex-direction: column;\n  gap: var(--space-3);\n}');
    const viewSectionStart = editor.indexOf('.survey-editor__view-section {');
    const viewSection = editor.slice(viewSectionStart, editor.indexOf('}', viewSectionStart));
    expect(viewSection).toContain('padding: 0;');
    expect(viewSection).not.toContain('border:');
    expect(viewSection).not.toContain('border-radius:');
    expect(viewSection).not.toContain('background:');
    expect(editor).toContain('.survey-editor__view-questions {');
    expect(editor).toContain('.survey-editor__view-question {');
    expect(editor).toContain('.survey-editor__view-section :deep(.survey-matrix) {');
    expect(editor).toContain('.survey-editor__view-section :deep(.survey-matrix) {\n  padding: 0;\n  background: transparent;\n}');
    expect(editor).not.toContain('.survey-editor__preview-list,');
    expect(editor).not.toContain('.survey-editor__preview-question {');
  });

  it('列表草稿发布走详情校验与确认后一步发布', () => {
    const survey = source('../Surveys.vue');
    expect(survey).toContain('publishRow(row.id)');
    expect(survey).toContain('getSurveyDetail(id)');
    expect(survey).toContain('validateSurveyForPublish(');
    expect(survey).toContain('publishSurvey(id)');
    expect(survey).toContain('ElMessageBox.confirm');
    expect(survey).toContain('ElMessageBox.alert');
    expect(survey).toContain('确认发布问卷');
    expect(survey).toContain('发布前检查未通过');
    expect(survey).toContain('classCount');
    expect(survey).toContain('studentCount');
    expect(survey).toContain('questionCount');
    expect(survey).toContain('publishingId');
    expect(survey).toContain('let stage');
    const publishButton = survey.slice(
      survey.indexOf(':loading="publishingId === row.id"'),
      survey.indexOf('>发布</el-button>'),
    );
    expect(publishButton).toContain('@click="publishRow(row.id)"');
    expect(publishButton).not.toContain('router.push(');
  });

  it('编辑页非表格卡片统一使用 AppSectionCard', () => {
    const editor = source('../SurveyEditor.vue');
    expect(editor).toContain("import AppSectionCard from '@/components/ui/AppSectionCard.vue'");
    expect(editor).toContain('<SurveyTargetSelector v-if="!restricted" v-model="form.targets" />');
    expect(editor).toContain('<div class="survey-editor__preview">');
    expect(editor).not.toContain('survey-editor__card-body');
  });

  it('编辑态题目块作为嵌套内容块无自身边框', () => {
    const question = source('../components/survey/SurveyQuestionEditor.vue');
    const rootStart = question.indexOf('.survey-question-editor {');
    const root = question.slice(rootStart, question.indexOf('}', rootStart));
    expect(root).toContain('padding: 0;');
    expect(root).not.toContain('border:');
    expect(root).not.toContain('border-radius:');
    expect(root).not.toContain('background:');
    const editor = source('../SurveyEditor.vue');
    expect(editor).toContain('.survey-editor__section-body {\n  display: flex;\n  flex-direction: column;\n  gap: var(--space-3);\n  padding: 0 var(--space-4) var(--space-4);\n}');
  });

  it('结果页无页面级返回按钮', () => {
    const results = source('../SurveyResults.vue');
    expect(results).not.toContain('返回列表');
    expect(results).not.toContain("import { useRouter } from 'vue-router'");
    expect(results).not.toContain("import { SURVEY_STATUS } from '@/types/enums'");
    expect(results).not.toContain('返回编辑');
    expect(results).not.toContain('返回查看');
    expect(results).not.toContain('/edit?mode=view');
  });

  it('结果页无 Tab 且只有统计概览', () => {
    const results = source('../SurveyResults.vue');
    expect(results).toContain('<AppToolbarCard>');
    expect(results).not.toContain('<el-tabs');
    expect(results).not.toContain('activeTab');
    expect(results).not.toContain('答卷明细');
    expect(results).not.toContain('listSurveyResponses');
    expect(results).toContain('<SurveyResultsPanel :results="result" :scope="scope" />');
    expect(results).toContain('v-model="scope"');
    expect(results).toContain('@change="onScopeChange"');
    expect(results).toContain('getSurveyResults(surveyId.value, scope.value)');
    const loadErrorIndex = results.indexOf('v-if="loadError"');
    const panelIndex = results.indexOf('<SurveyResultsPanel');
    expect(panelIndex).toBeGreaterThan(loadErrorIndex);
  });

  it('问卷域字号按语义分级且无页面级字号覆盖', () => {
    const componentPaths = [
      '../SurveyEditor.vue',
      '../components/survey/SurveyQuestionEditor.vue',
      '../components/survey/SurveyTargetSelector.vue',
      '../components/survey/SurveyLibraryPicker.vue',
      '../components/survey/SurveyMatrixTemplateDialog.vue',
    ];
    for (const path of componentPaths) {
      const component = source(path);
      expect(component).not.toContain('--el-font-size-');
      expect(component).not.toMatch(/font-size:\s*[\d.]+px/);
      expect(component).not.toContain('.text-card-title');
      expect(component).not.toContain('.text-item-title');
    }

    const editor = source('../SurveyEditor.vue');
    expect(editor).toContain('<h1>{{ pageTitle }}</h1>');
    expect(editor).toContain('font-size: var(--font-size-sm)');

    const question = source('../components/survey/SurveyQuestionEditor.vue');
    expect(question).toContain('.survey-question-editor__option .el-input-number {\n  width: 100%;\n}');
    expect(question).toContain('white-space: nowrap');

    const tokens = source('../../../assets/tokens.css');
    const globalStyles = source('../../../assets/global.css');
    expect(tokens).toContain('--font-size-sm: 16px;');
    expect(tokens).toContain('--font-size-base: 18px;');
    expect(globalStyles).not.toContain('survey-editor');
    const surveyDetail = source('../../student/SurveyDetail.vue');
    expect(surveyDetail).toContain('<h1>{{ pageTitle }}</h1>');
  });

  it('编辑器章节区与答卷明细布局按规范内收', () => {
    const block = (source: string, marker: string): string => {
      const start = source.indexOf(marker);
      return source.slice(start, source.indexOf('}', start));
    };
    const editor = source('../SurveyEditor.vue');
    expect(editor).toContain('.survey-editor__section-anchor :deep(.el-collapse-item__header) {\n  padding-left: var(--space-4);\n  padding-right: var(--space-4);\n}');
    expect(block(editor, '.survey-editor__section-head {')).toContain('padding-left: var(--space-4);');
    expect(block(editor, '.survey-editor__section-head {')).toContain('padding-right: var(--space-4);');
    expect(block(editor, '.survey-editor__section-title {')).toContain('max-width: var(--survey-max-title);');
    expect(block(editor, '.survey-editor__section-head :deep(.el-select)')).toContain('max-width: var(--survey-max-select);');

    const question = source('../components/survey/SurveyQuestionEditor.vue');
    expect(block(question, '.survey-question-editor__stem {')).toContain('max-width: var(--survey-max-title);');
    expect(block(question, '.survey-question-editor__option-label {')).toContain('max-width: var(--survey-max-option);');
    expect(question).toContain('grid-template-columns: var(--survey-columns-question-head)');
    expect(question).toContain('.survey-question-editor__option .el-input-number {\n  width: 100%;\n}');
    expect(question).toContain('white-space: nowrap');

    const results = source('../SurveyResults.vue');
    expect(results).not.toContain('survey-results-page__table-body');
    expect(results).not.toContain('<AppTableCard>');
    expect(results).not.toContain('<el-table');
    expect(results).not.toContain('<AppListPagination');
    expect(results).toContain('<SurveyResultsPanel :results="result" :scope="scope" />');

    const tokens = source('../../../assets/tokens.css');
    const globalStyles = source('../../../assets/global.css');
    const layout = source('../../../assets/layout.css');
    expect(tokens).toContain('--space-4: 16px;');
    expect(tokens).not.toContain('survey-results-page__table-body');
    expect(globalStyles).not.toContain('survey-results-page__table-body');
    expect(layout).not.toContain('survey-results-page__table-body');
  });

  it('非表格区块统一使用 AppSectionCard，学生列表筛选工具条与表格容器除外', () => {
    const sectionConsumers = [
      '../SurveyEditor.vue',
      '../components/survey/SurveyResultsPanel.vue',
      '../../student/SurveyDetail.vue',
    ];
    for (const path of sectionConsumers) {
      const component = source(path);
      expect(component).toContain('AppSectionCard');
    }
    const studentList = source('../../student/Surveys.vue');
    expect(studentList).not.toContain('<el-tabs');
    expect(studentList).toContain('app-search-field');
    expect(studentList).toContain('清空筛选');
    expect(studentList).not.toContain('AppSectionCard');
    const editor = source('../SurveyEditor.vue');
    expect(editor).not.toContain('<AppTableCard>');
    const results = source('../SurveyResults.vue');
    expect(results).not.toContain('<AppTableCard>');
    expect(results).toContain('<AppToolbarCard>');
    expect(results).toContain('<SurveyResultsPanel :results="result" :scope="scope" />');
    expect(results).toContain('<AppEmptyState v-else :description="emptyDescription(\'noData\')" />');
  });

  it('页面级返回按钮已删除，回退统一由面包屑承担', () => {
    const pagePaths = [
      '../SurveyEditor.vue',
      '../SurveyResults.vue',
      '../SurveyQuestionLibrary.vue',
      '../../student/SurveyDetail.vue',
    ];
    for (const path of pagePaths) {
      const component = source(path);
      expect(component).not.toContain('返回列表');
      expect(component).not.toContain('返回问卷');
    }
  });

  it('矩阵章节标题唯一且非草稿受限态只读', () => {
    const matrix = source('../../../components/survey/MatrixSection.vue');
    expect(matrix).not.toContain('<h2>{{ section.title }}</h2>');
    const editor = source('../SurveyEditor.vue');
    expect(editor).toContain('const restricted = computed(() => !isNew.value && (');
    expect(editor).not.toContain("const viewing = computed(() => route.query.mode === 'view');");
    expect(editor).not.toContain('mode=view');
    expect(editor).toContain('<h3>{{ section.title }}</h3>');
  });

  it('问卷域裸尺寸走 token，弹窗宽度由 class 控制', () => {
    const tokens = source('../../../assets/tokens.css');
    for (const token of [
      '--survey-columns-basic',
      '--survey-columns-question-head',
      '--survey-columns-question-meta',
      '--survey-columns-matrix-option',
      '--survey-columns-matrix-group',
      '--survey-columns-library',
      '--survey-max-title',
      '--survey-max-select',
      '--survey-max-option',
      '--survey-dialog-library',
      '--survey-dialog-matrix',
    ]) {
      expect(tokens).toContain(token);
    }
    const componentPaths = [
      '../SurveyEditor.vue',
      '../SurveyQuestionLibrary.vue',
      '../components/survey/SurveyQuestionEditor.vue',
      '../components/survey/SurveyMatrixTemplateDialog.vue',
      '../components/survey/SurveyLibraryPicker.vue',
      '../components/survey/SurveyTargetSelector.vue',
      '../../student/Surveys.vue',
      '../../student/SurveyDetail.vue',
    ];
    for (const path of componentPaths) {
      const component = source(path);
      expect(component).not.toMatch(/^\s+max-width:\s*\d+px/m);
      expect(component).not.toMatch(/^\s+grid-template-columns:[^;]*\b\d+px/m);
      expect(component).not.toMatch(/width="\d+px"/);
    }
  });
});

describe('教师问卷逐份查看工作台约束', () => {
  it('薄壳只提供状态注入与 Panel，Panel 使用五槽 GradingWorkspace', () => {
    const shell = source('../SurveyResponseWorkspace.vue');
    expect(shell).toContain('<SurveyResponseWorkspacePanel />');
    expect(shell).toContain('provide(SurveyResponseWorkspaceKey, useSurveyResponseWorkspace())');
    expect(shell).not.toContain('<style');

    const panel = source('../components/survey/SurveyResponseWorkspacePanel.vue');
    for (const slot of ['headerMeta', 'headerActions', 'queue', 'detail', 'summary']) {
      expect(panel).toContain(`<template #${slot}>`);
    }
    expect(panel).toContain('<GradingWorkspace>');
    expect(panel).not.toContain('<AppTableCard');
    expect(panel).not.toContain('SurveyResultsPanel');
    expect(panel).toContain('class="grading-summary response-summary"');
    expect(panel).not.toContain('评分');
    expect(panel).toContain('仅查看，不可修改');
  });

  it('答卷按 100/页拉全量并合并，generation 在单次 fetch 开头自增一次', () => {
    const composable = source('../../../composables/useSurveyResponseWorkspace.ts');
    expect(composable).toContain('RESPONSE_PAGE_SIZE = 100');
    expect(composable).toContain('const generation = ++requestGeneration;');
    expect(composable).toContain('for (let page = 2; page <= totalPages; page += 1)');
    expect(composable).toContain('all.push(...result.list)');
    expect(composable.match(/const generation = \+\+requestGeneration;/g)).toHaveLength(1);
    expect(composable).toContain('if (generation !== requestGeneration) return;');
    expect(composable).toContain('onMounted');
    expect(composable).toContain('void fetchAll();');
    expect(composable).toContain('onUnmounted');
    expect(composable).toContain('listSurveyResponses(surveyId.value, { page: 1, pageSize: RESPONSE_PAGE_SIZE })');
    expect(composable).toContain('getSurveyDetail(surveyId.value)');
  });

  it('逐题只读复用渲染器与矩阵组件，题号来自 questionMeta', () => {
    const composable = source('../../../composables/useSurveyResponseWorkspace.ts');
    expect(composable).toContain('questionMeta(sections)');
    expect(composable).toContain('toSurveyAnswerMap');
    expect(composable).toContain('answeredCount');
    const panel = source('../components/survey/SurveyResponseWorkspacePanel.vue');
    expect(panel).toContain('<MatrixSection');
    expect(panel).toContain('readonly');
    expect(panel).toContain('resolveRenderer(question.type)');
    expect(panel).toContain(':model-value="p.answerValue(question, p.answerMap.value)"');
    expect(panel).toContain('<AppSectionCard');
    expect(composable).toContain('toRendererAnswerMap(sections.value');
  });

  it('矩阵题只读回显把统一数组存储收敛为单选字符串', () => {
    const sections: SurveySectionView[] = [{
      id: 1,
      title: '量表',
      sortOrder: 1,
      renderMode: SURVEY_RENDER_MODE.MATRIX,
      questions: [
        { id: 11, type: SURVEY_QUESTION_TYPE.SINGLE, stem: 'R1', options, required: true, scoringMode: 'LIKERT', optionScores: {} },
        { id: 12, type: SURVEY_QUESTION_TYPE.MULTI, stem: 'M1', options, required: false, scoringMode: 'NONE', optionScores: {} },
      ],
    }];
    const answers = [
      { questionId: 11, optionKeys: ['B'] },
      { questionId: 12, optionKeys: ['A'] },
    ];

    expect(toRendererAnswerMap(sections, answers)).toEqual({ 11: 'B', 12: ['A'] });
  });

  it('列表入口与上下份按钮语义唯一', () => {
    const list = source('../Surveys.vue');
    const results = list.indexOf('/results');
    const responses = list.indexOf('/responses');
    const copy = list.indexOf('copy(row.id)');
    expect(list).toContain('统计概览');
    expect(list).toContain('查看结果');
    expect(list).not.toContain('逐份查看');
    expect(results).toBeGreaterThan(0);
    expect(responses).toBeGreaterThan(results);
    expect(responses).toBeLessThan(copy);
    expect(list).toContain(':width="ACTION_COLUMN_WIDTHS.surveys"');
    expect(list).not.toMatch(/<el-table-column[^>]*label="操作"[^>]*width="(?:160|220|260|320|440)"/);

    const panel = source('../components/survey/SurveyResponseWorkspacePanel.vue');
    for (const label of ['查看统计', '上一份', '下一份']) {
      expect(panel).toContain(`<el-button link type="primary"`);
      expect(panel).toContain(`>${label}</el-button>`);
    }
    expect(panel).toContain(':disabled="!p.previousItem.value"');
    expect(panel).toContain(':disabled="!p.nextItem.value"');
  });

  it('答卷队列用共享组件并支持姓名/学号双字段筛选与内存分页', () => {
    const panel = source('../components/survey/SurveyResponseWorkspacePanel.vue');
    expect(panel).toContain('SubmissionQueue');
    expect(panel).toContain('summary-kind="answered"');
    expect(panel).toContain('AppListPagination');
    expect(panel).toContain('compact');
    expect(panel).not.toContain('SurveyResponseQueue');
    const sharedQueue = source('../components/workbench/SubmissionQueue.vue');
    expect(sharedQueue).toContain('studentName');
    expect(sharedQueue).toContain("'搜索姓名或学号'");
    expect(sharedQueue).toContain('--app-list-columns: var(--list-columns-score-simple)');
    const composable = source('../../../composables/useSurveyResponseWorkspace.ts');
    expect(composable).toContain('studentName.includes(needle)');
    expect(composable).toContain('studentNo.includes(needle)');
    expect(composable).toContain('pagedItems');
    expect(composable).toContain('setPageSize');
  });
});
