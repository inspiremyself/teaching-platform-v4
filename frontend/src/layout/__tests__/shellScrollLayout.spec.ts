import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const read = (relative: string): string =>
  readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');

const ruleOf = (source: string, selector: string): string => {
  const start = source.indexOf(selector);
  expect(start, `未找到选择器 ${selector}`).toBeGreaterThanOrEqual(0);
  return source.slice(start, source.indexOf('}', start) + 1);
};

describe('全端壳层滚动稳定性', () => {
  it('html 预留稳定滚动槽', () => {
    const globalCss = read('../../assets/global.css');
    const htmlRule = ruleOf(globalCss, 'html {');
    expect(htmlRule).toContain('scrollbar-gutter: stable');
    expect(htmlRule).toContain('overflow-y: scroll');
    expect(globalCss).toContain('::-webkit-scrollbar { width: var(--size-6); height: var(--size-6); }');
    expect(globalCss).not.toContain('overflow-x: hidden');
  });

  it('锁定页规则未丢失', () => {
    const layoutCss = read('../../assets/layout.css');
    expect(layoutCss).toContain(':has(.workbench-page--locked)');
    expect(layoutCss).toContain('height: 100vh');
    expect(layoutCss).toContain('overflow: hidden');
    expect(layoutCss).toContain('.main-content__shell .workbench-page--locked');
    expect(layoutCss).not.toContain(':deep(');
  });

  it('壳 CSS 只在 L1 定义', () => {
    const layoutCss = read('../../assets/layout.css');
    const entry = read('../index.vue');
    for (const selector of [
      '.app-layout {',
      '.layout-body {',
      '.sidebar {',
      '.main-content {',
      '.main-content__shell {',
      '.mobile-nav {',
      '.theme-teacher {',
      '.theme-admin {',
      '.theme-student {',
    ]) {
      expect(layoutCss).toContain(selector);
      expect(entry).not.toContain(selector);
    }
    expect(entry).not.toContain('<aside class="sidebar">');
    expect(entry).not.toContain('<main class="main-content"');
    for (const component of ['AppShell.vue', 'AppSidebar.vue', 'AppMobileNav.vue']) {
      expect(read(`../${component}`)).not.toContain('<style');
    }
  });

  it('三个壳组件唯一接线', () => {
    const shell = read('../AppShell.vue');
    const sidebar = read('../AppSidebar.vue');
    const mobileNav = read('../AppMobileNav.vue');
    const entry = read('../index.vue');
    expect(shell).toContain('main-content__shell');
    expect(shell).toContain('name="breadcrumb"');
    expect(shell).toContain('name="sidebar"');
    expect(shell).toContain('name="mobile-nav"');
    expect(sidebar).toContain('sidebar-toggle');
    expect(sidebar).toContain('sidebar-nav');
    expect(sidebar).toContain('sidebar-logout');
    expect(mobileNav).toContain('mobile-nav__item--button');
    expect(entry).toContain('<AppShell');
    expect(entry).toContain('<AppSidebar');
    expect(entry).toContain('<AppMobileNav');
    expect(entry).toContain('#sidebar');
    expect(entry).toContain('#breadcrumb');
    expect(entry).toContain('#mobile-nav');
  });
});
