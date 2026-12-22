# 视觉一致性审计（意图 / UI 规范 / 尺寸类）

## 何时加载

- 用户给出截图或体验描述，例如「文字还是小」「某些元素没覆盖到」「太靠边了」「按钮还需要吗」。
- 用户说「全面梳理」「统一规格和标准」「应用到所有页面」。
- 交付后再次反馈同类视觉问题，或明确指出「UI 优化没按意图完成」「实现没按 UI 规范」「反复修改成本太高」。
- 新增 / 重构前端页面或组件（即使没有截图反馈）：按 §0 做规范驱动的 I1–In 对齐、按 §7 扫 U1–U9、按 §9 对照问卷回归失效模式。

---

## 0. UI 对齐项覆盖矩阵（前端 UI 变更必填）

任何前端 UI 变更（截图 / 体验反馈、新增功能、重构）先拆成 **I1–In**，写入 PRD §覆盖范围；同一编号继续用于技术方案 §1、实现自查报告和交付报告。无截图的新增 / 重构以 UI 规范条款与同类元素审计作为对齐项来源；禁止把多个用户点合并成一条「优化 UI」。

| 列 | 填写要求 |
|---|---|
| 编号 | `I1`、`I2`… 稳定编号，跨阶段不换 |
| 用户原话或截图区域 | 原话逐字记录，截图描述到可定位区域 / 元素；无截图的新增 / 重构写 `N/A·规范驱动` |
| 意图判定 | 用户真正要解决的问题；区分「用户明说」与「推断」，推断不得当既定需求 |
| 可验证验收 | 写死尺寸、状态、文案、布局、交互或空态口径，禁止「更美观 / 更清爽」 |
| UI 规范条款 | 引用可执行依据：`frontend-code-style.mdc` §2 设计体系四层 + §4 U1–U9（逐条点编号）、`designTokens.spec.ts` 门禁与盲区、`components/ui/` 共享组件清单、`views/<role>/AGENTS.md` 与已定稿「全站…」规格；禁止只写「符合规范 / 遵守样式纪律」 |
| 现网锚点 | 文件 / 行号 / 组件 / CSS 规则 / 实测尺寸 |
| 落地文件 | 本轮要改的文件清单 |
| 验证方式 | `静态契约` / `gate` / `浏览器截图` / `DOM computed` / `人工验收`，可多选 |
| 状态 | `已自动验证` / `已浏览器验证` / `待人工验收` / `未完成` |

---

## 1. 全站覆盖审计清单

审计产物必须写入需求卡「覆盖范围」节（`docs/PRD/YYYY-MM-DD-<主题>PRD.md`），并在技术方案 §1 引用其结论，不能只写「截图看起来小」。

