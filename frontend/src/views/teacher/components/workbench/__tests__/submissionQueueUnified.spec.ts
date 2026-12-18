import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = (relative: string): string =>
  readFileSync(new URL(relative, import.meta.url), 'utf8');
const queue = () => source('../SubmissionQueue.vue');
const types = () => source('../types.ts');

describe('四域左侧队列统一 · SubmissionQueue 能力', () => {
  it('申报 mode / summaryKind / showSearch 三个 prop，默认 mode=submission', () => {
    expect(queue()).toContain("mode?: 'submission' | 'question'");
    expect(queue()).toContain("summaryKind?: 'score' | 'answered' | 'question'");
    expect(queue()).toContain('showSearch?: boolean');
    expect(queue()).toContain("{ mode: 'submission', summaryKind: 'score', showSearch: undefined }");
  });

  it('两种 mode 的表头、搜索占位、空态文案各有唯一分支', () => {
    expect(queue()).toContain("isQuestion() ? '题项列表' : '提交队列'");
    expect(queue()).toContain("isQuestion() ? '题项' : '提交项'");
    expect(queue()).toContain("isQuestion() ? '搜索题项' : '搜索姓名或学号'");
    expect(queue()).toContain("isQuestion() ? '当前实验暂无题项' : '暂无提交记录'");
  });

  it('summaryKind 三分支覆盖 score / answered / question 摘要', () => {
    expect(queue()).toContain("summaryKind === 'score'");
    expect(queue()).toContain("summaryKind === 'answered'");
    expect(queue()).toContain("summaryKind === 'question' && item.questionMeta");
    expect(queue()).toContain('客观 {{ scoreText(item.objectiveScore) }} · 主观 {{ scoreText(item.manualScore) }} · 总分 {{ scoreText(item.totalScore) }}');
    expect(queue()).toContain('已答 {{ scoreText(item.answeredCount) }}/{{ scoreText(item.totalCount) }}');
  });

  it('三段式顺序：姓名 → 状态 → 摘要，且状态为空不渲染', () => {
    const src = queue();
    const name = src.indexOf('submission-queue__name');
    const status = src.indexOf('submission-queue__status');
    const scores = src.indexOf('submission-queue__scores');
    expect(name).toBeGreaterThan(-1);
    expect(status).toBeGreaterThan(name);
    expect(scores).toBeGreaterThan(status);
    expect(src).toContain("v-if=\"item.statusLabel\" class=\"submission-queue__status\"");
  });

  it('VM 可选字段向后兼容', () => {
    const src = types();
    expect(src).toContain('answeredCount?: number');
    expect(src).toContain('totalCount?: number');
    expect(src).toContain('submittedAt?: string');
    expect(src).toContain('questionMeta?: string');
    expect(src).toContain('draftFlag?: boolean');
    expect(src).toContain('integrityCount?: number | null');
  });
});
