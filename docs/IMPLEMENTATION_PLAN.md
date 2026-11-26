# NORTHSTAR — 分阶段实施计划（IMPLEMENTATION_PLAN）

上游：`docs/PRD.md`、`docs/TECHNICAL_DESIGN.md`、`docs/DESIGN_BRIEF.md`。验收用例（AT-xxx）见 `docs/ACCEPTANCE_TESTS.md`。执行规则见 `docs/CODEX_HANDOFF.md`。

## 1. 原则

- **严格按阶段顺序**执行；每阶段结束时可运行、可演示、测试全绿，再进入下一阶段。
- 先数据与计算，后界面；先横切能力（数据导入导出、设置），后业务模块。这样每个模块写完即可被验证。
- 只实现本阶段列出的内容；PRD 中的 P1/P2 需求不得提前实现。
- 每阶段的 UI 工作都遵循 `DESIGN_BRIEF.md`，并在阶段末做 Impeccable 设计审查（见 CODEX_HANDOFF §5）。

## 2. 阶段总览与依赖

```
阶段 0 脚手架 ─► 阶段 1 领域与数据层 ─► 阶段 2 设计系统与外壳 ─► 阶段 3 任务与 Overview 核心
                                                                      │
        阶段 7 打磨与端到端 ◄─ 阶段 6 每周复盘与 Overview 收尾 ◄─ 阶段 5 Career 与 Income ◄─ 阶段 4 Academic 与 Projects
```

| 阶段 | 主题 | 依赖 | 规模 |
|---|---|---|---|
| 0 | 脚手架与工具链 | 无 | S |
| 1 | 领域模型、数据层、种子数据、导入导出 | 0 | L |
| 2 | 设计系统、应用外壳、设置与数据页 | 1 | L |
| 3 | 任务、工时、优先级引擎、Overview 核心、北轴 | 2 | L |
| 4 | Academic、Projects、考试期 | 3 | L |
| 5 | Career、Income | 4 | L |
| 6 | Weekly Review、Overview 收尾 | 5 | M |
| 7 | 响应式、无障碍、端到端、性能、最终验收 | 6 | M |

## 3. 各阶段详述

### 阶段 0：脚手架与工具链

**任务**
1. 用 Vite 创建 React + TypeScript 项目；配置 `strict`、`noUncheckedIndexedAccess`、路径别名 `@/`。
2. 安装白名单依赖（TECHNICAL_DESIGN §1.1，阶段 7 才需要的 Playwright 与 axe 暂不装）。
3. 配置 ESLint（含 `no-restricted-globals`、`no-restricted-imports`、`jsx-a11y`）、Prettier、Vitest（jsdom + RTL + jest-dom）。
4. 建立 `TECHNICAL_DESIGN §3` 的目录骨架（空 `index.ts` 占位即可）。
5. `index.html`：`lang="zh-CN"`、viewport（`viewport-fit=cover`）、theme-color、favicon（北刻度 SVG）。
6. 配置 npm scripts：`dev`、`build`、`preview`、`typecheck`、`lint`、`test`、`test:run`、`check`。
7. 创建根目录 `AGENTS.md`（指向 `docs/CODEX_HANDOFF.md`）与 `docs/PROGRESS.md`、`docs/OPEN_QUESTIONS.md`。

**交付物**：可运行的空白应用；`npm run check` 通过；一个冒烟测试（App 能渲染）。

**退出标准**：AT-QG-02（构建通过）；ESLint 能在 `src/data/storage` 之外对 `localStorage` 报错（写一个临时用例验证后删除）。

### 阶段 1：领域模型、数据层、种子、导入导出

**任务**
1. `domain/schema.ts`（zod）与 `types.ts`：按 TECHNICAL_DESIGN §4 实现全部集合与 `AppData`、信封。
2. `clock.ts`、`ids.ts`、`dates.ts`（含 `weekStart`、`diffDays` 等），并写单元测试（含 §6.1 周数据样例）。
3. `data/storage`：适配器接口、`localStorageAdapter`、`memoryAdapter`、信封、键、占用估算。
4. `integrity.ts`（悬空引用置空与统计）、`migrations/index.ts`（当前仅版本 1，保留迁移框架并测试"高版本拒绝"）。
5. `seed/starter.ts`、`seed/demo.ts`、`seed/empty.ts`：按 TECHNICAL_DESIGN §4.1–4.2；种子必须通过 schema 校验（测试）。
6. `importExport.ts`、`backup.ts`：导出、校验、预览模型、替换、自动备份。
7. `store/`：外部存储、`hooks.ts`、`undo.ts`、持久化防抖与刷写、`BootGate` 状态机（booting/ready/recovery）。
8. 先实现通用 CRUD commands 与 `resetTo`、`replaceAll`；领域命令随各模块阶段补充。