| 审计项 | 做法 | 产出 |
|---|---|---|
| token 档位引用 | `grep -RhoE 'var\(--font-size-[a-z0-9]+\)' frontend/src \| sort \| uniq -c`，再按 `views/teacher`、`views/student`、`views/admin`、`components/**`、`layout/**` 分组统计 | 各档位总数与分布文件数 |
| 文本 px 字面量 | `grep -RniE 'font-size:[[:space:]]*[0-9.]+px' frontend/src`，逐条标注是图标块还是文本 | 文本硬编码清单 + 图标例外清单 |
| 门禁盲区 | 读 `frontend/src/assets/__tests__/designTokens.spec.ts` 的 `styleScopeFiles` / 白名单 / `designTokenBaseline.json`，把硬编码所在文件标记为「扫描内」或「盲区」；特别注意 `#16` 的 spacing px 只扫 10 个固定文件 | 盲区文件清单 |
| 共享组件选型 | 列 `components/ui/` 清单，grep 新页面的 `App*` import 与骨架类；核对 `AppTableCard` 的 `<slot />` 是否被塞入表单 / 章节 / 预览等非表格内容 | 组件选型表 + 误用清单 |
| 卡片规格与层级 | 清点同业务域同层级子卡的 border / radius / padding / gap，检查卡中卡与自绘第二套卡片 | 同类元素总数 + 规格差异清单 |
| 表格卡边缘与表头 | 清点 `AppTableCard` 实例、direct table 与局部 wrapper padding；扫描 `<el-table-column label="序号">` 的列宽与表头 `.cell` 的 nowrap / padding | 表格卡实例数、序号列数 / 文件数、边缘与圆角差异清单 |
| 语义与状态 | 核对 H1 / 面包屑 / 状态标签 / 返回按钮 / 操作列在各状态下的文案，检查同一只读内容是否有两套模板 | 语义分叉与重复模板清单 |
| 按钮变体与排列 | 清点域内全部 `<el-button>` 的文案、`type` / `link`、相邻 `gap` / `margin-left`、排列顺序；核对只读导航 / 轻操作、主流程确认 / 提交、终止 / 删除、中性取消四类是否唯一，同文案跨页是否分叉 | 按钮清单 + 同语义分叉与局部间距补丁清单 |
| 表格 × 按钮二维矩阵 | 对每个含 `<el-table` 的文件提取完整表块，按“页面 × 表块 × 操作按钮”记录卡片 / 表头 / 序号列 / 操作列组件 / 按钮变体；不按 `label="操作"` 过滤，必须覆盖“批改操作”、无表头删除列与弹窗内表格 | 页面 × 表格 × 按钮矩阵；跨页漏检清单 |
| 页面级规格门禁 | 读 `stickyPageHeader.spec.ts` / `listInformationDensity.spec.ts` / `appBreadcrumb.spec.ts` 等页面级断言是否覆盖新页面 | 未纳管页面清单（问卷首版 5 页全部未纳管） |
| rem / em / zoom / scale | `grep -RniE 'font-size:[[:space:]]*[0-9.]+(rem\|em)\|zoom:\|transform:[[:space:]]*scale' frontend/src` | 非 token 字号来源清单 |
| Element Plus | 查 `--el-font-size-*` / `--el-component-size*` 映射，以及 `size="small"` / `size="large"` 控件 | EP 字号与高度来源清单 |
| 壳层与全局 | 查 `layout/**`、`assets/global.css`、`assets/layout.css`、`workbench.css` 的固定高度 / 宽度 / 字号 | 全局联动点清单 |

---

## 2. 定点修改与全局标准的决策规则

按以下顺序判定，结论写死在需求卡「覆盖范围」与技术方案 §1：

1. 用户说「所有页面 / 统一规格 / 全面梳理 / 应用到所有页面」→ **必须走全局标准**，禁止只按截图红框定点改。
2. 同类低档引用 ≥50 处，或跨 ≥10 个文件 → **走全局标准**（调 token 阶梯或统一语义规格），定点修改仅用于全局落地后的残留修正。
3. 门禁盲区文本硬编码 ≥10 处 → 全局方案必须包含「px → token 映射清零」；只改 token 值不算全局方案。
4. 仅单个组件、无全局诉求、引用数很少 → 可定点，但方案必须写明「不做全局」的理由与非目标。
5. 交付后用户再次反馈同类问题 → 先回到审计表核对是否漏了盲区或只改了局部，禁止重复逐点补丁。

---

## 3. 全局标准方案必须写死的项目

- 新阶梯的全部数值，以及语义下限（辅助 / 次要 / 正文 / 条目 / 卡片标题 / 区块标题 / 页面主标题）。
- 控件高度与 EP 变量映射。
- `designTokens.spec.ts` 的 `FONT_SIZE_LADDER` 常量、注释、白名单注释同步要求；`designTokenBaseline.json` 不重写。
- 盲区硬编码的 px → token 固定映射表，逐值写死；图标例外必须点名到文件与选择器。
- 旧方案 / PRD 的覆盖指针，写死落点与文本。
- 验收口径：最小字号、门禁全绿、盲区文本 px 计数为 0、密集区无截断 / 重叠 / 横向滚动。

---

## 4. 方向确认模板

本节是 `feature-dev-workflow.mdc §0.5` 交互决策卡在视觉 / 体验档位上的专用形态（选项必须带具体数值与验收口径，禁止问「要不要改」这类无信息量问题）；一次最多 4 题、每题 2–4 个选项、推荐项首位标 `(Recommended)`、不手填「其他」（工具自动提供自由输入）。用当前客户端的提问工具（`AskUserQuestion`；旧客户端为 `ask_followup_question`），结果须写入 PRD「§决策记录」（Q 编号 → 选择 / 授权原话 → G / FR → I 编号），并在方案「来源决策卡」列回指。

示例结构：

