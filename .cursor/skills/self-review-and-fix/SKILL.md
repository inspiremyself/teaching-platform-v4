---
name: self-review-and-fix
description: >-
  Iterative self-review and fix until convergence (new issues per round ≤2, ideally 0).
  **Invoked by** `feature-delivery-pipeline` after PRD drafting (Stage 1.5, PRD 模式),
  after drafting a tech spec (Stage 2, 方案模式), and after implementation (Stage 4, 实现模式);
  also when the user says 自查 PRD/自查方案/对照方案自查实现. Read this SKILL fully before
  each review round — do not rely on the workflow rule summary alone. Routes to PRD-mode,
  spec-mode or implementation-mode from context.
---

# 自查并修正

对 **PRD 文档**、**技术方案文档**或**代码实现**做多轮自查 → 修复 → 再自查，直到**本轮新发现问题点收敛**（≤2，最好为 0）。收敛标准与 `feature-dev-workflow.mdc` 一致。

## 工作流嵌入点（`feature-delivery-pipeline` / `feature-dev-workflow.mdc` 何时 invoke 本技能）

| 工作流阶段 | 模式 | 未收敛前禁止 |
|------------|------|--------------|
| Stage 1.5 PRD 写完 | **PRD 模式**（§2） | Stage 2 写方案 |
| Stage 2 方案写完 | **方案模式**（§3） | Stage 3 编码、标「已定稿」 |
| Stage 4 编码写完 | **实现模式**（§4） | Stage 5 门禁、声称可验收 |
| Stage 5 / 6 验证失败 | **实现模式**（§4） | 口头宣称已修好（问题点重新计数） |

用户口头触发（`/self-review-and-fix`、`自查 PRD`、`自查方案`、`对照方案自查实现` 等）：先 §0 判定模式，再执行对应章节。

---

## 0. 判定模式（必须先做）

根据**上一轮对话主任务**（不是用户最新一句里的单个词）选一条路径：

| 模式 | 触发信号（满足任一） |
|------|----------------------|
| **PRD 模式** | `feature-delivery-pipeline` Stage 1 已写出 / 更新 `docs/PRD/*.md`；上一轮在起草 / 修订 PRD；用户说「自查 PRD」「PRD 定稿前检查」；尚无对应技术方案 diff |
| **方案模式** | `feature-delivery-pipeline` Stage 2 方案写完；上一轮在起草 / 修订 `docs/技术方案/*.md`；用户说「自查方案」「审阅方案」「方案定稿前检查」；PRD 已自查收敛；尚无对应实现 diff |
| **实现模式** | `feature-delivery-pipeline` Stage 4 编码写完或 Stage 5 / 6 验证失败；上一轮在改前后端 / 测试代码；用户说「对照技术方案自查实现」「实现自查」；git diff 或对话中已有方案对照编码 |

**无法判定时**：若 PRD 刚落盘且方案未起草 → PRD 模式；若存在未收敛方案且用户未开写码 → 方案模式；若已有实现改动且存在已定稿方案 → 实现模式；仍不清则向用户确认一句。

**不要**在同一轮里混做 PRD / 方案 / 实现大改；实现模式发现方案缺口时，先最小回写方案再改码。

---

## 1. 收敛规则（三模式通用）

每轮只统计**本轮新发现**的问题点（上轮已修的不重复计）。轮次 N 从目标产物（PRD / 方案）**§修订记录** 已有行数 +1 推算，或实现模式从对话上下文续编。

| 本轮新发现问题点 K | 动作 |
|-------------------|------|
| K = 0 | ✅ 收敛，结束 |
| K ≤ 2，且均为非阻塞项且已修复/记入修订记录 | ✅ 收敛，结束 |
| K > 2 | ❌ 修复全部后**必须**再 invoke 本技能开下一轮 |
| 需用户拍板 | ❌ 写入对应产物「待确认」，停下，不算收敛 |