**交付物**：无界面也可通过测试验证的完整数据层；种子与演示数据；导入导出往返测试。

**退出标准**：AT-DATA-01–06、AT-ERR-01/02/05（数据层部分）、AT-A11Y-02；`domain` 与 `data` 行覆盖 ≥ 90%。

### 阶段 2：设计系统、外壳、设置与数据页

**依赖**：阶段 1。

**任务**
1. `styles/tokens.css`（DESIGN_BRIEF §3 全部令牌）、`fonts.css`、`base.css`（重置、焦点环、`prefers-reduced-motion`）。
2. UI primitives：Button、Field（含 TextInput/Select/Textarea/日期）、Checkbox、Segmented、Tag、Dialog、Sheet（同一表单容器，桌面/手机自适应）、Toast + `LiveRegion`、Banner、EmptyState、Ledger、Numeral。每个都带 RTL 测试（状态、键盘、可访问名称）。
3. 布局：`AppShell`、`NavRail`（桌面）、`TopNav`（平板）、`BottomNav` + 更多面板（手机）、`PageHeader`、跳到主要内容链接。
4. 路由（`createHashRouter`）与所有页面的占位页（含 404、`/recover`），页面标题。
5. 保存状态指示、持久化错误横幅、全局 `ErrorBoundary`。
6. **设置与数据页**：偏好表单（FR-SH-04）、导出、导入（含预览）、三种重置（`RESET` 确认）、存储占用。
7. `/recover` 恢复页（FR-DM-04）。
8. 快速添加对话框的外壳（表单字段在阶段 3 完成）与快捷键框架（`Q`、`?`、`Esc`）。

**交付物**：可导航的应用外壳；数据管理功能完整可用；设计令牌与组件库。

**退出标准**：AT-NAV-01、AT-SET-01、AT-DATA-*（界面层）、AT-ERR-*；Impeccable 对外壳与组件库做第一次设计审查并修复问题。

### 阶段 3：任务、工时、优先级引擎、Overview 核心

**依赖**：阶段 2。

**任务**
1. 任务表单与 commands：创建/编辑/删除（含撤销）、状态流转、`completeTask`、关联选择器（目标/课程/项目/里程碑/技能；此阶段课程与项目选项可为空）。
2. `/tasks` 页：筛选、排序、得分详情展开（FR-TK-04、FR-TK-05）。
3. 工时日志：表单、完成任务后的"记录用时"提示、列表（FR-TK-06）。
4. `priority.ts`、`weekStats.ts`（`weekCompletion`）、`exams.ts`、`timeline.ts`、`overview.ts`、`checklist.ts` 及单元测试（必须包含 §6.1 优先级样例）。
5. Overview 核心：今日焦点（含理由）、本周完成情况（含每日刻度）、设置清单、演示数据横幅、**北轴**（事件来源先接入：目标日期、任务截止；其余来源在后续阶段接入）与"以列表查看"。
6. Overview 的状态表框架（五行，尚无数据的行显示空状态与入口）。
7. 北轴一次性绘制动效与 `prefers-reduced-motion` 回退（DESIGN_BRIEF §6）。

**交付物**：用户可以完整管理任务并获得可解释的"今日焦点"；北轴可用。

**退出标准**：AT-TASK-*、AT-TIME-01、AT-OV-01–03、AT-OV-09（部分来源）；§6.1 优先级样例全部通过。

### 阶段 4：Academic 与 Projects、考试期

**依赖**：阶段 3。

**任务**
1. **Academic**：课程 CRUD（含影响提示的删除）、考试倒计时、课程详情三标签页（复习任务含批量添加、知识点含掌握度分段控件、错题含"标记已复习"）、课程进度、考试期视图开关。
2. **考试期**：`examModeState` 接入优先级、Overview 横幅与版面调整、设置中的自动/开/关。
3. **Projects**：项目 CRUD（含预置项目、链接校验）、状态、技术栈标签、里程碑、项目任务、成果（含技能声明表单与 Toast 提示证据等级变化）、`projectProgress`。
4. Overview 接入：下一场考试卡、学业行、项目行、技术学习行；北轴接入考试与里程碑。
5. 领域命令：`addOutcome`（返回证据等级变化）。
6. 删除课程/项目时的引用处理与确认（BR-08）。

**交付物**：学业与项目两条线完整可用，考试期行为可见。

**退出标准**：AT-ACA-*、AT-PRJ-*、AT-OV-04–06、AT-OV-10。

### 阶段 5：Career 与 Income

**依赖**：阶段 4（成果与项目是证据来源）。

