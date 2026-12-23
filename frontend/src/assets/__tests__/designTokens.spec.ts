import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ACTION_COLUMN_WIDTHS } from '../../utils/actionColumnWidth';

/**
 * 设计体系门禁（PRD FR-20 / FR-22 / 技术方案 §5.1）
 *
 * 20 条断言把「token 唯一来源、骨架类去重、断点收敛、图标统一、尺寸阶梯、排版归一、组件唯一化、按钮语义、间距与阴影收敛、表格边缘 / 表头 / 嵌套间距、全站表格操作列组件」变成可执行约束。
 * 历史遗留量记录在 designTokenBaseline.json，只允许下降；新增违规会直接让 npm test 失败。
 */

const SRC = fileURLToPath(new URL('../../', import.meta.url));
const BASELINE_PATH = fileURLToPath(new URL('./designTokenBaseline.json', import.meta.url));

/** 允许的断点集合（技术方案 §5.1 #4） */
const ALLOWED_BREAKPOINTS = [640, 768, 900, 1024, 1280];

/** 字号阶梯（2026-11-27 全站统一规格 TD1）：14 / 16 / 18 / 20 / 22 / 26 / 30 / 34 / 42 / 50 / 58 */
const FONT_SIZE_LADDER = [14, 16, 18, 20, 22, 26, 30, 34, 42, 50, 58];

/** 图标字号 24 按 PRD D17 固定；新阶梯不含 24，白名单保留供图标豁免 */
const FONT_SIZE_WHITELIST = [...FONT_SIZE_LADDER, 24];

/** 圆角阶梯（PRD D7）：999 / 16 / 12 / 8 / 6，另允许 0 */
const RADIUS_LADDER = [0, 6, 8, 12, 16, 999];

/** 6 个共享骨架类（技术方案 §3.6） */
const SKELETON_CLASSES = ['toolbar-card', 'table-card', 'identity-cell', 'summary-grid', 'state-card', 'toolbar-row'];

interface Baseline {
  version: number;
  generatedAt: string;
  views: {
    hexColorLiterals: number;
    importantCount: number;
    nonStandardBreakpoints: number[];
    elIconRefs: number;
    emptyStateLiterals: number;
  };
  skeletonDuplicatesOutsideAssets: number;
  nonStandardFontSizes: number[];
  nonStandardRadii: number[];
  /** 排版归一（FR-21D/FR-21E）：P3.1 后目标全 0 */
  fontSizeLiterals: number;
  nonStandardFontWeights: number;
  nonStandardLineHeights: number;
  nonStandardLetterSpacings: number;
}

/** 图标规则块选择器：块内 font-size 18/24px 与图标 reset（font-weight: normal、line-height: 1）整体豁免（PRD D17 / §5.1 #9） */
const ICON_BLOCK_SELECTORS = ['material-symbols-outlined', '.app-icon--sm', '.app-icon--md'];

/** #11 白名单：互斥状态分支导致同文件多个 h1 的显式例外（不写入基线 JSON） */
const H1_WHITELIST: Record<string, number> = {
  'views/student/components/ExamAnswerPanel.vue': 3, // 进行中 / 未开始 / 已完成三互斥分支各渲染一个 h1
};

/** 递归收集目录下所有文件（不跟随目录软链，仓库内无此场景） */
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });

const read = (file: string): string => readFileSync(file, 'utf8');

const viewsFiles = walk(join(SRC, 'views')).filter(file => file.endsWith('.vue'));
const uiFiles = walk(join(SRC, 'components/ui')).filter(file => file.endsWith('.vue'));
/** gate #9 / #10 额外纳入 views 下的共享 CSS（workbench.css 等），#7 / #8 维持原口径 */
const viewsCssFiles = walk(join(SRC, 'views')).filter(file => file.endsWith('.css'));
/** gate #7 / #8 扫描范围：assets/*.css（除 tokens）+ views/** + components/ui/** */
const styleScopeFiles = [
  join(SRC, 'assets/global.css'),
  join(SRC, 'assets/layout.css'),
  ...viewsFiles,
  ...uiFiles,
];
/** gate #6 扫描范围：src 下非 assets 文件 */
const skeletonScanFiles = walk(SRC).filter(
  file => !file.includes(`${sep}assets${sep}`) && /\.(vue|css)$/.test(file),
);

const countEmptyStates = (source: string): number =>
  matchAll(source, /<el-(?:empty|result)\b/g).length;

/** 空态计数范围：views/** + components/ui/**，排除 AppEmptyState.vue 自身实现 */
const emptyStateFiles = [...viewsFiles, ...uiFiles].filter(file => !file.endsWith('AppEmptyState.vue'));

const matchAll = (source: string, pattern: RegExp): RegExpMatchArray[] => Array.from(source.matchAll(pattern));

const countHexLiterals = (source: string): number => matchAll(source, /#[0-9A-Fa-f]{3,8}\b/g).length;

const countImportant = (source: string): number => matchAll(source, /!important/g).length;

const collectBreakpoints = (source: string): number[] =>
  matchAll(source, /@media\s*\(max-width:\s*(\d+)px\)/g).map(match => Number(match[1]));

const countElIconRefs = (source: string): number =>
  matchAll(source, /\bel-icon\b/g).length + matchAll(source, /@element-plus\/icons-vue/g).length;

const countSkeletonDuplicates = (source: string): number =>
  matchAll(source, new RegExp(`\\.(?:${SKELETON_CLASSES.join('|')})\\s*\\{`, 'g')).length;

/** 提取所有 px 字号，返回不在阶梯内的值 */
const collectNonStandardFontSizes = (source: string): number[] =>
  matchAll(source, /font-size:\s*([\d.]+)px/g)
    .map(match => Number(match[1]))
    .filter(size => !FONT_SIZE_WHITELIST.includes(size));

/** 提取所有 px 圆角（含多值写法），返回不在阶梯内的值；var()/百分比等表达式跳过 */
const collectNonStandardRadii = (source: string): number[] =>
  matchAll(source, /border-radius:\s*([^;]+);/g)
    .flatMap(match => {
      const value = match[1].trim();
      if (value.includes('var(') || value.includes('%')) return [];
      return matchAll(value, /([\d.]+)px/g).map(item => Number(item[1]));
    })
    .filter(radius => !RADIUS_LADDER.includes(radius));

/** 校验自定义属性右值（gate #7），返回违规行 */
const collectInvalidCustomProps = (source: string): string[] =>
  source.split('\n').flatMap((line, index) => {
    const match = line.match(/^\s*--([\w-]+)\s*:\s*(.+);/);
    if (!match || match[1].startsWith('el-')) return [];
    return match[2].trim().startsWith('var(') ? [] : [`L${index + 1}: ${line.trim()}`];
  });

/** 提取 .vue 文件内全部 <style> 块正文 */
const extractStyleBlocks = (source: string): string[] =>
  Array.from(source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)).map(match => match[1]);

interface RuleBlock {
  selector: string;
  body: string;
}

/** 递归展开 CSS 规则块（@media 内层规则块单独返回），供块上下文豁免判断 */
const splitRules = (css: string): RuleBlock[] => {
  const blocks: RuleBlock[] = [];
  let cursor = 0;
  while (cursor < css.length) {
    const open = css.indexOf('{', cursor);
    if (open < 0) break;
    const selector = css.slice(cursor, open).trim();
    let depth = 1;
    let close = open + 1;
    while (close < css.length && depth > 0) {
      if (css[close] === '{') depth++;
      else if (css[close] === '}') depth--;
      close++;
    }
    const body = css.slice(open + 1, close - 1);
    if (selector.startsWith('@') && !selector.startsWith('@font-face')) {
      blocks.push(...splitRules(body));
    } else {
      blocks.push({ selector, body });
    }
    cursor = close;
  }
  return blocks;
};

/** 块级豁免：@font-face（变量字体字重范围声明）与图标规则块（D17 图标尺寸 / reset） */
const isExemptBlock = (selector: string): boolean =>
  selector.startsWith('@font-face') || ICON_BLOCK_SELECTORS.some(item => selector.includes(item));

