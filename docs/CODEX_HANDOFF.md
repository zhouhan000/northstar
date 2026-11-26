# NORTHSTAR — Codex 交接文档（CODEX_HANDOFF）

这是给 Codex 的**统一入口**。你没有参与过前期讨论；读完本文和下列文档后，不需要再猜测产品需求。

## 1. 任务一句话

按阶段实现 **NORTHSTAR**——一个纯前端（React + TypeScript + Vite）、数据保存在浏览器本地、不调用任何外部 API 的个人成长指挥舱，覆盖六个模块：Overview、Academic、Projects、Career、Income、Weekly Review。UI 实现与质量检查使用 **Impeccable** 设计技能。

## 2. 必读文档与顺序

| 顺序 | 文件 | 读它是为了 |
|---|---|---|
| 1 | `PRODUCT.md` | 产品是什么、不是什么、全部 ASSUMPTION |
| 2 | `docs/PRD.md` | 功能需求（FR）与**业务规则（BR）——计算公式以此为准** |
| 3 | `docs/TECHNICAL_DESIGN.md` | 技术栈、目录、数据模型、持久化、错误处理、带手算结果的校验样例 |
| 4 | `docs/UX_SPEC.md` | 页面、导航、流程、状态、文案 |
| 5 | `docs/DESIGN_BRIEF.md` | 视觉令牌、字体、组件、数据可视化、动效 |
| 6 | `docs/IMPLEMENTATION_PLAN.md` | 阶段 0–7 的任务、依赖、退出标准 |
| 7 | `docs/ACCEPTANCE_TESTS.md` | 每条可执行的验收用例与数据集 |

文档冲突时的优先级：`PRODUCT.md` > `docs/PRD.md`（业务规则与范围）> `docs/TECHNICAL_DESIGN.md`（技术）> `docs/UX_SPEC.md`（交互）> `docs/DESIGN_BRIEF.md`（视觉）> `docs/ACCEPTANCE_TESTS.md` > `docs/IMPLEMENTATION_PLAN.md`。如果验收用例中的期望值与 PRD 公式冲突，以 PRD 为准，并修正用例，在 `docs/PROGRESS.md` 记录。

## 3. 开工前先做的三件事

1. 在仓库根目录创建 `AGENTS.md`（内容见 §9）。
2. 创建 `docs/PROGRESS.md` 与 `docs/OPEN_QUESTIONS.md`（空模板，格式见 §8）。
3. 如 Impeccable 要求仓库根目录存在 `DESIGN.md`，创建一个只写"设计规范见 `docs/DESIGN_BRIEF.md`"的指针文件，不复制内容（A-12）。

## 4. 硬性约束

**必须**

- 严格按 `IMPLEMENTATION_PLAN.md` 的阶段顺序；每阶段 `npm run check` 全绿、该阶段 AT 通过后才进入下一阶段。
- 业务计算只放在 `src/domain/selectors`，是纯函数，时间通过 `clock` 参数注入；先写 `TECHNICAL_DESIGN §6.1` 的手算样例测试，再实现。
- 所有数据读写经由 `store` 与 `data/storage`；页面与组件不得直接访问 `localStorage`。
- 所有颜色、间距、圆角、字号来自 `tokens.css`；遵循 DESIGN_BRIEF 的字体与组件规格。
- 每个可见按钮必须有真实功能；未实现的功能不渲染按钮。`disabled` 状态必须说明原因。
- 每个指标显示来源或分子/分母；没有数据时显示空状态，不画图、不显示 0% 进度。
- 中文界面文案遵循 DESIGN_BRIEF §8 与 UX_SPEC §7。
- 遇到文档没覆盖的问题：选择最保守的默认方案继续，并在 `docs/OPEN_QUESTIONS.md` 追加一行（问题、默认方案、影响范围）。

**禁止**

- 添加付费 API、任何网络请求（含 CDN、字体、统计）、后端服务。
- 引入 `TECHNICAL_DESIGN §1.1` 白名单之外的依赖（需要时先记入 OPEN_QUESTIONS，默认不加）。
- 虚构数据：不得预置客户、订单、收入、成绩、真实考试日期、实时招聘数据；演示数据必须带标记且不含收入类数据。
- 使用"AI 分析""智能洞察"等措辞；第一版没有大模型。
- 提前实现 PRD 中的 P1/P2 需求（计时器、合并导入、多标签页冲突处理、GitHub 同步等）。
- 使用渐变、阴影、装饰性图标、emoji、卡片网格式布局（见 DESIGN_BRIEF §1.2 与 §9）。
- 为了让测试通过而修改测试期望值（除非按 §2 的冲突规则修正，并记录）。

## 5. Impeccable 的使用方式

文档不假定 Impeccable 的具体命令名（A-11）。请按其实际提供的能力映射：