**非阻塞项**：措辞、修订记录、示例微调。**阻塞项**：API/状态机/鉴权/入口/验收不可测/决策清单缺口/与现网矛盾/测试计划无法覆盖 schema 或契约变更/**UI 实现规格（`frontend-code-style.mdc §4 U1–U9`）缺口/视觉验收不可测或只用静态断言代替**。

每轮结束前**必须**用下方模板向用户汇报；PRD / 方案模式同步写入对应产物的 §修订记录（含轮次、K、处理、结论），实现模式在对话中按模板汇报并可在技术方案修订记录中补登记。

---

## 2. PRD 模式

**必读**：`feature-dev-workflow.mdc` §0、`feature-delivery-pipeline/SKILL.md` §2.1、目标 PRD、Stage 1 方向确认记录（若有）。

### 2.1 每轮动作（按序执行，不可跳步）

1. **Stage 1 输入对齐**：逐条核对用户原话 / 截图证据、现网实现定位、上位授权边界、硬约束清单、可复用能力、候选方向与唯一推荐、用户确认口径 / 授权来源是否进入 PRD。
2. **章节完整性**：`feature-delivery-pipeline` §2.1 五个必填节齐全；G / FR 编号连续且可引用。
3. **可验证性**：每条目标与需求都有可测验收口径；禁止「好看 / 清爽」类表述；不做项逐条列清。
4. **覆盖与边界**：覆盖范围节写清同类元素总数、门禁盲区、定点 / 全局决策；旧口径覆盖指针明确；非目标不得悄悄扩大范围。前端 UI 变更（视觉反馈、新增功能、重构）必须逐行核对 `visual-consistency-audit.md` §0 的 UI 对齐项 I1–In，禁止把多个用户点合并为「优化 UI」或写不可测表述；无截图的新增 / 重构以 UI 规范条款为来源。
5. **阶段输出对齐**：PRD 的 G / FR 编号可被技术方案逐条映射到决策清单与验收标准；验收口径可直接进入技术方案 §验收标准与交付验收清单。
6. 列出**本轮新发现问题点**；当场修 PRD；同步 PRD §修订记录；按 §1 判定收敛。
7. 收敛后 PRD 才可作为 Stage 2 输入；禁止用方案模式替代 PRD 模式。

### 2.2 PRD 自查输出模板

```text
PRD自查第 N 轮
- 与 Stage 1 调研对齐：...
- 新发现问题点：K 个
  1. …（阻塞/非阻塞）
- 已修复：...
- 结论：未收敛（K>2，继续下一轮）/ 已收敛
```

---

## 3. 方案模式

**必读**：`tech-spec-decisive.mdc`、目标方案全文、已收敛 PRD、`feature-delivery-pipeline/SKILL.md` §2.2。

### 3.1 每轮动作（按序执行，不可跳步）

1. **决策清单逐行**：入口、API、鉴权、边界、验收、非目标 — 每行能在正文找到唯一展开，且与 §测试计划 / §验收标准 / §实施顺序 可互指；并与 PRD 的 G / FR 编号逐条对齐。前端 UI 变更（新增 / 重构 / 视觉反馈）还要逐行核对「UI 规范对齐矩阵」：每条 I 编号必须有唯一 D 编号、具体组件 / token / 布局 / 状态口径、改动文件、验收项与验证方式，缺项计为问题点。
2. **现网对照**（§3.2）：验证方案「现状/迁移/删除」假设与仓库一致；发现矛盾优先改方案。
3. **七透镜扫漏**（§3.3）：专抓「写得像定了、实现仍会猜」的缺口，含前端 UI 规格透镜。
4. **歧义词搜索**（§3.4）：全文扫未写死的实现路径。
5. 列出**本轮新发现问题点**（编号，阻塞项标注）。
6. **当场修文档**；开放项写进「待确认」或「非目标」；同步 §修订记录。
7. 按 §1 判定收敛；已收敛则文首状态为 **已定稿（决策写死，可直接编码）**（若尚未定稿）。

### 3.2 现网对照（方案模式必做）

用 **codegraph**（架构/调用链/符号定义，若当前客户端无此工具则用 `LspTool` 或 `Grep`）或 **grep**（精确符号、迁移文件名）核对，至少覆盖方案中**会被删改**的项：

| 对照项 | 做法 |
|--------|------|
| Flyway 序号 | `Glob **/db/migration/V*.sql`：新迁移版本 = 当前最大 +1 |
| 待删 API / 路由 / 字段 | grep 方案中的路径、字段名、Repository 方法在前后端与测试中的引用 |
| 鉴权与数据范围 | 读相关 Service/Filter；核对方案写的校验点是否覆盖 **create 与 update**、私有方法（如 `ownedXxx`） |
| 种子与演示账号 | 对照 `V*__seed*.sql`、README、`healthcheck-login.sh`；新增账号是否需同步文档 |
| 前端壳层 | 区分 `authStore.homePath` 与 `router/index.ts` 内 **`redirectToRoleHome`** 等**同名不同文件**的入口 |
| **UI 规范基线** | 前端 UI 变更按 `frontend-code-style.mdc §4 U1–U9` 核对：`components/ui/` 共享组件选型（`AppTableCard` 的 `<slot />` 无 padding）、`assets/layout.css` 骨架、同层级卡片规格、`designTokens.spec.ts` 扫描范围与门禁盲区、`views/<role>/AGENTS.md` 页面信息架构；方案只写「复用共享组件」却没写分区 / 尺寸 / 状态口径即计问题点 |
| **硬规范对齐** | 按 `code-conventions.mdc` §2 路由表，把方案涉及的分层 / 落包 / 注入 / 响应形态 / 错误码逐条对照所辖 `.mdc`（如 `backend-code-style.mdc`、`backend-package-layout.mdc`、`frontend-api-contract.mdc`）。**冲突一律改方案，不改规范**——方案自身自洽但违反强规范，编码时必然返工 |

**汇报**：收敛轮可在模板下附 3～5 条「现网核对结论」（方案假设与仓库一致/已修正）。

### 3.3 七透镜扫漏（方案模式高频漏项）

每轮至少快速过一遍；命中则计为问题点：

| 透镜 | 问什么 | 典型漏项（本仓库已出现过） |
|------|--------|---------------------------|
| **兄弟操作** | 只写了 `create` 鉴权，**`update` 改关联 id**（如 `classId`）是否同样校验？ | `ExamService.createExam` 写了、`updateExam` 漏写 |
| **权限列表** | `permissions` / 角色矩阵是否**完整枚举**，而非「在现网基础上去掉 X」？ | `TEACHER` 未写死删除 `CLASS_WRITE` 后的全量列表 |
| **测试连带** | schema/契约/Filter/删除类 变更后，**哪些现有测试类**必须删/迁/改 SQL？ | 漏 `StudentServiceTests`、`ClassServiceTests`、`JwtAuthenticationFilterTests`；`HomeworkServiceTests`/`LabServiceTests` 仍 `INSERT teacher_user_id` |
| **横表对齐** | 决策清单 #N ↔ §测试计划 ↔ §验收 ↔ §实施顺序 ↔ README/运维 是否同一口径？ | 演示账号进了种子却未进 README；测试只写 Controller 未写 ServiceTests |
| **破坏性契约** | record/DTO/JWT claim 变更后，**测试构造与便捷 API** 是否写死？ | `CurrentUser` 增 `schoolId` 未写便捷构造默认值；「可删或留空壳」类二选一 |
| **规范合规** | 方案的实现路径是否违反 `.cursor/rules` 强规范（分层职责、落包、注入方式、错误码段位、响应形态）？逐条对照 `code-conventions.mdc` §2 路由表 | 方案把分页/筛选/排序写在 Controller、由 Controller 构造 `PagedResult`，违反 `backend-code-style.mdc` §3.5「Controller 只取参转发、分页结果由 service 构造」，连带落包（`ListQuerySupport` 应在 `common/util/`）与泛型强转全部返工 |
| **UI 规格** | 方案是否把 `frontend-code-style.mdc §4 U1–U9` 逐条写成 D 决策（骨架 / 共享组件、卡片规格、token 化、语义唯一、状态边界、响应式、浏览器证据）？门禁盲区是否进 §测试计划？§1 是否给出 I → D → 验收 → 验证方式闭环？ | 问卷首版方案只写一句「样式纪律 / 复用共享组件」，实现把 `AppTableCard` 当通用容器导致「标题有内边距、正文贴边」；自绘结果卡与查看态子卡规格不一；预览弹窗与查看态两份只读模板；返回按钮按状态造两套语义；`max-width: 480px` / 栅格 px 落在门禁盲区；2 天内 10 份 PRD / 10 份方案、6 次提交逐张截图返工 |

### 3.4 歧义词搜索

在目标方案中 grep：`或` / `二选一` / `可选方案` / `推荐` / `待定` / `亦可` / `可挂在` / `可不写` / `可删或` / `视情况`。

**不计入问题**（勿误报）：

- 枚举**取值**说明（如 `HEAD` 或 `SUBJECT`）
- 业务**行为描述**（如「看见或批改」）
- §修订记录 中对历史问题的复述

**计入问题**：任何涉及「做不做 / 用哪种实现 / 挂哪个入口 / 删还是留」的表述未给唯一结论。

### 3.5 方案轮次输出模板

```text
方案自查第 N 轮
- 新发现问题点：K 个
  1. …（阻塞/非阻塞）
  2. …