```text
问题：已清点到 <低档引用数> 处 / <文件数> 个文件，另有 <盲区硬编码数> 处文本硬编码。
推荐：<新阶梯全部数值>，辅助 ≥N / 次要 ≥N / 正文 ≥N，门禁全绿，盲区文本 px 清零。
选项：
1. 标准档（推荐）：<全部数值 + 验收口径>
2. 增强档：<全部数值 + 更高验收口径 + 溢出风险>
3. 只清盲区硬编码：不动阶梯，说明为何不推荐
4. 先只改某页面：说明适用范围与后续计划
```

用户已明确说「直接推进 / 你定 / 按推荐」时可跳过确认，但必须在 PRD「§决策记录」逐字记录授权原话与采用的推荐项，并在方案「来源决策卡」列写 `授权直接推进:Qn`；无授权原话的静默跳过按未开卡处理。

---

## 5. 实现自查扫漏

- 盲区组件内 `font-size:\s*\d+px` 应只剩方案点名的图标例外；门禁扫描范围内不得新增 px 字号字面量。
- EP 组件类变量覆盖必须写在组件类选择器上（如 `.el-tag { --el-tag-font-size: ... }`），不能只写 `:root`，否则会被组件类本地变量遮蔽。
- 禁止顺手修改未写入方案的 `line-height` / `letter-spacing` / `font-weight` 等属性；发现需要时先回写方案。
- token 定义与门禁常量 / 注释必须逐档一致；`FONT_SIZE_WHITELIST` 在新阶梯不含 24 时仍保留 24 供图标豁免，并同步注释。
- 新增测试若用 `matchAll`，正则必须带 `g` 标志；若用 `splitRules` 解析 CSS，选择器字符串可能带前置 CSS 注释，需先去注释再精确匹配。

---

## 6. 验证与人工验收

- 自动验证只走 `scripts/dev/gate.sh` 与 `scripts/dev/env-up.sh`，禁止现场拼 lint / test / build / 启动命令。
- 视觉验收项可用浏览器自动化辅助核对；若登录失败、页面不可达或截图无法判读，保持「需浏览器人工验收」标注，不得标成「本次已自动验证」。
- 交付报告必须逐条标注验收项，并说明前几轮未提交改动是否计入 diff 摘要。

---

## 7. UI 规范符合性扫漏（前端新增 / 重构 / 视觉反馈必做）

静态断言只能证明“写了什么”，不能证明“视觉已达标”；按 `frontend-code-style.mdc §4 U1–U9` 逐条给 diff 证据，缺项计问题点：

