import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * 学生侧列表信息密度收敛 · 源码契约测试（技术方案 §6/§7/§11.3，T7 学生侧拆分）
 *
 * 仅覆盖本轮学生侧去重白名单的 4 个文件：
 *   - views/student/Dashboard.vue（最近资料表）
 *   - views/student/Materials.vue
 *   - views/student/components/ContentReaderPanel.vue
 *   - views/student/components/ScoresPanel.vue
 *
 * 断言：① 每个文件均有信息整合的变更证据；② 指定冗余文案与开发口径不存在；
 *      ③ 关键字段与主操作保留。真实交互与视觉由浏览器验收（A6）核对。
 */
const source = (relative: string): string => readFileSync(new URL(relative, import.meta.url), 'utf8');

const countOccurrences = (text: string, needle: string): number => text.split(needle).length - 1;

describe('学生侧列表信息密度收敛（源码契约）', () => {
  const dashboard = source('../Dashboard.vue');
  const materials = source('../Materials.vue');
  const reader = source('../components/ContentReaderPanel.vue');
  const scores = source('../components/ScoresPanel.vue');

  it('四个目标文件均有信息整合的变更证据（新结构存在且旧冗余结构消失）', () => {
    expect(dashboard).toContain('recent-material-cell');
    expect(materials).toContain('material-row-card__desc');
    expect(materials).not.toContain('material-row-card__tag');
    expect(reader).toContain('content-reader__group');
    expect(reader).not.toContain('content-reader__card');
    expect(scores).toContain('record-item');
    expect(scores).not.toContain('exam-record-card__footer');
  });

  describe('Dashboard.vue 最近资料表', () => {
    it('资料名称与类别整合为一个身份单元格，保留查看入口', () => {
      expect(dashboard).toContain('recent-material-cell__title');
      expect(dashboard).toContain('recent-material-cell__category');
      expect(dashboard).toContain('localizedMaterialCategory(row.category)');
      expect(dashboard).toContain("router.push('/student/materials')");
      expect(dashboard).toContain('>查看<');
    });

    it('KPI / 待办 / 快捷入口区域未改动', () => {
      expect(dashboard).toContain('待办任务');
      expect(dashboard).toContain('快捷入口');
      expect(dashboard).toContain('最近学习动态');
      expect(dashboard).toContain('localizedSummaryCards');
    });
  });

  describe('Materials.vue 资料卡去冗余', () => {
    it('保留标题、文件名、类别、文件可用状态与下载主操作', () => {
      expect(materials).toContain('row.title');
      expect(materials).toContain('row.fileName');
      expect(materials).toContain('row.category');
      expect(materials).toContain('visibilityLabel(row.visibility)');
      expect(materials).toContain('download(row.id, row.fileName)');
      expect(materials).toContain('下载资料');
    });

    it('说明最多 1 行', () => {
      expect(materials).toContain('material-row-card__desc');
      expect(materials).toContain('-webkit-line-clamp: 1');
    });

    it('删除“课程资料/待查看”“可直接下载到本地学习”等低价值重复提示与开发口径', () => {
      expect(materials).not.toContain('待查看');
      expect(materials).not.toContain('可直接下载到本地学习');
      expect(materials).not.toContain('material-row-card__tag');
      expect(materials).not.toContain('material-row-card__action-text');
      expect(materials).not.toContain('requirementLabel');
    });
  });

  describe('ContentReaderPanel.vue 阅读器', () => {
    it('小节导航压缩为紧凑层级并保留当前选中态与真实选择操作', () => {
      expect(reader).toContain('content-reader__group');
      expect(reader).toContain('content-reader__group-title');
      expect(reader).toContain('content-reader__sections');
      expect(reader).toContain('content-reader__section--active');
      expect(reader).toContain('isActive(group.coursewareId, section.sectionId)');
      expect(reader).toContain('onSelect(group, section.sectionId)');
    });

    it('课件标题只出现一次', () => {
      expect(countOccurrences(reader, 'coursewareTitle')).toBe(1);
    });

    it('正文阅读区不改行高、不截断', () => {
      expect(reader).toContain('line-height: var(--line-height-body)');
      expect(reader).not.toContain('-webkit-line-clamp');
      expect(reader).not.toContain('text-overflow: ellipsis');
    });
  });

  describe('ScoresPanel.vue 成绩记录收敛', () => {
    it('每条记录首行名称/类型/成绩，第二行评分时间', () => {
      expect(scores).toContain('record.businessName');
      expect(scores).toContain('typeLabel(record.businessType)');
      expect(scores).toContain('scoreText(record.score)');
      expect(scores).toContain('formatDateTime(record.gradedAt)');
      expect(scores).toContain('record-item__time');
      expect(scores).toContain('exam-record-card__time');
    });

    it('删除重复样本、重复类型与重复“已评分”标签，成绩只表达一次', () => {
      expect(scores).not.toContain('条样本');
      expect(scores).not.toContain('label="已评分"');
      expect(scores).not.toContain('exam-record-card__footer');
      // 记录行不再出现第二处原始分数渲染
      expect(scores).not.toContain('formatScore(record');
    });

    it('保留分组均分与最近评分主信息', () => {
      expect(scores).toContain('formatScore(section.avgScore)');
      expect(scores).toContain('section.scoreCount');
      expect(scores).toContain('recentHighlights');
    });
  });
});