/** 字重 / 行高 / 字距白名单（FR-21E：var() 引用一律合法） */
const isLegalFontWeight = (value: string): boolean => /^(var\(|[4567]00\b)/.test(value);
const isLegalLineHeight = (value: string): boolean => /^(var\(|1\.15\b|1\.3\b|1\.5\b|1\.6\b)/.test(value);
const isLegalLetterSpacing = (value: string): boolean =>
  /^(var\(|normal\b|-0\.025em\b|0\.04em\b|0\.08em\b)/.test(value);

/** 排版归一测量（gate #9 / #10）：图标与 @font-face 块豁免后统计违规声明 */
const measureTypography = (source: string, isVue: boolean) => {
  const css = isVue ? extractStyleBlocks(source).join('\n') : source;
  let fontSizeLiterals = 0;
  let nonStandardFontWeights = 0;
  let nonStandardLineHeights = 0;
  let nonStandardLetterSpacings = 0;
  for (const block of splitRules(css)) {
    if (isExemptBlock(block.selector)) continue;
    fontSizeLiterals += matchAll(block.body, /font-size:\s*[\d.]+px/g).length;
    nonStandardFontWeights += matchAll(block.body, /font-weight:\s*([^;}\n]+)/g)
      .filter(match => !isLegalFontWeight(match[1].trim())).length;
    nonStandardLineHeights += matchAll(block.body, /line-height:\s*([^;}\n]+)/g)
      .filter(match => !isLegalLineHeight(match[1].trim())).length;
    nonStandardLetterSpacings += matchAll(block.body, /letter-spacing:\s*([^;}\n]+)/g)
      .filter(match => !isLegalLetterSpacing(match[1].trim())).length;
  }
  return { fontSizeLiterals, nonStandardFontWeights, nonStandardLineHeights, nonStandardLetterSpacings };
};

const measure = (): Omit<Baseline, 'version' | 'generatedAt'> => {
  const viewsSource = viewsFiles.map(read).join('\n');
  const styleScopeSource = styleScopeFiles.map(read).join('\n');
  const skeletonScanSource = skeletonScanFiles.map(read).join('\n');

  return {
    views: {
      hexColorLiterals: countHexLiterals(viewsSource),
      importantCount: countImportant(viewsSource),
      nonStandardBreakpoints: [...new Set(collectBreakpoints(viewsSource))]
        .filter(value => !ALLOWED_BREAKPOINTS.includes(value))
        .sort((a, b) => a - b),
      elIconRefs: countElIconRefs(viewsSource),
      emptyStateLiterals: countEmptyStates(emptyStateFiles.map(read).join('\n')),
    },
    skeletonDuplicatesOutsideAssets: countSkeletonDuplicates(skeletonScanSource),
    nonStandardFontSizes: [...new Set(collectNonStandardFontSizes(styleScopeSource))].sort((a, b) => a - b),
    nonStandardRadii: [...new Set(collectNonStandardRadii(styleScopeSource))].sort((a, b) => a - b),
    ...[...styleScopeFiles, ...viewsCssFiles].reduce(
      (totals, file) => {
        const issues = measureTypography(read(file), file.endsWith('.vue'));
        return {
          fontSizeLiterals: totals.fontSizeLiterals + issues.fontSizeLiterals,
          nonStandardFontWeights: totals.nonStandardFontWeights + issues.nonStandardFontWeights,
          nonStandardLineHeights: totals.nonStandardLineHeights + issues.nonStandardLineHeights,
          nonStandardLetterSpacings: totals.nonStandardLetterSpacings + issues.nonStandardLetterSpacings,
        };
      },
      { fontSizeLiterals: 0, nonStandardFontWeights: 0, nonStandardLineHeights: 0, nonStandardLetterSpacings: 0 },
    ),
  };
};

/**
 * 基线写入模式：DESIGN_TOKEN_BASELINE_WRITE=1 时重新测量并覆盖 JSON。
 * 正常 npm test 只读不写，人工 review diff 时只允许数值下降。
 */
if (process.env.DESIGN_TOKEN_BASELINE_WRITE === '1') {
  const measured = measure();
  const payload: Baseline = {
    version: 3,
    generatedAt: new Date().toISOString().slice(0, 10),
    ...measured,
  };
  writeFileSync(BASELINE_PATH, `${JSON.stringify(payload, null, 2)}\n`);
}

const baseline = JSON.parse(read(BASELINE_PATH)) as Baseline;

