import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * 质量核查题配置与口径契约的静态防回退断言。
 * 视觉达标须以 Stage 6 浏览器截图 / DOM computed 为准，本文件只证明源码结构未回退。
 */
const read = (relative: string) => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');

describe('问卷质量核查配置与统计口径契约', () => {
  it('types 定义唯一 scope 枚举与中文标签', () => {
    const types = read('../../../types/survey.ts');
    expect(types).toContain("export const SURVEY_RESULT_SCOPE = { ALL: 'ALL', VALID: 'VALID', INVALID: 'INVALID' } as const");
    expect(types).toContain('export type SurveyResultScope');
    expect(types).toContain('SCOPE_LABEL: Record<SurveyResultScope, string>');
    expect(types).toContain("ALL: '全部'");
    expect(types).toContain("VALID: '有效'");
    expect(types).toContain("INVALID: '无效'");
  });

  it('未配置核查题时有效/无效口径禁用且提示', () => {
    const results = read('../SurveyResults.vue');
    expect(results).toContain(':disabled="!result?.screeningConfigured"');
    expect(results).toContain('请先在编辑器配置核查题');
    expect(results).toContain('aria-label="统计口径"');
    expect(results).toContain(':aria-disabled="!result?.screeningConfigured ? \'true\' : undefined"');
    expect(results).toContain('class="survey-results-page__scope-hint"');
    expect(results).toContain('color: var(--color-text-primary)');
    expect(results).toContain("message === '请先在编辑器配置核查题'");
  });

  it('编辑器提供 SINGLE 题配置块与历史重算确认', () => {
    const editor = read('../SurveyEditor.vue');
    expect(editor).toContain('<AppSectionCard>');
    expect(editor).toContain('质量核查（可选）');
    expect(editor).toContain('singleChoiceQuestions');
    expect(editor).toContain('SURVEY_QUESTION_TYPE.SINGLE');
    expect(editor).toContain('clearScreeningConfig');
    expect(editor).toContain('type="danger"');
    expect(editor).toContain('ElMessageBox.confirm');
    expect(editor).toContain('修改后历史统计将按新配置重算，是否继续？');
    expect(editor).toContain('screeningQuestionId: form.value.screeningQuestionId ?? null');
    expect(editor).toContain('screeningValidOptionKeys: form.value.screeningValidOptionKeys ?? []');
  });

  it('后端 CSV 表头含核查结果/核查说明且 scope 端点校验', () => {
    const stats = read('../../../../../backend/src/main/java/com/opencode/teachingplatform/survey/service/SurveyStatsService.java');
    expect(stats).toContain('学号,提交时间,核查结果,核查说明');
    expect(stats).toContain('"未配置"');
    expect(stats).toContain('case "VALID" -> "有效"');
    expect(stats).toContain('case "INVALID" -> "无效"');
    const controller = read('../../../../../backend/src/main/java/com/opencode/teachingplatform/survey/controller/SurveyController.java');
    expect(controller).toContain('@RequestParam(defaultValue = "ALL") String scope');
  });
});