- 已修复：…
- 现网核对：（可选，收敛轮建议写）…
- 结论：未收敛（K>2，继续下一轮）/ 已收敛（K≤2 或 K=0）
```

---

## 4. 实现模式

**必读**：对应已定稿方案（决策清单 + 测试计划 + 验收标准）、已收敛 PRD、`feature-delivery-pipeline/SKILL.md` §2.2、相关文件 **git diff**。

### 4.1 每轮动作

1. **决策清单逐行勾选**（不是扫一眼）：逐条对照技术方案 D1–Dn、测试计划与验收标准，与 git diff 核对并给每条落地证据；未落地项计为问题点。**代码实施完成后必须和技术方案自查对齐，禁止只跑测试或只扫 diff 代替逐条对齐。**
2. **对照 git diff** 扫高频漏项（下表）。
3. **UI 对齐项覆盖与规范对齐逐条对照**（前端 UI 变更必做）：逐行核对 I1–In，给每条对齐项的 diff 证据、UI 规范条款符合性与验证方式；按 `frontend-code-style.mdc §4 U1–U9` 与 `visual-consistency-audit.md §7` 扫规范漏项（重点：`AppTableCard` 误用、同层级卡片规格、卡中卡、裸 px、语义双份、门禁盲区未补断言），按 §8 列出 Stage 6 浏览器证据清单；缺证据计为问题点。禁止把 `expect(code).toContain(...)` 当作视觉已达标。
4. **测试连带**：方案 §测试计划 列出的用例 / 类名是否在 diff 中都有对应；`mvnw test` / `npm run build` 未跑不声称收敛，但可在收敛后提示 `feature-delivery-pipeline` Stage 5 验证。
5. **阶段对齐**：核对本阶段产物与 Stage 3 改动代码、Stage 2 技术方案逐条对齐，证据写入实现自查报告。
6. 列出**本轮新发现问题点**（编号）。
7. **修复本轮全部**（方案缺口 → 先最小回写方案；bug → 最小 diff）。
8. 按 §1 判定；收敛后提示进入 `feature-delivery-pipeline` Stage 5，除非用户已要求在本轮内跑验证。

### 4.2 实现模式 diff 高频漏项

| 类别 | 自查点 |
|------|--------|
| 契约 | `/api/v1`、响应解包、枚举/状态与后端一致 |
| 鉴权兄弟操作 | create **与** update/私有 `ownedXxx` 是否都改用同一 `*AccessService` |
| 前端交互 | 方案写死的 props/事件、只读/编辑态、双根模板、`homePath` **与** `redirectToRoleHome` |
| 异步与竞态 | 切题/切路由：关弹层、scope 快照、`generation`/`session` 丢过期请求 |
| 资源生命周期 | blob/预览：先 `closePreview` 再 revoke |
| 边界 | 加载失败、空列表、卸载中途回调 |
| UI 意图覆盖 | 每条 I 编号是否有 diff 证据；用户点是否被合并或遗漏；推断项是否冒充用户明说 |
| UI 规范符合性 | `frontend-code-style.mdc §4 U1–U9` 逐条：共享组件选型 / `AppTableCard` 未当通用容器 / 同层级卡片 border·radius·padding·gap 一致 / 无卡中卡 / 尺寸 token 化 / 语义唯一且只读模板只一套 / 状态与边界齐 / 1080·900·640 视口；`visual-consistency-audit.md §7` 是否扫过 |
| 按钮变体 / 间距 / 顺序 | 按钮清单逐颗核对 `text` / `title` × `type` / `link` 与方案 D5 分类；同文案跨页 variant 是否唯一；操作列 / 锚点组是否用 `.app-action-cell--tight`（`gap: var(--space-1)`）且全局 EP `margin-left` 已中和；页面无局部 gap / margin 补丁；操作列文案顺序与方案一致；Stage 6 有按钮级 DOM computed 证据 |
| 表格 × 按钮交叉纳管 | 对每个完整 `<el-table>` 块按按钮发现（含 `label` 含“操作”的列内原生 `<button`），核验 `AppActionCell` + `el-button`、无 `ActionButton` / `size="roomy"`、操作列无原生 `<button`；页头 `ActionButton`、非操作列链接式 `<button>`（学生名 / 题项标题）、`el-dropdown-item` 不算漏项；静态 `#20` 与 Stage 6 同页 computed 缺一即计问题点 |
| 视觉证据 | Stage 6 浏览器截图 / DOM computed 证据清单是否已列出；门禁盲区是否补了该页静态断言；缺证据不得标「已验证」 |
| 表格边缘 / 表头 / 嵌套 | `.table-card` 是否只剩一处 16px 横向缩进、header 横向 padding 是否为 0、内部表格圆角是否归零；表头 `.cell` 是否全局 nowrap + `var(--space-1)` padding、序号列是否仍 48px；嵌套内容块是否去掉自身 border / background / 横向 padding、同级 gap 是否 `var(--space-3)`；三视口是否有 left / padding / gap computed 证据 |
| 测试 | 方案 §测试计划 用例名/断言、错误文案、删类后旧测试是否清除、迁移后测试 SQL 字段 |
| 范围外 | 未开通能力语义不变 |
| 文档 | 方案要求更新的 README/运维示例是否在 diff 中 |