describe('设计体系门禁', () => {
  it('#1 tokens/layout 存在，main.ts 引入顺序为 EP → tokens → global → layout', () => {
    const tokensPath = join(SRC, 'assets/tokens.css');
    const layoutPath = join(SRC, 'assets/layout.css');
    expect(existsSync(tokensPath)).toBe(true);
    expect(existsSync(layoutPath)).toBe(true);

    const mainSource = read(join(SRC, 'main.ts'));
    const order = [
      'element-plus/theme-chalk/index.css',
      './assets/tokens.css',
      './assets/global.css',
      './assets/layout.css',
    ].map(item => mainSource.indexOf(item));

    expect(order.every(index => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('#2 views 十六进制颜色字面量不超过基线', () => {
    expect(measure().views.hexColorLiterals).toBeLessThanOrEqual(baseline.views.hexColorLiterals);
  });

  it('#3 views !important 数量不超过基线', () => {
    expect(measure().views.importantCount).toBeLessThanOrEqual(baseline.views.importantCount);
  });

  it('#4 断点只允许 640/768/900/1024/1280 或基线例外', () => {
    const extras = measure().views.nonStandardBreakpoints.filter(
      value => !ALLOWED_BREAKPOINTS.includes(value) && !baseline.views.nonStandardBreakpoints.includes(value),
    );
    expect(extras).toEqual([]);
  });

  it('#5 views 不再引用 Element Plus 图标组件', () => {
    expect(measure().views.elIconRefs).toBeLessThanOrEqual(baseline.views.elIconRefs);
  });

  it('#6 骨架类在 assets 之外无自定义定义', () => {
    expect(measure().skeletonDuplicatesOutsideAssets).toBeLessThanOrEqual(
      baseline.skeletonDuplicatesOutsideAssets,
    );
  });

  it('#7 tokens.css 之外的自定义属性右值必须以 var() 开头（豁免 --el-*）', () => {
    const violations = styleScopeFiles.flatMap(file =>
      collectInvalidCustomProps(read(file)).map(issue => `${file.replace(SRC, '')} ${issue}`),
    );
    expect(violations).toEqual([]);
  });

  it('#8 font-size / border-radius 属于阶梯或基线例外', () => {
    const measured = measure();
    const extraFontSizes = measured.nonStandardFontSizes.filter(
      value => !FONT_SIZE_WHITELIST.includes(value) && !baseline.nonStandardFontSizes.includes(value),
    );
    const extraRadii = measured.nonStandardRadii.filter(
      value => !RADIUS_LADDER.includes(value) && !baseline.nonStandardRadii.includes(value),
    );
    expect({ extraFontSizes, extraRadii }).toEqual({ extraFontSizes: [], extraRadii: [] });
  });

  it('#9 font-size 不得出现 px 字面量（图标块 18/24 豁免），不超过基线', () => {
    expect(measure().fontSizeLiterals).toBeLessThanOrEqual(baseline.fontSizeLiterals);
  });

  it('#10 字重 / 行高 / 字距取值属于白名单（var() / 400-700 / 4 档行高 / 4 态字距）', () => {
    const measured = measure();
    expect(measured.nonStandardFontWeights).toBeLessThanOrEqual(baseline.nonStandardFontWeights);
    expect(measured.nonStandardLineHeights).toBeLessThanOrEqual(baseline.nonStandardLineHeights);
    expect(measured.nonStandardLetterSpacings).toBeLessThanOrEqual(baseline.nonStandardLetterSpacings);
  });

  it('#11 标题层级唯一：无 h5/h6；每文件 h1 数不超过白名单；页头骨架为 workbench-header', () => {
    const problems: string[] = [];
    for (const file of [...viewsFiles, ...uiFiles]) {
      const source = read(file);
      const relative = file.replace(SRC, '').replace(/^[\\/]/, '');
      const h56Count = matchAll(source, /<h[56][\s>]/g).length;
      if (h56Count > 0) problems.push(`${relative}: h5/h6 x${h56Count}`);
      const h1Count = matchAll(source, /<h1[\s>]/g).length;
      const limit = H1_WHITELIST[relative] ?? 1;
      if (h1Count > limit) problems.push(`${relative}: h1 x${h1Count} > ${limit}`);
    }
    const globalCss = read(join(SRC, 'assets/global.css'));
    if (!/\.workbench-header\s*\{/.test(globalCss)) problems.push('global.css: 缺少 .workbench-header 骨架');
    if (!/\.workbench-header__main h1/.test(globalCss)) problems.push('global.css: 缺少 .workbench-header__main h1 标题规则');
    if (existsSync(join(SRC, 'components/ui/AppPageHeader.vue'))) problems.push('AppPageHeader.vue: 应已删除');
    expect(problems).toEqual([]);
  });

  it('#12 页头唯一性：components/ui 无零引用组件；全站无 page-header；labs-header-card 与 workbench-header 同现', () => {
    const problems: string[] = [];
    const allSources = walk(SRC).filter(file => /\.(vue|ts)$/.test(file) && !file.includes(`${sep}__tests__${sep}`));
    for (const file of uiFiles) {
      const name = file.split(sep).pop()!.replace('.vue', '');
      if (!allSources.some(item => item !== file && read(item).includes(name))) {
        problems.push(`${file.replace(SRC, '')}: components/ui 零引用组件`);
      }
    }
    const styleFiles = [
      ...viewsFiles,
      ...uiFiles,
      ...viewsCssFiles,
      join(SRC, 'assets/global.css'),
      join(SRC, 'assets/layout.css'),
    ];
    for (const file of styleFiles) {
      if (/\.page-header\b/.test(read(file))) problems.push(`${file.replace(SRC, '')}: 仍存在 .page-header 选择器`);
    }
    const labs = read(join(SRC, 'views/student/Labs.vue'));
    if (labs.includes('labs-header-card') && !labs.includes('workbench-header')) {
      problems.push('student/Labs.vue: labs-header-card 未与 workbench-header 同现');
    }
    expect(problems).toEqual([]);
  });

  it('#13 action-button 写法唯一：全站仅 ActionButton.vue 与 workbench.css 可出现', () => {
    const workbenchDir = join(SRC, 'views/teacher/components/workbench') + sep;
    const allowed = new Set([
      join(workbenchDir, 'ActionButton.vue'),
      join(workbenchDir, 'workbench.css'),
    ]);
    const violations = walk(SRC)
      .filter(file => /\.(vue|css)$/.test(file) && !file.includes(`${sep}__tests__${sep}`))
      .filter(file => !file.startsWith(workbenchDir) || !allowed.has(file))
      .filter(file => read(file).includes('action-button'))
      .map(file => file.replace(SRC, ''));
    expect(violations).toEqual([]);
  });

  it('#14 空态计数不超过基线（AppEmptyState 自身实现不计入）', () => {
    expect(measure().views.emptyStateLiterals).toBeLessThanOrEqual(baseline.views.emptyStateLiterals);
  });

  it('#15 字号阶梯与 EP 字号/尺寸变量由 tokens.css 单一来源供给', () => {
    const tokensSource = read(join(SRC, 'assets/tokens.css'));
    const declarationValue = (source: string, name: string): string | undefined =>
      matchAll(source, new RegExp(`--${name}:\\s*([^;]+);`, 'g'))[0]?.[1].trim();

    const ladderNames = ['xs', 'sm', 'base', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl'];
    const measuredLadder = ladderNames.map(name =>
      Number(matchAll(tokensSource, new RegExp(`--font-size-${name}:\\s*(\\d+)px`, 'g'))[0]?.[1] ?? NaN),
    );
    expect(measuredLadder).toEqual(FONT_SIZE_LADDER);

    const epTokens: Record<string, string> = {
      'el-font-size-extra-small': 'var(--font-size-xs)',
      'el-font-size-small': 'var(--font-size-sm)',
      'el-font-size-medium': 'var(--font-size-base)',
      'el-font-size-base': 'var(--font-size-base)',
      'el-font-size-large': 'var(--font-size-lg)',
      'el-font-size-extra-large': 'var(--font-size-xl)',
      'el-component-size': 'var(--control-height-md)',
      'el-component-size-small': 'var(--control-height-sm)',
      'el-component-size-large': 'var(--control-height-lg)',
    };
    for (const [name, value] of Object.entries(epTokens)) {
      expect(declarationValue(tokensSource, name), `--${name}`).toBe(value);
    }

    const globalRules = splitRules(read(join(SRC, 'assets/global.css')));
    const ruleSelectors = (selector: string): string[] =>
      selector
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .split(',')
        .map(item => item.trim())
        .filter(Boolean);
    const epComponentTokens: Array<[string[], string, string]> = [
      [['.el-tag'], '--el-tag-font-size', 'var(--el-font-size-sm)'],
      [['.el-checkbox'], '--el-checkbox-font-size', 'var(--el-font-size-base)'],
      [['.el-pagination'], '--el-pagination-font-size', 'var(--el-font-size-base)'],
      [['.el-select'], '--el-select-input-font-size', 'var(--el-font-size-base)'],
      [['.el-dialog'], '--el-dialog-content-font-size', 'var(--el-font-size-base)'],
      [['.el-collapse'], '--el-collapse-header-font-size', 'var(--el-font-size-base)'],
      [['.el-collapse'], '--el-collapse-content-font-size', 'var(--el-font-size-base)'],
      [['.el-alert'], '--el-alert-title-font-size', 'var(--el-font-size-base)'],
      [['.el-alert'], '--el-alert-description-font-size', 'var(--el-font-size-base)'],
      [
        ['.el-input-tag', '.el-input-tag--large', '.el-input-tag--small'],
        '--el-input-tag-font-size',
        'var(--el-font-size-base)',
      ],
      [['.el-message-box'], '--el-messagebox-error-font-size', 'var(--el-font-size-base)'],
    ];
    for (const [selectors, property, value] of epComponentTokens) {
      const matched = globalRules.some(
        rule =>
          selectors.some(selector => ruleSelectors(rule.selector).includes(selector)) &&
          matchAll(rule.body, new RegExp(`${property}:\\s*([^;]+);`, 'g')).some(hit => hit[1].trim() === value),
      );
      expect(matched, `${selectors.join(', ')} ${property}`).toBe(true);
    }
  });

  it('#16 按钮文案与间距圆角规格唯一：刷新/筛选重置/下载圆角 + 清单内 token 化', () => {
    const problems: string[] = [];
    const forbiddenRefreshLabels = [
      '刷新分析',
      '刷新数据',
      '刷新面板',
      '刷新考试列表',
      '刷新工作台',
      '刷新成绩',
      '刷新结果',
      '刷新列表',
      '刷新分布',
    ];
    const buttonFiles = [
      ...viewsFiles,
      ...walk(join(SRC, 'components')).filter(file => file.endsWith('.vue')),
    ].filter(file => !file.includes(`${sep}__tests__${sep}`));

    for (const file of buttonFiles) {
      const source = read(file);
      const fragments = [
        ...matchAll(source, /<el-button\b[^>]*>[\s\S]*?<\/el-button>/g).map(hit => hit[0]),
        ...matchAll(source, /<ActionButton\b[^>]*\/?>/g).map(hit => hit[0]),
      ];
      for (const fragment of fragments) {
        if (forbiddenRefreshLabels.some(label => fragment.includes(label))) {
          problems.push(`${file.replace(SRC, '')}: 刷新文案未收敛`);
        }
        if (fragment.includes('重置筛选')) {
          problems.push(`${file.replace(SRC, '')}: 筛选重置文案未收敛`);
        }
        if (/^<el-button[^>]*\bround\b[^>]*>[\s\S]*?下载/.test(fragment)) {
          problems.push(`${file.replace(SRC, '')}: 下载按钮不应使用 round`);
        }
      }
    }

    const spacingFiles = [
      'views/admin/Dashboard.vue',
      'views/admin/School.vue',
      'views/admin/Classes.vue',
      'views/admin/Students.vue',
      'views/admin/Schools.vue',
      'views/teacher/StudentLabSubmissions.vue',
      'views/teacher/LabItemAnswersWall.vue',
      'views/teacher/LabBlankRegradeBatch.vue',
      'views/teacher/LabSubmissionOverview.vue',
      'views/student/Dashboard.vue',
      'views/teacher/Surveys.vue',
      'views/teacher/SurveyEditor.vue',
      'views/teacher/SurveyResults.vue',
      'views/teacher/SurveyResponseWorkspace.vue',
      'views/teacher/components/survey/SurveyResponseWorkspacePanel.vue',
      'views/teacher/SurveyQuestionLibrary.vue',
      'views/teacher/components/survey/SurveyResultsPanel.vue',
      'views/teacher/components/survey/SurveyTargetSelector.vue',
      'views/teacher/components/survey/SurveyQuestionEditor.vue',
      'views/teacher/components/survey/SurveyLibraryPicker.vue',
      'views/teacher/components/survey/SurveyMatrixTemplateDialog.vue',
      'views/student/Surveys.vue',
      'views/student/SurveyDetail.vue',
      'components/survey/MatrixSection.vue',
    ].map(relative => join(SRC, relative));
    const spacingPattern =
      /\b((padding|margin)(-(top|right|bottom|left|inline|block))?|gap|border-radius):\s*[^;]*\b(\d+)px/g;
    for (const file of spacingFiles) {
      const source = read(file);
      const singleHairlineException =
        file.endsWith('Classes.vue') && matchAll(source, /gap:\s*1px;/g).length === 1;
      for (const match of matchAll(source, spacingPattern)) {
        const declaration = match[0];
        const isException = singleHairlineException && declaration === 'gap: 1px';
        if (!isException) {
          problems.push(`${file.replace(SRC, '')}: 间距/圆角仍有 px 字面量 ${declaration}`);
        }
      }
    }

    expect(problems).toEqual([]);
  });

  /** FR-1 / FR-3：问卷域 60 处按钮（含页头 ActionButton）按 D1 四类唯一落地；同文案跨页不得分叉。 */
  it('#17 问卷按钮变体与同文案唯一', () => {
    const surveyButtonFiles = [
      'views/teacher/Surveys.vue',
      'views/teacher/SurveyEditor.vue',
      'views/teacher/SurveyQuestionLibrary.vue',
      'views/teacher/SurveyResults.vue',
      'views/teacher/SurveyResponseWorkspace.vue',
      'views/teacher/components/survey/SurveyResponseWorkspacePanel.vue',
      'views/teacher/components/survey/SurveyResultsPanel.vue',
      'views/teacher/components/survey/SurveyTargetSelector.vue',
      'views/teacher/components/survey/SurveyLibraryPicker.vue',
      'views/teacher/components/survey/SurveyMatrixTemplateDialog.vue',
      'views/teacher/components/survey/SurveyQuestionEditor.vue',
      'views/student/Surveys.vue',
      'views/student/SurveyDetail.vue',
      'components/survey/MatrixSection.vue',
    ].map(relative => join(SRC, relative));

    const expected: Array<[string, string, number]> = [
      ['题目库', 'link:primary', 1],
      ['新建问卷', 'solid:primary', 1],
      ['查询', 'solid:primary', 2],
      ['清空筛选', 'link:primary', 2],
      ['编辑', 'link:primary', 2],
      ['统计概览', 'link:primary', 1],
      ['查看结果', 'link:primary', 1],
      ['查看统计', 'link:primary', 1],
      ['上一份', 'link:primary', 1],
      ['下一份', 'link:primary', 1],
      ['复制', 'link:primary', 1],
      ['发布', 'solid:primary', 2],
      ['关闭', 'link:danger', 2],
      ['重新加载', 'solid:primary', 0],
      ['保存草稿', 'solid:primary', 1],
      ['保存核查配置', 'link:primary', 1],
      ['清除配置', 'link:danger', 1],
      ['从题库选题', 'link:primary', 2],
      ['量表模板批量录入', 'link:primary', 1],
      ['新增普通章节', 'link:primary', 1],
      ['新增量表章节', 'link:primary', 1],
      ['章节锚点', 'link:primary', 2],
      ['删除章节', 'link:danger', 1],
      ['添加题目', 'link:primary', 2],
      ['删除', 'link:danger', 2],
      ['移除', 'link:danger', 2],
      ['新增选项', 'link:primary', 2],
      ['保存', 'solid:primary', 1],
      ['导出 CSV', 'link:primary', 1],
      ['重试', 'link:primary', 1],
      ['加入问卷', 'solid:primary', 1],
      ['新增档位', 'link:primary', 1],
      ['新增组', 'link:primary', 1],
      ['移除组', 'link:danger', 1],
      ['生成题目', 'solid:primary', 1],
      ['刷新', 'link:primary', 2],
      ['填写/查看', 'link:primary', 1],
      ['提交问卷', 'solid:primary', 2],
      ['取消', 'solid:default', 4],
      ['题目导航', 'solid:default', 1],
      ['题目导航项', 'solid:default', 1],
    ];
    const expectedVariant = new Map(expected.map(([label, variant]) => [label, variant]));
    const expectedCount = new Map(expected.map(([label, , count]) => [label, count]));
    const actualCount = new Map<string, number>();

    const normalizeLabel = (body: string): string => {
      const compact = body.replace(/\s+/g, ' ').trim();
      if (compact.includes('section.title')) return '章节锚点';
      if (compact.includes('group.key') || compact.includes('item.actionLabel') || compact.includes('row.actionLabel')) return '填写/查看';
      if (compact.includes('grid_view</span>题目导航')) return '题目导航';
      if (compact.includes('survey-map-item__index')) return '题目导航项';
      return compact;
    };
    const variantOf = (head: string): string => {
      const link = /\blink\b/.test(head);
      const type = head.match(/\btype="([^"]+)"/)?.[1] ?? 'default';
      return `${link ? 'link' : 'solid'}:${type}`;
    };

    let total = 0;
    for (const file of surveyButtonFiles) {
      const source = read(file);
      const fragments = [
        ...matchAll(source, /<el-button\b[\s\S]*?<\/el-button>/g).map(hit => hit[0]),
        ...matchAll(source, /<ActionButton\b[^>]*\/?>/g).map(hit => hit[0]),
      ];
      if (file.endsWith('MatrixSection.vue')) {
        expect(fragments, file).toHaveLength(0);
        continue;
      }
      for (const fragment of fragments) {
        total += 1;
        const actionButton = fragment.match(/^<ActionButton\b([^>]*)\/?>/)?.[1];
        let label: string;
        let variant: string;
        if (actionButton !== undefined) {
          label = actionButton.match(/\blabel="([^"]+)"/)?.[1] ?? '';
          const tone = actionButton.match(/\btone="([^"]+)"/)?.[1] ?? 'default';
          if (tone === 'ghost') variant = 'link:primary';
          else if (tone === 'warning') variant = 'link:danger';
          else variant = `solid:${tone === 'primary' || tone === 'success' ? 'primary' : 'default'}`;
        } else {
          const head = fragment.match(/^<el-button\b[^>]*>/)?.[0] ?? '';
          const body = fragment.slice(head.length).replace(/<\/el-button>$/, '');
          label = normalizeLabel(body);
          variant = variantOf(head);
        }
        expect(expectedVariant.has(label), `${file}: 未分类按钮 ${label}`).toBe(true);
        expect(variant, `${file}: ${label}`).toBe(expectedVariant.get(label));
        actualCount.set(label, (actualCount.get(label) ?? 0) + 1);
      }
    }

    expect(total).toBe(56);

    const actionButtonStyle = read(join(SRC, 'views/teacher/components/workbench/ActionButton.vue'));
    expect(actionButtonStyle).toContain('.action-button--ghost {');
    expect(actionButtonStyle).toContain('.action-button--primary,\n.action-button--success {');
    expect(actionButtonStyle).toContain('.action-button--warning {');
    expect(actionButtonStyle).toContain('.action-button--roomy {');
    expect(actionButtonStyle).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(actionButtonStyle).not.toMatch(/\b\d+px\b/);
    expect(actionButtonStyle).not.toContain('!important');
    expect(actionButtonStyle).not.toContain('box-shadow');
    expect(actionButtonStyle).toContain('<el-button');
    expect(actionButtonStyle).not.toContain('<button');

    for (const [label, count] of expectedCount) {
      expect(actualCount.get(label) ?? 0, label).toBe(count);
    }

    const list = read(join(SRC, 'views/teacher/Surveys.vue'));
    const labelsInOrder = ['编辑', '统计概览', '查看结果', '复制', '发布', '关闭'];
    const positions = labelsInOrder.map(label => list.indexOf(`>${label}</el-button>`));
    expect(positions.every((position, index) => position >= 0 && (index === 0 || position > positions[index - 1]))).toBe(true);
  });

  /** FR-10：仅实心主按钮用共享轻阴影；link 保持无阴影，问卷 SFC 不写局部覆盖。 */
  it('#18 实心主按钮阴影', () => {
    const layout = read(join(SRC, 'assets/layout.css'));
    const tokens = read(join(SRC, 'assets/tokens.css'));
    const surveyButtonFiles = [
      'views/teacher/Surveys.vue',
      'views/teacher/SurveyEditor.vue',
      'views/teacher/SurveyQuestionLibrary.vue',
      'views/teacher/SurveyResults.vue',
      'views/teacher/SurveyResponseWorkspace.vue',
      'views/teacher/components/survey/SurveyResponseWorkspacePanel.vue',
      'views/teacher/components/survey/SurveyResultsPanel.vue',
      'views/teacher/components/survey/SurveyTargetSelector.vue',
      'views/teacher/components/survey/SurveyLibraryPicker.vue',
      'views/teacher/components/survey/SurveyMatrixTemplateDialog.vue',
      'views/teacher/components/survey/SurveyQuestionEditor.vue',
      'views/student/Surveys.vue',
      'views/student/SurveyDetail.vue',
      'components/survey/MatrixSection.vue',
      'views/admin/Students.vue',
      'views/admin/Dashboard.vue',
      'views/admin/School.vue',
    ].map(relative => join(SRC, relative));

    expect(layout).toContain('.el-button--primary:not(.is-link) { box-shadow: var(--shadow-sm); }');
    expect(layout).not.toMatch(/\.el-button--primary:not\(\.is-link\)\s*\{[^}]*!important/);
    expect(tokens).toContain('--shadow-sm: 0 1px 3px rgba(0, 0, 0, .08);');
    for (const file of surveyButtonFiles) {
      expect(read(file), file).not.toContain('box-shadow');
    }
  });

  /** #19：表格边缘、表头 nowrap 与嵌套间距只由共享层提供。 */
  it('#19 表格边缘与嵌套间距', () => {
    const cssBlock = (source: string, selector: string): string => {
      const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const match = source.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
      expect(match, selector).not.toBeNull();
      return match?.[1] ?? '';
    };

    const layout = read(join(SRC, 'assets/layout.css'));
    const globalStyles = read(join(SRC, 'assets/global.css'));
    const tableCard = cssBlock(layout, '.table-card');
    expect(tableCard).toContain('padding: 0 var(--space-4) var(--space-2);');
    expect(tableCard).toContain('border-radius: var(--radius-md);');
    expect(tableCard).not.toContain('!important');

    const tableHeader = cssBlock(layout, '.app-table-card__header');
    expect(tableHeader).toContain('padding: var(--space-3) 0;');
    expect(tableHeader).not.toContain('padding: 14px 16px;');
    expect(tableHeader).not.toMatch(/(^|;\s*)padding:\s*[^;]*\b\d+px\b/);

    expect(cssBlock(globalStyles, '.el-table')).not.toContain('border-radius: var(--radius-lg) !important;');
    const innerTable = cssBlock(globalStyles, '.table-card .el-table');
    expect(innerTable).toContain('border-radius: 0;');
    expect(innerTable).not.toContain('!important');

    const headerTh = cssBlock(globalStyles, '.el-table th.el-table__cell');
    expect(headerTh).toContain('font-size: var(--table-header-font-size) !important;');
    expect(headerTh).toContain('color: var(--table-header-text) !important;');
    expect(headerTh).toContain('font-weight: var(--table-header-font-weight) !important;');

    const headerCell = cssBlock(globalStyles, '.el-table th.el-table__cell > .cell');
    expect(headerCell).toContain('white-space: nowrap;');
    expect(headerCell).toContain('padding: 0 var(--space-1);');
    expect(headerCell).not.toContain('!important');

    expect(cssBlock(globalStyles, '.el-collapse-item__content')).toContain('padding-bottom: 0;');

    let sequenceColumns = 0;
    for (const file of walk(SRC).filter(path => path.endsWith('.vue'))) {
      for (const match of matchAll(read(file), /<el-table-column\b[^>]*>/g)) {
        if (match[0].includes('label="序号"')) {
          sequenceColumns += 1;
          expect(match[0], file).toContain('width="48"');
        }
      }
    }
    expect(sequenceColumns).toBe(40);

    const tableCardFiles = [
      'views/admin/AuditLogs.vue',
      'views/admin/Classes.vue',
      'views/admin/Schools.vue',
      'views/admin/Students.vue',
      'views/admin/Subjects.vue',
      'views/admin/Teachers.vue',
      'views/teacher/LabSubmissionOverview.vue',
      'views/teacher/Questions.vue',
      'views/teacher/SurveyQuestionLibrary.vue',
      'views/teacher/Surveys.vue',
      'views/teacher/components/survey/SurveyLibraryPicker.vue',
      'views/teacher/components/survey/SurveyResultsPanel.vue',
    ].map(relative => join(SRC, relative));
    for (const file of tableCardFiles) {
      expect(read(file), file).toContain('<AppTableCard');
    }

    const surveyResults = read(join(SRC, 'views/teacher/SurveyResults.vue'));
    expect(surveyResults).not.toContain('survey-results-page__table-body');
    expect(surveyResults).not.toContain('<AppTableCard');
    expect(surveyResults).not.toContain('<el-tabs');

    const editor = read(join(SRC, 'views/teacher/SurveyEditor.vue'));
    const sectionBody = cssBlock(editor, '.survey-editor__section-body');
    expect(sectionBody).toContain('padding: 0 var(--space-4) var(--space-4);');
    expect(sectionBody).toContain('gap: var(--space-3);');
    const viewSection = cssBlock(editor, '.survey-editor__view-section');
    expect(viewSection).toContain('padding: 0;');
    expect(viewSection).not.toContain('border:');
    expect(viewSection).not.toContain('border-radius:');
    expect(viewSection).not.toContain('background:');

    const question = read(join(SRC, 'views/teacher/components/survey/SurveyQuestionEditor.vue'));
    const questionRoot = cssBlock(question, '.survey-question-editor');
    expect(questionRoot).toContain('padding: 0;');
    expect(questionRoot).not.toContain('border:');
    expect(questionRoot).not.toContain('border-radius:');
    expect(questionRoot).not.toContain('background:');

    const resultsPanel = read(join(SRC, 'views/teacher/components/survey/SurveyResultsPanel.vue'));
    const questionCard = cssBlock(resultsPanel, '.survey-results-panel__question-card');
    expect(questionCard).toContain('gap: var(--space-3);');
    expect(questionCard).not.toContain('border-top:');
    expect(questionCard).not.toContain('padding:');
  });

  /** #20：全站表格操作列动态纳管，按钮组件 / 语义 / 尺寸只由 L1 与 AppActionCell 提供。 */
  it('#20 全站表格操作列与按钮组件', () => {
    const cssBlock = (source: string, selector: string): string => {
      const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const match = source.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
      expect(match, selector).not.toBeNull();
      return match?.[1] ?? '';
    };

    const actionCell = read(join(SRC, 'components/ui/AppActionCell.vue'));
    expect(actionCell).toContain('class="app-action-cell app-action-cell--tight"');
    expect(actionCell).not.toContain('<style');

    const layout = read(join(SRC, 'assets/layout.css'));
    const tokens = read(join(SRC, 'assets/tokens.css'));
    expect(cssBlock(layout, '.app-list-head > span')).toContain('white-space: nowrap;');
    expect(cssBlock(layout, '.app-list-index')).toContain('white-space: nowrap;');
    expect(cssBlock(layout, '.app-action-cell')).toContain('gap: var(--space-2);');
    expect(cssBlock(layout, '.app-action-cell--tight')).toContain('gap: var(--space-1);');
    expect(cssBlock(layout, '.app-action-cell .el-button')).toContain('min-height: var(--control-height-md);');
    expect(cssBlock(layout, '.app-action-cell .el-button + .el-button')).toContain('margin-left: 0;');
    expect(tokens).toContain('--control-height-md: 38px;');
    expect(matchAll(layout, /\.el-button--primary:not\(\.is-link\)\s*\{[^}]*box-shadow:/g)).toHaveLength(1);

    const strategySource = read(join(SRC, 'views/teacher/components/workbench/taskActionStrategies.ts'));
    for (const token of [
      "steps: 'link-primary'",
      "viewResult: 'link-primary'",
      "edit: 'link-primary'",
      "copy: 'link-primary'",
      "publish: 'solid-primary'",
      "close: 'link-danger'",
      'actionButtonProps',
    ]) {
      expect(strategySource, token).toContain(token);
    }

    const listPanels = [
      'views/teacher/components/HomeworkListPanel.vue',
      'views/teacher/components/ExamListPanel.vue',
      'views/teacher/components/LabListPanel.vue',
    ];
    for (const relative of listPanels) {
      const source = read(join(SRC, relative));
      expect(source, relative).not.toContain('class="workbench-table-card"');
      expect(source, relative).not.toContain('workbench-actions');
    }

    const expectedButtonVariants = new Map<string, string>([
      ['编辑', 'link:primary'],
      ['查看', 'link:primary'],
      ['结果', 'link:primary'],
      ['详情', 'link:primary'],
      ['复制', 'link:primary'],
      ['查看 JSON', 'link:primary'],
      ['小节', 'link:primary'],
      ['预览', 'link:primary'],
      ['更多', 'link:primary'],
      ['启用', 'link:primary'],
      ['恢复', 'link:primary'],
      ['重置密码', 'link:primary'],
      ['刷新', 'link:primary'],
      ['重判', 'link:primary'],
      ['确认', 'link:primary'],
      ['采纳参考分', 'link:primary'],
      ['查看名单', 'link:primary'],
      ['批改报告', 'link:primary'],
      ['实验报告', 'link:primary'],
      ['编辑题目', 'link:primary'],
      ['复制编码', 'link:primary'],
      ['发布', 'solid:primary'],
      ['提交', 'solid:primary'],
      ['关闭', 'link:danger'],
      ['停用', 'link:danger'],
      ['归档', 'link:danger'],
      ['下架', 'link:danger'],
      ['删除', 'link:danger'],
      ['删除题目', 'link:danger'],
      ['取消授权', 'link:danger'],
    ]);
    const buttonVariantOf = (head: string): string => {
      const link = /\blink\b/.test(head);
      const type = head.match(/\btype="([^"]+)"/)?.[1] ?? 'default';
      return `${link ? 'link' : 'solid'}:${type}`;
    };
    const staticLabelOf = (fragment: string): string => {
      const head = fragment.match(/^<el-button\b[^>]*>/)?.[0] ?? '';
      const title = head.match(/\btitle="([^"]+)"/)?.[1];
      if (title) return title;
      const body = fragment.slice(head.length).replace(/<\/el-button>$/, '');
      return body.replace(/<[^>]*>/g, ' ').replace(/\{\{[^}]*\}\}/g, ' ').replace(/\s+/g, ' ').trim();
    };

    const tableFiles = walk(SRC)
      .filter(file => file.endsWith('.vue') && read(file).includes('<el-table'));
    let actionBlocks = 0;
    const existingImportantCounts: Record<string, number> = {
      'views/teacher/components/LabListPanel.vue': 0,
    };
    for (const file of tableFiles) {
      const source = read(file);
      const relative = file.replace(SRC, '').replace(/^[\\/]/, '');
      const blocks = matchAll(source, /<el-table\b[\s\S]*?<\/el-table>/g).map(hit => hit[0]);
      for (const block of blocks) {
        const operationColumns = matchAll(block, /<el-table-column\b([^>]*)>([\s\S]*?)<\/el-table-column>/g);
        const labelOfColumn = (attrs: string): string => attrs.match(/label="([^"]*)"/)?.[1] ?? '';
        const hasNativeOperationButton = operationColumns.some(
          column => labelOfColumn(column[1]).includes('操作') && /<button\b/.test(column[2]),
        );
        if (!/<el-button\b|<ActionButton\b/.test(block) && !hasNativeOperationButton) continue;
        actionBlocks += 1;
        expect(block, `${relative}: 表格操作按钮必须包在 AppActionCell 中`).toContain('<AppActionCell');
        expect(block, `${relative}: 表格操作列不得使用 ActionButton`).not.toContain('<ActionButton');
        expect(block, `${relative}: 表格操作列不得使用 roomy`).not.toContain('size="roomy"');
        for (const column of operationColumns) {
          if (labelOfColumn(column[1]).includes('操作')) {
            expect(column[2], `${relative}: 操作列不得残留原生 button`).not.toContain('<button');
          }
        }
        for (const fragment of matchAll(block, /<el-button\b[\s\S]*?<\/el-button>/g)) {
          const label = staticLabelOf(fragment[0]);
          const expected = expectedButtonVariants.get(label);
          if (expected) {
            const head = fragment[0].match(/^<el-button\b[^>]*>/)?.[0] ?? '';
            expect(buttonVariantOf(head), `${relative}: ${label}`).toBe(expected);
          }
        }
      }

      const scoped = matchAll(source, /<style[^>]*scoped[^>]*>([\s\S]*?)<\/style>/g)
        .map(hit => hit[1])
        .join('\n');
      for (const selector of ['.el-table', '.el-table__cell', '.cell', '.app-action-cell']) {
        const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        expect(scoped, `${relative}: scoped 不得覆盖 ${selector} 的全局规格`).not.toMatch(
          new RegExp(`${escaped}[^{}]*\\{[^}]*(?:white-space|padding|gap|margin-left):`),
        );
      }
      expect(countImportant(source), `${relative}: 不新增 !important`).toBe(existingImportantCounts[relative] ?? 0);
    }
    expect(actionBlocks).toBeGreaterThan(0);

    const auditLogs = read(join(SRC, 'views/admin/AuditLogs.vue'));
    expect(auditLogs).toContain('<AppActionCell');
    const classes = read(join(SRC, 'views/admin/Classes.vue'));
    expect(matchAll(classes, /<AppActionCell\b/g).length).toBeGreaterThanOrEqual(2);
    for (const relative of [
      'views/admin/Subjects.vue',
      'views/admin/Teachers.vue',
      'views/admin/Students.vue',
      'views/admin/Schools.vue',
      'views/admin/Classes.vue',
      'views/admin/components/PlatformContentPanel.vue',
    ]) {
      const source = read(join(SRC, relative));
      for (const block of matchAll(source, /<el-table\b[\s\S]*?<\/el-table>/g)) {
        expect(block[0], relative).not.toMatch(/\btype="(warning|success)"/);
      }
    }

    let sequenceColumns = 0;
    for (const file of tableFiles) {
      for (const match of matchAll(read(file), /<el-table-column\b[^>]*>/g)) {
        if (match[0].includes('label="序号"')) {
          sequenceColumns += 1;
          expect(match[0], file).toContain('width="48"');
        }
      }
    }
    expect(sequenceColumns).toBe(40);
  });

  it('#21 操作列宽度来自 manifest 且保留左对齐右固定', () => {
    const expectedWidths: Record<string, number> = {
      surveys: 352,
      questions: 232,
      labList: 352,
      examList: 272,
      homeworkList: 272,
      labReportBatchGrade: 216,
      labBlankRegradeBatch: 160,
      labSubmissionOverview: 184,
      surveyQuestionLibrary: 112,
      participation: 104,
      adminStudents: 200,
      adminTeachers: 112,
      adminClasses: 160,
      adminSubjects: 112,
      adminSchools: 72,
      platformSubjects: 72,
      platformTextbooks: 72,
      platformCourses: 232,
      platformCredits: 104,
    };
    for (const [key, width] of Object.entries(expectedWidths)) {
      expect(ACTION_COLUMN_WIDTHS[key as keyof typeof ACTION_COLUMN_WIDTHS], key).toBe(width);
    }

    const bindings: Record<string, string[]> = {
      'views/teacher/Surveys.vue': ['surveys'],
      'views/teacher/Questions.vue': ['questions'],
      'views/teacher/components/LabListPanel.vue': ['labList'],
      'views/teacher/components/ExamListPanel.vue': ['examList'],
      'views/teacher/components/HomeworkListPanel.vue': ['homeworkList'],
      'views/teacher/LabReportBatchGrade.vue': ['labReportBatchGrade'],
      'views/teacher/LabBlankRegradeBatch.vue': ['labBlankRegradeBatch'],
      'views/teacher/LabSubmissionOverview.vue': ['labSubmissionOverview'],
      'views/teacher/SurveyQuestionLibrary.vue': ['surveyQuestionLibrary'],
      'views/teacher/components/ParticipationPanel.vue': ['participation'],
      'views/admin/Students.vue': ['adminStudents'],
      'views/admin/Teachers.vue': ['adminTeachers'],
      'views/admin/Classes.vue': ['adminClasses'],
      'views/admin/Subjects.vue': ['adminSubjects'],
      'views/admin/Schools.vue': ['adminSchools'],
      'views/admin/components/PlatformContentPanel.vue': [
        'platformSubjects',
        'platformTextbooks',
        'platformCourses',
        'platformCredits',
      ],
    };
    for (const [relative, keys] of Object.entries(bindings)) {
      const source = read(join(SRC, relative));
      expect(source, relative).toContain("import { ACTION_COLUMN_WIDTHS } from '@/utils/actionColumnWidth';");
      const columns = matchAll(source, /<el-table-column\b[^>]*label="(?:操作|批改操作)"[^>]*>/g).map(hit => hit[0]);
      expect(columns.length, relative).toBe(keys.length);
      columns.forEach((column, index) => {
        const key = keys[index];
        expect(column, `${relative} #${index + 1}`).toContain(`:width="ACTION_COLUMN_WIDTHS.${key}"`);
        expect(column, `${relative} #${index + 1}`).toContain('align="left"');
        expect(column, `${relative} #${index + 1}`).toContain('fixed="right"');
        expect(column, `${relative} #${index + 1}`).not.toMatch(/width="(?:160|220|320|440)"/);
      });
    }
  });

  /** D7 / D8 / I6 / I8 / I9：卡片规格、嵌套块、状态空态与图标字号例外点名。 */
  it('#22 卡片 / 嵌套块 / 状态空态 / 图标字号例外', () => {
    const cssBlock = (source: string, selector: string): string => {
      const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const found = source.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
      expect(found, selector).not.toBeNull();
      return found?.[1] ?? '';
    };
    const layout = read(join(SRC, 'assets/layout.css'));
    for (const selector of ['.toolbar-card', '.table-card', '.app-section-card']) {
      const block = cssBlock(layout, selector);
      expect(block, selector).toContain('border: 1px solid var(--color-border);');
      expect(block, selector).toContain('border-radius: var(--radius-md);');
      // 1px 仅用于 border 发丝线；尺寸 / 间距 / 圆角一律 token
      expect(block, selector).not.toMatch(/\b(padding|margin|gap|border-radius):\s*[^;]*\b\d+px\b/);
    }
    expect(cssBlock(layout, '.app-section-card__body')).toContain('gap: var(--space-3);');

    const dashboard = read(join(SRC, 'views/student/Dashboard.vue'));
    expect(dashboard).not.toContain('<el-card class="student-card"');
    const scores = read(join(SRC, 'views/student/components/ScoresPanel.vue'));
    expect(matchAll(scores, /<AppTableCard\b/g)).toHaveLength(4);
    expect(scores).not.toContain('<el-card class="scores-card"');
    expect(scores).not.toMatch(/\.group-section\s*\{[^}]*(border:|background:|border-radius:|padding:)/);

    const materials = read(join(SRC, 'views/student/Materials.vue'));
    expect(materials).toContain('<AppErrorState v-if="loadError"');
    expect(materials).toContain('@retry="fetchData"');
    const errorState = read(join(SRC, 'components/ui/AppErrorState.vue'));
    expect(errorState).toContain('tone="error" :title="EMPTY_COPY.loadFailed.title"');
    expect(errorState).toContain('<el-button type="primary" @click="emit(\'retry\')">重新加载</el-button>');
    expect(materials).toMatch(/\.materials-summary-card__label\s*\{[^}]*color: var\(--color-text-primary\);/);

    for (const relative of ['views/teacher/Surveys.vue', 'views/teacher/SurveyQuestionLibrary.vue']) {
      const source = read(join(SRC, relative));
      expect(source.indexOf('<AppEmptyState'), relative).toBeLessThan(source.indexOf('<AppTableCard'));
    }

    // D8：文本字号必须 token 化；保留的 px 字面量只能落在 ICON_BLOCK_SELECTORS 点名的图标块内
    expect(layout).toContain('图标尺寸例外（D8 / PRD D17');
    expect(layout).toContain('.app-icon--sm {\n  font-size: 18px;\n}');
    expect(layout).toContain('.app-icon--md {\n  font-size: 24px;\n}');
    const globalStyles = read(join(SRC, 'assets/global.css'));
    expect(globalStyles).toContain('D8 图标例外：24px');
    expect(materials).toContain('designTokens.spec.ts ICON_BLOCK_SELECTORS 点名豁免');

    const pxFontViolations: string[] = [];
    for (const file of styleScopeFiles) {
      const css = file.endsWith('.vue') ? extractStyleBlocks(read(file)).join('\n') : read(file);
      for (const block of splitRules(css)) {
        if (matchAll(block.body, /font-size:\s*[\d.]+px/g).length === 0) continue;
        if (!ICON_BLOCK_SELECTORS.some(item => block.selector.includes(item))) {
          pxFontViolations.push(`${file.replace(SRC, '')} ${block.selector}`);
        }
      }
    }
    expect(pxFontViolations).toEqual([]);
  });

  /** D1 / D2 / D4 / D6 / I1 / I3 / I5：页头纯色、统计区 gap、搜索框与下拉等高、侧栏宽度 token。 */
  it('#23 学生工作台页头与筛选控件共享规格', () => {
    const cssBlock = (source: string, selector: string): string => {
      const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const found = source.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
      expect(found, selector).not.toBeNull();
      return found?.[1] ?? '';
    };
    const globalStyles = read(join(SRC, 'assets/global.css'));
    const layout = read(join(SRC, 'assets/layout.css'));
    const tokens = read(join(SRC, 'assets/tokens.css'));

    const header = cssBlock(globalStyles, '.workbench-header');
    expect(header).toContain('background: var(--color-surface);');
    expect(header).toContain('padding: var(--space-4);');
    expect(cssBlock(globalStyles, '.workbench-meta')).toContain('gap: var(--space-2);');
    expect(cssBlock(globalStyles, '.workbench-meta__item')).toContain('box-sizing: border-box;');

    expect(globalStyles).toContain(
      '.toolbar-card .el-select__wrapper {\n  min-height: var(--control-height-md);\n}',
    );
    expect(cssBlock(layout, '.toolbar-search.app-search-field')).not.toMatch(/\bborder:/);
    expect(cssBlock(layout, '.toolbar-search .el-input__wrapper')).toContain(
      'box-shadow: 0 0 0 1px var(--color-border) inset;',
    );
    expect(tokens).toContain('--content-reader-sidebar-width: 300px;');
  });

  /** D1 / D2 / I1：全站 spacing 与圆角裸 px 清零（tokens.css 是唯一允许裸值的源）。 */
  it('#24 全站间距与圆角无裸 px', () => {
    const allStyleFiles = walk(SRC).filter(
      file => /\.(vue|css)$/.test(file) && !file.includes(`${sep}__tests__${sep}`),
    );
    const spacingPattern =
      /\b((?:padding|margin)(?:-(?:top|right|bottom|left|inline|block))?|gap|border-radius):\s*[^;]*\b\d+px/g;
    const violations: string[] = [];
    for (const file of allStyleFiles) {
      const source = read(file);
      const css = file.endsWith('.vue') ? extractStyleBlocks(source).join('\n') : source;
      for (const match of matchAll(css, spacingPattern)) {
        violations.push(`${file.replace(SRC, '')}: ${match[0]}`);
      }
    }
    expect(violations).toEqual([]);
  });

  /** D7 / I6 / I9：三个新共享组件必须各有 ≥2 个真实引用。 */
  it('#25 新增共享组件均有真实引用', () => {
    const allSources = walk(SRC).filter(
      file => /\.(vue|ts)$/.test(file) && !file.includes(`${sep}__tests__${sep}`),
    );
    for (const name of ['AppFilterToolbar', 'AppErrorState', 'AppReadonlyAnchor']) {
      const refs = allSources.filter(
        file => !file.endsWith(`${name}.vue`) && read(file).includes(name),
      );
      expect(refs.length, name).toBeGreaterThanOrEqual(2);
    }
  });

  /** D6 / I5 / I12：空态文案只能来自 emptyStateCopy.ts，不得散落中文字面量。 */
  it('#26 空态文案来自单一来源', () => {
    const copySource = read(join(SRC, 'components/ui/emptyStateCopy.ts'));
    for (const key of ['loadFailed', 'noData', 'noSelection', 'noTodo']) {
      expect(copySource).toContain(`${key}:`);
    }

    const problems: string[] = [];
    const vueFiles = walk(SRC).filter(file => file.endsWith('.vue') && !file.includes(`${sep}__tests__${sep}`));
    for (const file of vueFiles) {
      const source = read(file);
      const relative = file.replace(SRC, '');
      if (/(?<!:)empty-text="[\u4e00-\u9fa5]/.test(source)) {
        problems.push(`${relative}: empty-text 中文字面量`);
      }
      if (/<AppEmptyState\b[^>]*?(?<!:)description="[\u4e00-\u9fa5]/.test(source)) {
        problems.push(`${relative}: AppEmptyState description 中文字面量`);
      }
      const hasCopyImport =
        source.includes("from '@/components/ui/emptyStateCopy'") ||
        source.includes("from './emptyStateCopy'");
      if (source.includes('emptyDescription(') && !hasCopyImport) {
        problems.push(`${relative}: emptyDescription 未从单一来源导入`);
      }
    }
    expect(problems).toEqual([]);
  });

  /** D5 / I4 / I10：全站按钮变体按文案唯一（含 ActionButton 展开变体与页头主 CTA 规格）。 */
  it('#27 全站按钮变体按文案唯一', () => {
    const buttonFiles = walk(SRC).filter(
      file => file.endsWith('.vue') && !file.includes(`${sep}__tests__${sep}`),
    );
    const expectedVariants = new Map<string, string>([
      ['刷新', 'link:primary'],
      ['重新加载', 'solid:primary'],
      ['清空筛选', 'link:primary'],
      ['上一个班级', 'link:primary'],
      ['下一个班级', 'link:primary'],
      ['从题库选题', 'link:primary'],
      ['关闭', 'link:danger'],
      ['取消', 'solid:default'],
      ['删除', 'link:danger'],
      ['实验报告', 'link:primary'],
      ['提交评分', 'solid:primary'],
      ['插入填空位', 'solid:primary'],
      ['新增选项', 'link:primary'],
      ['新增题目', 'solid:primary'],
      ['添加题目', 'link:primary'],
      ['清空', 'link:primary'],
      ['移除', 'link:danger'],
      ['采纳参考分', 'link:primary'],
      ['提交实验', 'solid:primary'],
    ]);
    const problems: string[] = [];
    const variantByLabel = new Map<string, Set<string>>();
    const record = (file: string, label: string, variant: string) => {
      if (!variantByLabel.has(label)) variantByLabel.set(label, new Set());
      variantByLabel.get(label)!.add(variant);
      const expected = expectedVariants.get(label);
      if (expected && variant !== expected) {
        problems.push(`${file.replace(SRC, '')}: ${label} 应为 ${expected}，实测 ${variant}`);
      }
    };

    for (const file of buttonFiles) {
      const source = read(file);
      const relative = file.replace(SRC, '');
      for (const match of matchAll(source, /<el-button\b[^>]*>[\s\S]*?<\/el-button>/g)) {
        const fragment = match[0];
        const head = fragment.match(/^<el-button\b[^>]*>/)?.[0] ?? '';
        const label = fragment.slice(head.length).replace(/<[^>]+>/g, '').trim();
        if (!label) continue;
        const link = /\blink\b/.test(head);
        const type = head.match(/\btype="([^"]+)"/)?.[1] ?? 'default';
        record(file, label, `${link ? 'link' : 'solid'}:${type}`);
        if (/\btype="success"\b/.test(head)) {
          problems.push(`${relative}: ${label} 不得使用 type="success"`);
        }
        if (label.includes('刷新') && !(link && type === 'primary')) {
          problems.push(`${relative}: ${label} 应为 link primary`);
        }
        if (label.includes('重新加载') && (link || type !== 'primary')) {
          problems.push(`${relative}: ${label} 应为实心 primary`);
        }
        if (label.includes('清空筛选') && !(link && type === 'primary')) {
          problems.push(`${relative}: ${label} 应为 link primary`);
        }
      }
      for (const match of matchAll(source, /<ActionButton\b[^>]*\/?>/g)) {
        const head = match[0];
        const label = head.match(/\blabel="([^"]+)"/)?.[1] ?? '';
        const tone = head.match(/\btone="([^"]+)"/)?.[1] ?? 'default';
        if (!label) continue;
        const variant = tone === 'warning'
          ? 'link:danger'
          : tone === 'ghost'
            ? 'link:primary'
            : `solid:${tone === 'primary' || tone === 'success' ? 'primary' : 'default'}`;
        record(file, label, variant);
      }
      for (const header of [
        ...matchAll(source, /<template #actions>([\s\S]*?)<\/template>/g).map(hit => hit[1]),
        ...matchAll(source, /<div class="[^"]*(?:workbench-header__actions|grading-header-actions|lab-steps-console__header-actions)[^"]*"[^>]*>([\s\S]*?)\n\s*<\/div>/g).map(hit => hit[1]),
      ]) {
        for (const head of matchAll(header, /<el-button\b[^>]*>/g).map(hit => hit[0])) {
          if (/\bclass="[^"]+"/.test(head)) {
            problems.push(`${relative}: 页头按钮不得使用自定义 class: ${head}`);
          }
          if (/\bplain\b/.test(head)) {
            problems.push(`${relative}: 页头按钮不得使用 plain: ${head}`);
          }
          if (/\bsize="roomy"\b/.test(head)) {
            problems.push(`${relative}: 页头按钮不得使用 size="roomy": ${head}`);
          }
        }
      }
      if (relative.includes('Questions.vue')) {
        if (source.includes('question-console__ghost-button') || source.includes('question-console__primary-button')) {
          problems.push(`${relative}: 页头自定义按钮 class 未清零`);
        }
      }
      if (/\.el-button-(?:--primary\s*)?\{[^}]*--el-button-bg-color/.test(source)) {
        problems.push(`${relative}: 不得局部覆盖 --el-button-bg-color`);
      }
    }
    for (const [label, variants] of variantByLabel) {
      if (expectedVariants.has(label) && variants.size > 1) {
        problems.push(`${label}: 同文案存在多种变体 ${[...variants].join(' / ')}`);
      }
    }
    expect(problems).toEqual([]);
  });

  /** D8 / I5：按钮相关 CSS 规则的 min-height / height 无裸 px。 */
  it('#28 按钮高度无裸 px', () => {
    const allStyleFiles = walk(SRC).filter(
      file => /\.(vue|css)$/.test(file) && !file.includes(`${sep}__tests__${sep}`),
    );
    const violations: string[] = [];
    for (const file of allStyleFiles) {
      const source = read(file);
      const css = file.endsWith('.vue') ? extractStyleBlocks(source).join('\n') : source;
      const rules = matchAll(css, /([^{}]+)\{([^}]*)\}/g);
      for (const rule of rules) {
        const selector = rule[1].replace(/\/\*[\s\S]*?\*\//g, '').trim();
        if (!/(?:button|action)/i.test(selector)) continue;
        for (const decl of matchAll(rule[2], /\b(min-height|height):\s*([^;]*)\b\d+px/g)) {
          violations.push(`${file.replace(SRC, '')}: ${selector} -> ${decl[0]}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  /** D1 / D8 / I1：tokens.css 是唯一允许裸色值的源；全站其余 .vue/.css 的 hex = 0。 */
  it('#29 tokens.css 之外无裸 hex', () => {
    const allStyleFiles = walk(SRC).filter(
      file => /\.(vue|css)$/.test(file)
        && !file.includes(`${sep}__tests__${sep}`)
        && !file.endsWith(`${sep}tokens.css`),
    );
    const violations: string[] = [];
    for (const file of allStyleFiles) {
      const source = read(file);
      const css = file.endsWith('.vue') ? extractStyleBlocks(source).join('\n') : source;
      for (const hit of matchAll(css, /#[0-9A-Fa-f]{3,8}\b/g)) {
        violations.push(`${file.replace(SRC, '')}: ${hit[0]}`);
      }
    }
    expect(violations).toEqual([]);
  });

  /** D2 / D4 / D8 / I3：尺寸声明无裸 px（媒体查询断点条件行豁免，tokens.css 是唯一裸值源）。 */
  it('#30 全站尺寸声明无裸 px', () => {
    const allStyleFiles = walk(SRC).filter(
      file => /\.(vue|css)$/.test(file)
        && !file.includes(`${sep}__tests__${sep}`)
        && !file.endsWith(`${sep}tokens.css`),
    );
    const sizePattern =
      /\b(width|height|max-width|min-width|max-height|min-height|grid-template-columns|grid-template-rows|flex-basis):\s*[^;]*\b\d+px/g;
    const violations: string[] = [];
    for (const file of allStyleFiles) {
      const source = read(file);
      const css = file.endsWith('.vue') ? extractStyleBlocks(source).join('\n') : source;
      for (const line of css.split('\n')) {
        if (/@media|@container/.test(line)) continue;
        for (const hit of matchAll(line, sizePattern)) {
          violations.push(`${file.replace(SRC, '')}: ${hit[0]}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  /** D3 / D8 / I4：全站按钮载体唯一为 el-button，模板无原生 <button>。 */
  it('#31 全站模板无原生 button', () => {
    const vueFiles = walk(SRC).filter(
      file => file.endsWith('.vue') && !file.includes(`${sep}__tests__${sep}`),
    );
    const violations: string[] = [];
    for (const file of vueFiles) {
      const template = read(file).replace(/<style[^>]*>[\s\S]*?<\/style>/g, '');
      for (const hit of matchAll(template, /<button\b/g)) {
        violations.push(`${file.replace(SRC, '')}: ${hit[0]}`);
      }
    }
    expect(violations).toEqual([]);
  });
});
