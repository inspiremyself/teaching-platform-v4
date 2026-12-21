import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * 壳层结构门禁：全局顶栏已移除，品牌与账户操作分别收敛到侧栏顶部与左下底部。
 * 抽取 AppShell / AppSidebar / AppMobileNav 后，断言读取目标随之迁移，语义与数量不减。
 */
const SRC = fileURLToPath(new URL('../../', import.meta.url));
const read = (relative: string) => readFileSync(join(SRC, relative), 'utf8');

const shell = read('layout/AppShell.vue');
const sidebar = read('layout/AppSidebar.vue');
const mobileNav = read('layout/AppMobileNav.vue');
const layoutCss = read('assets/layout.css');
const entry = read('layout/index.vue');
const shellSources = [shell, sidebar, mobileNav, entry].join('\n');

describe('壳层去顶栏与账户区合并', () => {
  it('业务壳层不再渲染全局顶栏，账户信息收敛到侧栏底部', () => {
    expect(shellSources).not.toContain('top-navbar');
    expect(shellSources).not.toContain('user-profile');
    expect(shellSources).not.toContain('logout-btn');
    expect(shellSources).not.toContain('calc(100vh - 4rem)');
    expect(sidebar).toContain('sidebar-brand');
    expect(sidebar).toContain('sidebar-account');
    expect(sidebar).toContain('sidebar-logout');
    expect(mobileNav).toContain('mobile-nav__item--button');
  });

  it('侧栏支持全局收起展开，品牌与账户副行精简为单行', () => {
    expect(sidebar).toContain('sidebar-toggle');
    expect(shell).toContain('app-layout--sidebar-collapsed');
    expect(shell).toContain('teaching-sidebar-collapsed');
    expect(sidebar).not.toContain('{{ schoolName }} · {{ orgTerm }}');
    expect(sidebar).not.toContain('{{ spaceLabel }} · {{ PROFILE_NAV_ITEM.label }}');
    expect(sidebar).toContain('sidebar-logout__label');
  });

  it('锁定工作台页在 flex 壳层内撑满宽度，不再按 max-content 收缩', () => {
    const anchor = '.main-content__shell .workbench-page--locked';
    const rule = layoutCss.slice(layoutCss.indexOf(anchor), layoutCss.indexOf('}', layoutCss.indexOf(anchor)));
    expect(rule).toContain('height: 100%');
    expect(rule).toContain('width: 100%');
    expect(layoutCss).toContain('.main-content__shell:has(.workbench-page--locked)');
  });

  it('登录页不再有固定首部，品牌与辅助入口分别落在登录卡和页脚', () => {
    const login = read('views/auth/Login.vue');
    expect(login).not.toContain('login-header');
    expect(login).toContain('login-card-brand');
    const footer = login.slice(login.indexOf('<footer class="login-footer">'));
    expect(footer).toContain('帮助中心');
    expect(footer).toContain('机构账号登录');
  });

  it('共享壳层允许在窄视口收缩，避免文档横向滚动', () => {
    const ruleOf = (selector: string): string => {
      const start = layoutCss.indexOf(`\n${selector}`);
      return layoutCss.slice(start, layoutCss.indexOf('}', start));
    };
    expect(ruleOf('.layout-body {')).toContain('min-width: 0');
    expect(ruleOf('.main-content {')).toContain('min-width: 0');
    expect(ruleOf('.main-content__shell {')).toContain('min-width: 0');
  });

  it('入口只接线壳组件，不再内嵌壳 DOM 或 CSS', () => {
    expect(entry).toContain('<AppShell');
    expect(entry).toContain('<AppSidebar');
    expect(entry).toContain('<AppMobileNav');
    expect(entry).not.toContain('<style');
    expect(entry).not.toContain('<aside class="sidebar">');
    expect(entry).not.toContain('<main class="main-content"');
  });
});