- **U1 设计体系四层与组件选型**：`assets/tokens.css` → `assets/layout.css` → `components/ui/` → `views/**` 单向依赖；页面 scoped CSS 不重复定义骨架类；逐块点名 `AppToolbarCard` / `AppTableCard` / `AppStatusTag` / `AppEmptyState` / `AppListPagination`。**重点查 `AppTableCard` 是否被当成通用容器**：其 `<slot />` 无 padding 包裹层，塞入表单 / 章节 / 预览必然「标题有 16px 内边距、正文贴左边界」；自绘卡片须见方案里的不适用理由。
- **U2 同层级卡片规格**：相同层级子卡的 border / radius / padding / gap 一致（本仓口径 `1px solid var(--color-border)` / `var(--radius-md)` / `var(--space-4)` / `var(--space-3)`）；按钮组、状态标签、空态、页头在同一业务域同口径；操作列 / 锚点组用 `.app-action-cell--tight`（`gap: var(--space-1)` = 4px），全局 `.app-action-cell .el-button + .el-button { margin-left: 0; }` 中和 Element Plus 默认边距，页面不得再写局部 gap / margin 补丁；无卡中卡；改一处必须审计同类元素总数。
- **U3 / U4 token 化**：新增色值 / 字号 / 圆角 / 间距 / `max-width` / 栅格只用 token 或方案写死规格，无新增 px 字面量；字号无 `font-size: Npx`；图标统一 `material-symbols-outlined`。
- **表格卡 / 表头 / 嵌套专项（U1/U2/U3/U7/U8）**：`.table-card` 左右 `var(--space-4)` 是唯一横向缩进来源，header 横向 padding 为 0；表格外框与卡片头文字 left 偏差 ≤1px，卡片是唯一圆角来源，内部表格 `border-radius: 0`；全局表头 `.cell` 必须 `white-space: nowrap` + `padding: 0 var(--space-1)`，序号列仍 48px；嵌套内容块不得同时保留父级 16px 与自身 16px 横向 padding，同级 gap `var(--space-3)`，禁止卡中卡。
- **表格 × 按钮交叉专项（U1/U2/U5/U7/U8）**：每个含 `<el-button` / `<ActionButton` 的完整 `<el-table>` 块必须包 `AppActionCell`，块内不得有 `ActionButton` 或 `size="roomy"`；页头按钮可保留 `ActionButton`，但不算表格操作列；重点复核“批改操作”、无表头删除列、弹窗内表格、平台下拉菜单四类易漏场景；逐按钮 computed `gap` 4px、高度 38px、`margin-left` 0、`boxShadow` 与语义一致。
- **U5 语义一致与去重**：页面 H1、面包屑末段、状态标签、返回按钮、列表操作入口表达同一状态语义；任一处改文案或 `mode` 口径，必须同步其余入口与测试。按钮变体按四类唯一：只读导航 / 轻操作 `link type="primary"`、主流程确认 / 提交实心 `type="primary"`、终止 / 删除 `link type="danger"`、中性取消 default；同文案跨页变体分叉即计问题点。同一只读 / 预览内容不得保留两套模板；删除入口时同步清理 ref、函数、弹窗、CSS 与测试，避免“按钮没了但代码还在”。
- **U6 边界态**：空列表、加载失败、只读态、草稿 / 进行中 / 已结束、复制为新草稿等都要按方案有可验证表现，不能只验证主路径；只读态隐藏全部写操作。
- **U7 响应式**：在 1080px 主验收视口外，按风险检查 900px / 640px 的横向滚动、按钮换行、操作列溢出；列表操作列必须验证 `gap` / `margin-left` 不被 Element Plus 默认间距破坏；逐颗记录按钮文案顺序、`color` / `background-color`、computed `font-size`、`scrollWidth` / `clientWidth`。
- **U8 门禁盲区与证据**：`designTokens.spec.ts #16` 只扫 10 个固定文件，新页面须确认已补该页静态断言；按钮 `type` / `link`、颜色、间距、顺序不在 #16 覆盖内，须有域级静态断言（问卷域静态变体 / 顺序现由 `#17` 覆盖，computed 颜色 / 间距仍需浏览器证据）；页面级规格断言（`stickyPageHeader.spec.ts` / `listInformationDensity.spec.ts` / `appBreadcrumb.spec.ts`）是否覆盖新页面；Stage 6 浏览器截图 / DOM computed 证据清单是否已列出按钮 `text` / `color` / `background-color` / `gap` / `margin-left` / `font-size` / `scrollWidth` / `clientWidth`。静态断言、`gate.sh` PASS、`expect(code).toContain(...)` 均不得当作视觉已达标。

命中任一漏项即计问题点，并按 §9 判断是否属于问卷回归失效模式；≥2 轮同类反馈按 `SKILL.md §2.5` 熔断。

---

## 8. 浏览器视觉验收证据（Stage 6 必采）

视觉 / 截图类反馈，以及新增功能 / 重构涉及可见 UI 时，进入交付前必须为每条 I 编号采集可追溯证据：