### 4.3 实现轮次输出模板

```text
实现自查第 N 轮
- 对照方案：<方案文件名>
- 与技术方案对齐：D1–Dn / 测试计划 / 验收标准逐条结果
- UI 对齐项覆盖：I1–In 逐条 diff 证据 / UI 规范符合性 / 验证方式（前端 UI 变更必填）
- 新发现问题点：K 个
  1. …
  2. …
- 已修复：…
- 结论：未收敛 / 已收敛
```

---

## 5. 反例

- ❌ PRD 写完直接写方案，未 invoke PRD 模式
- ❌ 把 PRD 自查与方案自查混为一轮，或用方案模式替代 PRD 模式
- ❌ 阶段产物未与上一阶段对齐就推进，或只在对话口头说明对齐
- ❌ 实现自查只跑测试 / 只扫 diff，未逐条对照技术方案决策清单与验收标准
- ❌ 只自查一轮就宣称收敛
- ❌ K>2 仍说「差不多了」
- ❌ 不列问题点编号，只口头说「没问题」
- ❌ 实现模式发现方案错误却直接改代码不改方案
- ❌ 把上轮已修问题重复计入本轮 K
- ❌ 未 Read 本 SKILL、仅凭 `feature-dev-workflow.mdc` 摘要执行自查
- ❌ 只做歧义词 grep、不做现网对照与七透镜
- ❌ 方案只写一句「样式纪律 / 复用共享组件」就判定 UI 规格已写死（U1–U9 未落 D 决策）
- ❌ 同一页面第 2 次视觉反馈仍按定点补丁 / 快速通道处理，不回 Stage 1 做覆盖审计
- ❌ 方案只写 Controller 测试迁移，漏 ServiceTests / FilterTests / 集成 SQL
- ❌ 鉴权只补 `create` 路径，漏 `update` 改关联 id 或 `ownedXxx` 私有方法
- ❌ permissions 写「去掉 X」却不给改后的完整列表
- ❌ 方案内部自洽但违反 `.cursor/rules` 强规范（分层职责 / 落包 / 注入 / 错误码），留到编码阶段才撞墙返工
- ❌ 前端新增功能 / 重构只看业务能不能跑，不按 UI 规范对齐，把 UI 债留到下一轮反馈
- ❌ 用 `expect(code).toContain(...)` 或 lint/test/build 通过当作 UI 已达标，没有浏览器截图 / DOM 证据
- ❌ 方案改了实现路径却沿用旧 §修订记录轮次，或分期改写后不重跑方案自查

## 6. 仓库配套

| 文件 | 用途 |
|------|------|
| `.cursor/rules/feature-dev-workflow.mdc` | 总流程、**何时 invoke 本技能**、阶段门禁 |
| `.cursor/skills/feature-delivery-pipeline/SKILL.md` | Stage 0–7 状态机、阶段产物对齐矩阵 |
| `.cursor/rules/tech-spec-decisive.mdc` | 方案怎么写死；定稿自检清单供方案模式输入 |
| `docs/PRD/YYYY-MM-DD-*PRD.md` | PRD 模式操作对象；§修订记录 驱动轮次 N |
| `docs/技术方案/YYYY-MM-DD-*.md` | 方案模式操作对象；实现模式逐条对照对象；§修订记录 驱动轮次 N |