**任务**
1. **Career**：技能 CRUD 与自评（写入 `SkillChange`）、岗位 CRUD、岗位要求 CRUD（含种子要求的"通用起点"标注）、`roleMatch`/`roleGaps` 与单元测试（§6.1 样例）、匹配页（两个 Numeral + 样本量 + 缺口列表）、`createTaskFromGap`、技能证据矩阵（`SkillScale`）、投递 CRUD 与漏斗、面试 CRUD。
2. **Income**：方向 CRUD、想法 CRUD 与 `convertIdeaToToolProject`、工具进度列表、订单 CRUD、`incomeMonthStats`/`bandPosition` 与单元测试（§6.1 样例）、区间仪表（`BandMeter`）、工时分配条（`TimeBar`）。
3. Overview 接入：实习准备行、副业行；北轴接入投递截止与面试。

**交付物**：求职与副业两条线完整可用，所有数字可追溯，无任何虚构数据。

**退出标准**：AT-CAR-*、AT-INC-*、AT-OV-07、AT-OV-08。

### 阶段 6：Weekly Review 与 Overview 收尾

**依赖**：阶段 5。

**任务**
1. `weekStats(data, weekStart)` 完整实现（BR-09）与单元测试。
2. Review 页：周选择器、自动统计区块（含各空状态）、手写复盘（防抖自动保存草稿）、下周优先事项（至多 3 条，`convertPriorityToTask`）、定稿（快照）与历史周。
3. 复盘页面文案审查：不得出现"AI 分析"等措辞（FR-WR-06）。
4. Overview 收尾：核对五行状态表的全部数字来源与跳转链接；设置清单四项自动打钩。
5. 清理：移除阶段性占位与未使用代码；补齐缺失的空状态。

**交付物**：功能范围 100% 完成（仅 MVP）。

**退出标准**：AT-REV-*、AT-OV-*（全部）。

### 阶段 7：响应式、无障碍、端到端、性能与最终验收

**依赖**：阶段 6。

**任务**
1. 安装 Playwright 与 axe；编写并运行 `tests/e2e/*`：冒烟、持久化、导入导出往返、响应式溢出、键盘流程、无功能按钮、零外部请求、axe。
2. 在 375/390/768/1024/1280/1440 宽度逐页检查并修复溢出与点击目标尺寸问题。
3. 键盘流程与焦点管理复核；对比度脚本或 axe 报告复核。
4. 性能：用 5000 任务 + 20000 工时的生成数据验证交互；路由级懒加载与包体积检查（NFR-08）。
5. 运行 Impeccable 的完整设计审查与打磨，逐项处理（CODEX_HANDOFF §5），把结论记入 `docs/design-review-log.md`。
6. 编写 `README.md`（运行、测试、数据备份说明）。
7. 逐条核对 `ACCEPTANCE_TESTS.md` 的全部 AT，填写 `docs/ACCEPTANCE_REPORT.md`（每条：通过/未通过/证据）。

**交付物**：可交付的 MVP、验收报告、README。

**退出标准**：CODEX_HANDOFF §7 的最终验收标准全部满足。

## 4. 每阶段完成定义（Definition of Done）

1. `npm run check` 全绿。
2. 本阶段列出的 AT 全部通过（自动化或按 ACCEPTANCE_TESTS 的手工步骤）。
3. 无控制台错误或警告（正常流程）。
4. 本阶段新增的每个按钮都有真实功能（不得存在占位按钮；未实现的功能不显示按钮）。
5. 新增的用户可见文案符合 DESIGN_BRIEF §8。
6. 更新 `docs/PROGRESS.md`（完成项、遗留项、与文档的偏差）；文档未覆盖的问题记入 `docs/OPEN_QUESTIONS.md`，并写明所选默认方案。
7. 提交一次，信息含阶段编号。

## 5. 风险与应对

| 风险 | 影响 | 应对 |
|---|---|---|
| 北轴布局（标签碰撞、聚合）复杂 | 阶段 3 延期 | 先实现 `buildAxisModel` 纯函数 + 单元测试，再画 SVG；聚合规则按 DESIGN_BRIEF §5.1，不做额外特效 |
| 优先级与匹配公式实现偏差 | 数字不可信 | 必须先写 §6.1 的手算样例测试，再实现 |
| 范围蔓延（P1/P2 功能） | 延期 | 严守阶段清单；新想法写入 `OPEN_QUESTIONS.md` |
| localStorage 容量或损坏 | 数据丢失 | 导出提示、自动备份、恢复页；阶段 1 就实现 |
| 设计"套模板" | 缺乏识别度 | 阶段 2 与阶段 7 做 Impeccable 审查；对照 DESIGN_BRIEF §1.2 与 §9 |
| 字体包安装失败 | 视觉偏差 | 回退到系统字体栈，布局不依赖字体度量 |