1. 用 `bash scripts/dev/env-up.sh` 确认服务就绪；按 PRD 的演示账号登录，记录访问路径与视口（主验收 1080px，必要时补 900 / 640px）。
2. 采集页面截图，至少覆盖用户反馈区域及其父容器；禁止只截局部红框而丢失上下文。**截图必须落盘为图片文件**（如 `$TMPDIR/<主题>-<日期>/xxx-1080.png`），不能只留在工具返回的图像附件里：IDE 内置浏览器的 `BrowserTakeScreenshot` 仅把图像附到当前回复、不写入证据目录，落盘须用 `BrowserCDP` 的 `Page.captureScreenshot`（返回 base64，大响应写到工具临时 JSON）再解码存为 PNG；证据目录应同时含 `browser-evidence.json` 与 PNG，缺 PNG 时交付报告 I13 只能标「待人工验收」。
3. 用浏览器 DOM / computed style 记录：`H1`、`面包屑末段`、`按钮文案与跳转`、按钮级 `text` / `color` / `background-color` / `gap` / `margin-left` / `font-size` / `boxShadow` / `scrollWidth` / `clientWidth` / 排列顺序、子卡 `border` / `border-radius` / `padding`、容器 `gap`、矩阵是否仍有 `box-shadow` / 内边距、`scrollWidth <= clientWidth`、空态文案；表格 / 嵌套页另记卡片头与表格外框 `left`、`border-radius`、表头 `white-space` / `clientHeight` / 列宽、嵌套块 padding / gap。
4. 证据路径写入交付报告「交接信息」；截图存会话临时目录或用户指定路径，**禁止写入 `data/` 受保护目录**。**多角色批量补采截图时，每切换一个角色前都要用该角色账号重新登录取新 token**：`forceLogin` 会使前序角色会话 `KICKED`，复用旧 token 会看到「你已被下线」弹窗（非业务缺陷），须按第 8 条重新登录后再注入。
5. 浏览器不可用、登录失败或截图不可判读时，状态标 `待人工验收`，停在 Stage 6 并请用户确认；禁止把 `expect(code).toContain(...)` 当作浏览器视觉证据。
6. 表格与按钮必须同页同视口同时采集：表格四项（left / radius / 表头 nowrap·clientHeight·列宽 / scrollWidth·clientWidth）与按钮证据字段（text / type / link / color / background-color / gap / margin-left / font-size / boxShadow / 顺序）不得分属两轮；交付报告中任一 I 为 `待人工验收` / `未完成` 时，对应 A 项不得标“通过”。
7. **交互型变更的点击链路证据**：新增 / 改动按钮、行操作、复制、状态切换时，除静态列表截图与 computed 外，还须记录真实点击后的链路 JSON 与截图：点击后按钮 `is-loading`（行级、仅当前行）→ 唯一 toast 文案（如「已复制为草稿」）→ 目标弹窗 / 跳转路由（表单字段与标题回填、副本草稿态）→ 列表 refetch；失败分支不得跳页 / 开弹窗（由自动化测试断言 + 适用时浏览器点验）。单截列表静态态不构成交互已验证。
8. **自动化会话与 401 排查**：脚本常用 `POST /api/v1/auth/login`（`forceLogin: true`）注入 token；同演示账号其他活跃会话会被置 `KICKED`，脚本中途请求可能 401 并跳 `/login`。每个域 / 步骤前重新登录、遇 401 / `/login` 重试并核对 `user_login_session.status`，不得误判成业务缺陷；也不得用路由拦截 / 假接口把失败伪装成成功。截图前等待加载遮罩 / 过渡动画结束，截到半透明过渡态应重截或标「待人工验收」。
9. **写库副作用**：点击真实复制 / 新建动作会在本地联调库产生数据；选最小影响源，有业务删除接口用 HTTP 接口清理（如 `DELETE /api/v1/surveys/{id}`），无删除接口的残留副本（如考试 / 作业 / 实验草稿）写入交付报告「遗留与非目标」供用户确认；禁止直接改表、清库或删除 `data/`（见 `protect-data-directory.mdc`）。
10. **控件等高实测口径**：Element Plus 的 `.el-select__wrapper` 默认 `min-height: 32px`，不随 `--el-component-size` 自动变化；`min-height` 叠加 `border` 在 `content-box` 下会额外增加 2px 可视高度。搜索框 / 下拉 / 胶囊等「等高」验收必须以浏览器 computed 的可视 `height`（含 `box-sizing` 与 `border`）为准，静态 token 声明只能作为防回退断言。静态推断与实测不符时，先回写 PRD / 方案的现网基线，再修代码与断言，不得直接改验收口径迁就实现。

---

## 9. 回归样本：问卷功能 UI 失效模式（2026-12-07/08）

来源：`docs/PRD/2026-12-07-通用问卷平台PRD.md`、12-08 的 8 份问卷 PRD / 技术方案与 `docs/交付报告/2026-12-09-问卷编辑器布局与答卷明细内边距优化交付报告.md`。每条都是「方案没写死 → 实现自由发挥 → 截图返工」的实例；新增页面或重构时逐条对照。