1. **实现前**：每个涉及 UI 的阶段开始时，让 Impeccable 读取 `PRODUCT.md` 与 `docs/DESIGN_BRIEF.md` 作为设计上下文；做版式、字体、色彩、动效决定时遵循其设计指引，但**令牌、字体、图表规格以 DESIGN_BRIEF 为准**。
2. **实现中**：按 DESIGN_BRIEF §4 的组件规格先完成 `ui/primitives`，再在页面中复用，不为单个页面新造一次性样式。
3. **阶段末的设计审查**：阶段 2（外壳与组件库）、阶段 4、阶段 5、阶段 6 各一次轻量审查；阶段 7 一次完整审查与打磨。审查内容包括：层级与对比、排版与行宽、间距节奏、响应式、交互状态、可访问性、动效、文案、是否落入模板化套路。
4. **处理审查结果**：逐条修复；若建议与 DESIGN_BRIEF 的硬性规则冲突（例如建议加渐变或阴影），以 DESIGN_BRIEF 为准并记录。所有结论记录到 `docs/design-review-log.md`（日期、阶段、发现、处理、是否采纳）。
5. 审查基线：`DESIGN_BRIEF §9` 清单与 `ACCEPTANCE_TESTS §14`。

## 6. 阶段工作流（每个阶段重复）

1. 阅读该阶段在 `IMPLEMENTATION_PLAN.md` 的任务与退出标准，以及对应的 FR/BR/AT。
2. 先写测试（至少是计算与数据层的测试），再写实现。
3. UI 工作：先查 DESIGN_BRIEF 的令牌与组件规格，再实现；完成后做自查（响应式 375/1280、键盘、空状态、错误状态）。
4. 运行 `npm run check`；运行该阶段的 E2E（阶段 7 之前以组件/集成测试为主）。
5. 更新 `docs/PROGRESS.md`；设计审查记录写入 `docs/design-review-log.md`。
6. 提交，信息格式：`phase-N: <完成内容>`。

## 7. 最终验收标准（阶段 7 退出条件）

全部满足才算完成：

1. 功能：PRD 中所有 P0 的 FR 已实现，且每个 FR 至少被一个测试引用；P1/P2 未实现。
2. `ACCEPTANCE_TESTS.md` 全部 AT 通过（AT-ERR-04 属 P1，不要求）；结果写入 `docs/ACCEPTANCE_REPORT.md`，每条含"通过/未通过/证据"。
3. `npm run check` 全绿；E2E（Chromium + 一个移动视口 + WebKit 冒烟）全绿。
4. AT-QG-01–07 满足：无控制台错误、无外部请求、无无功能按钮、覆盖率与包体积达标。
5. 数据：导出→清空→导入往返一致；损坏恢复路径可用；Starter 与 Demo 均不含订单、客户、收入。
6. 响应式：6 个宽度下所有路由无横向溢出；手机触控目标 ≥ 44px。
7. 无障碍：axe 无 serious/critical；键盘可完成核心流程；对比度满足 DESIGN_BRIEF §3.1。
8. 设计：`docs/design-review-log.md` 中无未处理的高优先级问题；`DESIGN_BRIEF §9` 十项全部勾选，并附桌面与手机截图。
9. `README.md` 说明运行、测试、数据备份与恢复方式。
10. `docs/OPEN_QUESTIONS.md` 中的每一项都已有明确的默认方案，且没有一项会改变数据模型或公式。

## 8. 记录文件格式

`docs/PROGRESS.md`

```
## 阶段 N — 状态（进行中/完成）
- 完成：…
- 遗留：…
- 与文档的偏差（及理由）：…
- 验证：npm run check 结果；通过的 AT 列表
```

`docs/OPEN_QUESTIONS.md`

```
| 日期 | 问题 | 采用的默认方案 | 影响范围 |
```

## 9. `AGENTS.md` 内容

```
# AGENTS.md — NORTHSTAR

开始任何工作前先读 docs/CODEX_HANDOFF.md，并按其中的顺序阅读其余文档。

- 按 docs/IMPLEMENTATION_PLAN.md 的阶段顺序工作，每阶段 `npm run check` 全绿后再继续。
- 不添加付费 API、外部请求或白名单之外的依赖。
- 不虚构数据；不使用 "AI 分析" 措辞。
- 业务计算只在 src/domain/selectors；页面不直接访问 localStorage。
- 颜色/间距/字体只用 tokens.css 的令牌；UI 变更遵循 docs/DESIGN_BRIEF.md 并用 Impeccable 做设计审查。
- 文档未覆盖的问题记入 docs/OPEN_QUESTIONS.md 并按保守默认继续。
```

## 10. 可直接粘贴给 Codex 的起始指令

```
请先阅读 docs/CODEX_HANDOFF.md，然后依次阅读 PRODUCT.md、docs/PRD.md、docs/TECHNICAL_DESIGN.md、docs/UX_SPEC.md、docs/DESIGN_BRIEF.md、docs/IMPLEMENTATION_PLAN.md、docs/ACCEPTANCE_TESTS.md。
读完后：1）用 5–10 句话复述产品、技术栈和阶段划分；2）列出你发现的文档矛盾或缺口（没有就写"无"）；3）完成 CODEX_HANDOFF §3 的开工前三件事；4）开始阶段 0。
每个阶段结束时汇报：完成项、通过的 AT、遗留项、与文档的偏差。不要一次实现多个阶段。
```
