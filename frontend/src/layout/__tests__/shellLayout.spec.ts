import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * 壳层结构门禁：全局顶栏已移除，品牌与账户操作分别收敛到侧栏顶部与左下底部。
 * 源码级断言用于防止后续改版把顶栏或右上账户区加回来。
 */
const SRC = fileURLToPath(new URL('../../', import.meta.url));
const read = (relative: string) => readFileSync(join(SRC, relative), 'utf8');

describe('壳层去顶栏与账户区合并', () => {
  it('业务壳层不再渲染全局顶栏，账户信息收敛到侧栏底部', () => {
    const layout = read('layout/index.vue');
    expect(layout).not.toContain('top-navbar');
    expect(layout).not.toContain('user-profile');
    expect(layout).not.toContain('logout-btn');
    expect(layout).not.toContain('calc(100vh - 4rem)');
    expect(layout).toContain('sidebar-brand');
    expect(layout).toContain('sidebar-account');
    expect(layout).toContain('sidebar-logout');
    expect(layout).toContain('mobile-nav__item--button');
  });

  it('侧栏支持全局收起展开，品牌与账户副行精简为单行', () => {
    const layout = read('layout/index.vue');
    expect(layout).toContain('sidebar-toggle');
    expect(layout).toContain('app-layout--sidebar-collapsed');
    expect(layout).toContain('teaching-sidebar-collapsed');
    expect(layout).not.toContain('{{ schoolName }} · {{ orgTerm }}');
    expect(layout).not.toContain('{{ spaceLabel }} · {{ PROFILE_NAV_ITEM.label }}');
    expect(layout).toContain('sidebar-logout__label');
  });

  it('锁定工作台页在 flex 壳层内撑满宽度，不再按 max-content 收缩', () => {
    const layout = read('layout/index.vue');
    const anchor = '.main-content__shell :deep(.workbench-page--locked)';
    const rule = layout.slice(layout.indexOf(anchor), layout.indexOf('}', layout.indexOf(anchor)));
    expect(rule).toContain('height: 100%');
    expect(rule).toContain('width: 100%');
    expect(layout).toContain('.main-content__shell:has(.workbench-page--locked)');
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
    const layout = read('layout/index.vue');
    const ruleOf = (selector: string): string => {
      const start = layout.indexOf(`\n${selector}`);
      return layout.slice(start, layout.indexOf('}', start));
    };
    expect(ruleOf('.layout-body {')).toContain('min-width: 0');
    expect(ruleOf('.main-content {')).toContain('min-width: 0');
    expect(ruleOf('.main-content__shell {')).toContain('min-width: 0');
  });
});