| 失效模式 | 现网证据 | 对应条款 | 应在哪一步拦住 |
|---|---|---|---|
| 把 `AppTableCard` 当通用内容容器，正文贴左边界 | `AppTableCard.vue:1-6` `<slot />` 无包裹层；`layout.css` 的 `.table-card` 仅 `padding: 0 0 var(--space-2)`、header 才有 16px；问卷「发布目标」「问卷内容」卡被多轮截图指出「太靠边」 | U1 / U2 | Stage 2 UI 实现规格 + Stage 6 DOM computed |
| 自绘第二套卡片、规格不一 | `SurveyResultsPanel.vue` 自绘 `question-card`、`<h3>` + `el-table` 直接排列，与查看态子卡 border / radius / padding 不一致 | U2 | Stage 2 决策清单 + 实现自查 §7 |
| 同一只读内容保留两套模板 | `SurveyEditor.vue` 查看内容区 + 预览弹窗，空态文案「暂无可查看题目 / 暂无可预览题目」两套 | U5 | 方案去重决策 + 实现自查去重扫描 |
| 页头 / 面包屑 / 返回按钮语义分叉 | `?mode=view` 面包屑仍写「编辑问卷」；结果页按状态显示「返回编辑 / 返回查看」，而全站口径是页面级返回由面包屑承担 | U5 | 方案状态语义表 + 动态面包屑断言 |
| 控件过宽 / 删除按钮遮挡 / 字号不统一 | 选项行 `80px minmax(0,1fr) 96px 64px`、`max-width:480px`、章节标题与下拉字号不一；1080px 实测折叠头 x=268 而题目卡内容 x=285 | U3 / U4 / U7 | 浏览器 1080px DOM 实测 + 该页静态断言 |
| 门禁盲区被当成「已验证」 | `designTokens.spec.ts #16` spacing px 只扫 10 个固定文件；`stickyPageHeader.spec.ts` / `listInformationDensity.spec.ts` 未覆盖问卷 5 页；`surveyEditor.spec.ts` 初期只做字符串包含断言 | U3 / U8 / U9 | 方案 §测试计划补页面级断言 + Stage 6 浏览器证据 |
| 状态驱动的操作入口缺失 | 列表对所有状态显示「编辑 / 结果 / 复制」，已结束仍可编辑、无「查看」；草稿「发布」点击仍跳编辑页 | U5 / U6 | 方案「状态机 × 操作列」矩阵 + 全状态截图 |
| 反复定点补丁 | 12-08 单日 9 份 PRD / 9 份方案；累计 10 份 PRD / 10 份方案与 6 次提交；最后一轮交付报告仍留「序号列表头两行」未闭环 | §2.5 熔断 | Stage 0 第 2 次同类反馈即回 Stage 1 覆盖审计 |
| 按钮变体 / 间距分叉 | 12-09 截图反馈：教师问卷列表红框内查看 / 结果 / 复制 / 关闭 / 编辑 / 发布全为 link primary，关闭无危险语义；同语义跨页变体不一；题库操作列仍为 8px 且未中和 EP `margin-left` | U2 / U5 / U7 / U8 | Stage 1 按钮清单 + Stage 2 D1 / D3 决策 + Stage 6 按钮级 computed |
| 表格边缘 / 序号表头 / 嵌套双缩进 | 12-09 第 3 次同类反馈：表格卡左侧 0px 与局部 16px wrapper 并存、双圆角；“序号”两字因 EP `.cell` 12px padding 在 48px 列内换行；嵌套块父级 16px 与自身 16px / 边框叠加 | U1 / U2 / U3 / U7 / U8 | Stage 1 覆盖审计 + Stage 2 L1 写死 + Stage 6 三视口 computed |
| 表格与按钮跨轮交叉盲区 | 12-09 第 4 次同类反馈：问卷列表仍用 `el-button`、作业 / 考试 / 实验列表仍用绿色 `ActionButton`；门禁只按 `label="操作"` 扫描，漏掉“批改操作”与无表头删除列；表格证据与按钮证据分属两轮，无法证明同页已对齐 | U1 / U2 / U5 / U7 / U8 | Stage 1 页面 × 表格 × 按钮矩阵 + Stage 2 全表块动态门禁 + Stage 6 同页 computed |

**判定**：命中任一条即视为「UI 规范未对齐」，不得因 `gate.sh` PASS 或静态断言通过而判定交付完成；按 `SKILL.md §2.5` 回 Stage 1 做模块级覆盖审计。
