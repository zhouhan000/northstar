# NORTHSTAR — 技术设计（TECHNICAL_DESIGN）

上游：`PRODUCT.md`、`docs/PRD.md`（业务规则 BR-xx 的权威定义在 PRD）、`docs/UX_SPEC.md`。本文给出能让工程师直接动手的结构、数据模型与约束，**不包含业务源代码**。

## 1. 技术选型与理由

| 领域 | 选择 | 理由 | 替代方案与放弃原因 |
|---|---|---|---|
| 框架 | React 18+ / TypeScript（strict） | 需求指定；类型系统适合建模关联数据 | Vue/Svelte：偏离需求与既有技能栈 |
| 构建 | Vite | 零配置、快、静态产物 | CRA：已停止维护；Next.js：不需要服务端 |
| 路由 | `react-router-dom` 的 `createHashRouter` | 静态托管、本地直接打开都能用 | 自写路由：多出维护成本；History 路由：需服务器回退配置 |
| 样式 | 纯 CSS + CSS Variables + CSS Modules（Vite 原生支持，零依赖） | 令牌化、作用域隔离、不引入运行时 | Tailwind：令牌与设计简报的映射不直观；CSS-in-JS：运行时开销 |
| 状态 | 自写外部存储 + `useSyncExternalStore`（约百行） | 数据是单一文档，需要集中命令、撤销与持久化；零依赖 | Redux/Zustand：对本规模过重/新增依赖；Context+useReducer：重渲染范围难控 |
| 持久化 | `localStorage`，单文档信封 + 版本号 + 备份槽 | 同步、简单、可原子写入；规模（约 10³ 条）远低于 5MB 上限 | IndexedDB：异步复杂度高，收益在大数据量才显现；SQLite WASM：体积大且违反"避免过度工程化" |
| 校验 | `zod` | 导入文件不可信，必须做结构校验；类型可由 schema 推导，避免双份定义 | 手写校验：易漏、错误路径难统一 |
| 图表 | 手写 SVG/HTML 组件 | 北轴、证据刻度等是定制图形，通用图表库反而受限；零依赖 | Recharts/D3：体积大、样式难与设计简报一致 |
| 日期 | 原生 `Date` + `Intl.DateTimeFormat`，自写日期字符串工具 | 全应用使用 `YYYY-MM-DD` 日历日，逻辑有限 | dayjs/date-fns：为少量函数引入依赖 |
| 字体 | `@fontsource-variable/newsreader`、`@fontsource/ibm-plex-sans`、`@fontsource/ibm-plex-mono`，只引入 latin 子集 | 随构建打包，保证运行时零外部请求（A-08） | Google Fonts：违反离线与隐私约束 |
| 测试 | Vitest + React Testing Library + user-event + jsdom；Playwright + `@axe-core/playwright` | 见 §10 | Jest：与 Vite 配置重复 |

### 1.1 依赖清单（白名单）

**运行时**：`react`、`react-dom`、`react-router-dom`、`zod`、上述 3 个字体包。

**开发**：`vite`、`@vitejs/plugin-react`、`typescript`、`vitest`、`jsdom`、`@testing-library/react`、`@testing-library/jest-dom`、`@testing-library/user-event`、`eslint`、`typescript-eslint`、`eslint-plugin-react-hooks`、`eslint-plugin-jsx-a11y`、`prettier`、`@playwright/test`、`@axe-core/playwright`（后两者在阶段 7 引入）。

新增白名单之外的依赖前，必须在 `docs/OPEN_QUESTIONS.md` 记录必要性与替代方案，默认不添加。

## 2. 分层架构

```
UI 组件 (features/*, ui/*)
   │  只通过 hooks 读取；只通过 commands 写入
   ▼
hooks（useStore / useSelector / useToday）
   │
   ▼
selectors（domain/selectors/*，纯函数，无 UI、无存储、无 Date.now）
   ▲
store（外部存储 + commands + 撤销）
   │
   ▼
persistence adapter（localStorage 实现 | 内存实现 | 未来 HTTP 实现）
```

硬规则：

1. 页面与组件**不得**访问 `localStorage`/`sessionStorage`（ESLint `no-restricted-globals` 在 `src/data/storage/**` 之外报错）。
2. 业务计算（BR-01…BR-09）只存在于 `domain/selectors`，必须是纯函数，当前时间通过参数 `clock` 注入。
3. 所有写操作经由 `store/commands`，commands 负责更新 `updatedAt`、维护引用完整性、生成撤销信息。
4. features 之间不得引用对方内部文件，只能通过各自 `index.ts` 的导出或 `domain`/`ui` 层。

## 3. 目录结构

```
northstar/
├─ AGENTS.md                      # 指向 docs/CODEX_HANDOFF.md 的简短入口
├─ PRODUCT.md  (DESIGN.md 可选，A-12)
├─ docs/…
├─ index.html                     # lang="zh-CN"、viewport-fit=cover、theme-color
├─ package.json  tsconfig.json  vite.config.ts  eslint.config.js  playwright.config.ts
├─ public/favicon.svg
├─ src/
│  ├─ main.tsx  App.tsx  routes.tsx
│  ├─ domain/
│  │  ├─ schema.ts                # zod：唯一的数据结构定义
│  │  ├─ types.ts                 # 由 schema 推导的类型 + 枚举常量
│  │  ├─ constants.ts             # 等级量表、默认设置、类别名称
│  │  ├─ clock.ts  ids.ts  dates.ts
│  │  └─ selectors/
│  │     priority.ts  exams.ts  weekStats.ts  roleMatch.ts  projects.ts
│  │     income.ts  timeline.ts  overview.ts  checklist.ts  index.ts
│  ├─ data/
│  │  ├─ storage/  PersistenceAdapter.ts  localStorageAdapter.ts  memoryAdapter.ts
│  │  │            envelope.ts  keys.ts  usage.ts
│  │  ├─ migrations/  index.ts
│  │  ├─ importExport.ts  backup.ts  validate.ts  integrity.ts
│  │  └─ seed/  starter.ts  demo.ts  empty.ts
│  ├─ store/  store.ts  hooks.ts  commands/*.ts  undo.ts
│  ├─ ui/
│  │  ├─ primitives/   Button Field Dialog Sheet Toast Banner Segmented Checkbox Tag Ledger EmptyState LiveRegion
│  │  ├─ layout/       AppShell NavRail TopNav BottomNav PageHeader Section
│  │  └─ viz/          NorthAxis SkillScale TimeBar WeekTicks BandMeter Numeral
│  ├─ features/
│  │  overview/  academic/  projects/  career/  income/  review/  tasks/  settings/  recover/
│  │  └─ 每个含 pages/ components/ forms/ hooks/ index.ts
│  ├─ styles/  tokens.css  base.css  fonts.css
│  └─ test/  setup.ts  factories.ts  fixtures.ts  clock.ts
└─ tests/e2e/  smoke  persistence  import-export  responsive  keyboard  dead-buttons  network  a11y
```

## 4. 数据模型

所有集合定义在 `domain/schema.ts`（zod），类型由其推导。

**通用字段**：`id`（字符串，`<前缀>_<uuid>`，由 `ids.ts` 生成，客户端生成以便未来离线/同步）、`createdAt`、`updatedAt`（ISO 日期时间）、`origin`（`seed` | `demo` | `user`，用于演示数据标记与重置）。日期字段类型为 `YYYY-MM-DD` 字符串（本地日历日，避免时区漂移）；时间戳为 ISO 字符串。

**根文档 `AppData`**：`settings`（单对象）+ 下列集合数组。

| 集合（前缀） | 字段 |
|---|---|
| `settings` | `weekStartsOn`(1)、`timezone`(`Asia/Shanghai`)、`examMode`(`auto`/`on`/`off`)、`examLeadDays`(14)、`sideWeeklyHours{min,max}`(4,6)、`sideMonthlyIncome{min,max}`(300,1000)、`currency`(`CNY`)、`internshipWindow{label,start,end}`、`cities[]`、`checklistDismissed`、`lastExportedAt?` |
| `goals`（`goal`） | `title`、`area`、`description?`、`targetDate?`、`status`(`active`/`done`/`paused`/`dropped`) |
| `tasks`（`task`） | `title`、`notes?`、`kind`(`general`/`review`)、`status`(`todo`/`doing`/`done`/`dropped`)、`priority`(1 高/2 中/3 低)、`dueDate?`、`estimateMin?`、`completedAt?`、`area?`、`goalId?`、`courseId?`、`projectId?`、`milestoneId?`、`skillIds[]` |
| `timeLogs`（`time`） | `date`、`minutes`(1–1440)、`category`(`academic`/`tech`/`career`/`income`/`other`)、`taskId?`、`projectId?`、`courseId?`、`orderId?`、`directionId?`、`note?` |
| `courses`（`course`） | `name`、`credits?`、`examDate?`、`examTime?`、`location?`、`notes?`、`status`(`active`/`archived`) |
| `knowledgePoints`（`kp`） | `courseId`、`chapter?`、`title`、`mastery`(0–3 或 `null`=未评估)、`lastReviewedOn?`、`notes?` |
| `mistakes`（`mis`） | `courseId`、`knowledgePointId?`、`question`、`myAnswer?`、`correctAnswer?`、`cause`(`concept`/`calculation`/`careless`/`memory`/`other`)、`status`(`open`/`mastered`)、`reviewCount`、`lastReviewedOn?` |
| `projects`（`prj`） | `name`、`summary?`、`kind`(`portfolio`/`learning`/`tool`)、`status`(`idea`/`active`/`paused`/`shipped`/`archived`)、`stack[]`、`repoUrl?`、`startedOn?`、`nextAction?`、`directionId?` |
| `milestones`（`ms`） | `projectId`、`title`、`dueDate?`、`status`(`todo`/`done`)、`doneAt?` |
| `outcomes`（`out`） | `title`、`kind`(`feature`/`exam`/`certificate`/`writing`/`income`/`other`)、`date`、`url?`、`description?`、`projectId?`、`courseId?`、`directionId?`、`skillClaims[{skillId, level 1–4}]` |
| `skills`（`skill`） | `name`、`category`(`language`/`cs`/`backend`/`data`/`tools`/`ai`/`other`)、`selfLevel`(0–4 或 `null`) |
| `skillChanges`（`sc`） | `skillId`、`date`、`from`(0–4 或 null)、`to`(0–4)、`note?` |
| `roles`（`role`） | `name`、`description?`、`status`(`watching`/`later`)、`requirements[{id, skillId, requiredLevel 1–4, importance `must`/`important`/`bonus`, sourceNote?, origin}]` |
| `applications`（`app`） | `company`、`roleTitle`、`roleId?`、`city?`、`channel?`、`status`(`planned`/`applied`/`assessment`/`interview`/`offer`/`rejected`/`withdrawn`)、`appliedOn?`、`deadline?`、`url?`、`notes?` |
| `interviews`（`iv`） | `applicationId`、`date`、`round`、`format`(`online`/`onsite`/`phone`/`other`)、`questions?`、`reflection?`、`result`(`pending`/`pass`/`fail`/`unknown`) |
| `incomeDirections`（`dir`） | `name`、`description?`、`status`(`idea`/`validating`/`building`/`selling`/`paused`)、`targetCustomer?` |
| `incomeIdeas`（`idea`） | `directionId?`、`title`、`problem?`、`hypothesis?`、`validationSteps?`、`status`(`new`/`validating`/`validated`/`rejected`/`building`) |
| `orders`（`ord`） | `title`、`clientLabel?`、`source?`、`directionId?`、`status`(`inquiry`/`quoted`/`in_progress`/`delivered`/`paid`/`cancelled`)、`quotedAmount?`、`receivedAmount?`、`receivedOn?` |
| `weeklyReviews`（`wr`） | `weekStart`（唯一）、`wins?`、`blockers?`、`lessons?`、`nextPriorities[{id, text, taskId?}]`(≤3)、`status`(`draft`/`finalized`)、`finalizedAt?`、`snapshot?`（`WeekStats`，定稿时写入） |

**关系**：`Task →(goal|course|project|milestone|skills)`；`Outcome →(project|course|direction|skills)`；`Project(kind=tool) → direction`；`TimeLog →(task|project|course|order|direction)`；`Order → direction`；`Interview → application`。除依附关系（知识点/错题 → 课程、里程碑 → 项目、面试 → 投递，随父级级联删除）外，外键均可空；删除策略以 PRD BR-08 为准。编辑种子岗位要求时，该要求的 `origin` 改为 `user`。

**任务领域 `taskArea`**（用于筛选与考试期判断，纯函数）：优先 `task.area`；否则有 `courseId` → `academic`；有 `projectId` → 项目 `kind=tool` 取 `income`，否则取 `tech`；否则取目标的 `area`；否则 `general`。

**工时类别默认值**：新增工时时由关联任务的 `taskArea` 映射（`academic`→`academic`，`tech`→`tech`，`career`→`career`，`income`→`income`，其余→`other`），用户可改。

### 4.1 初始配置（Starter）种子

| 内容 | 规格 |
|---|---|
| 设置 | 默认值见上表；`internshipWindow` = 2027 暑期（A-02：目标日期 2027-03-01 为投递开始；窗口起止 2027-06-01 至 2027-09-30，A-02） |
| 目标（5） | 完成本学期期末考试（academic）；2027 暑期技术实习投递准备（career，目标日期 2027-03-01）；让 competition-hub 达到可展示版本（tech）；掌握 Python 数据结构与算法基础（tech）；做出第一个可交付的 Python 工具（income） |
| 项目（3） | student-data-platform、competition-hub、python-ai-growth-archive；`kind=portfolio`；`status=active`；`stack=['Python']`；`repoUrl` 空（A-14、A-15） |
| 技能（19） | Python；数据结构与算法；HTTP 与 REST；FastAPI；SQL；SQLite；MySQL/PostgreSQL；Git 与 GitHub；Linux 基础；Docker 基础；pytest 测试；Redis；异步编程；LLM API 调用；提示词与结构化输出；Embedding 与向量检索；RAG 流程；评估与调试；数据清洗；`selfLevel` 全部为 `null` |
| 岗位（2） | Python Backend Developer（12 条要求）、AI Application Developer（10 条要求），要求来自通用认知，`origin=seed` 且 `sourceNote="通用起点，非实时招聘数据，请用真实 JD 替换"`（A-03） |
| 副业方向（3） | Excel 批量合并与去重工具；Python 自动化脚本；数据整理与清洗；状态均为 `idea` |
| 课程 / 任务 / 成果 / 订单 / 收入 / 投递 | **全部为空**（A-13、FR-IN-07） |

### 4.2 演示数据（Demo）

由 `demo.ts` 以"今天"为基准生成（日期相对偏移，因此总是有效）：3 门示例课程（其中一门考试在 10 天后）、约 12 条任务、6 个知识点、3 道错题、若干工时日志、2 个项目里程碑、2 条成果、1 条"planned"投递。所有条目 `origin=demo`，标题前缀"[演示]"，Overview 顶部显示"当前为演示数据"横幅与"清除演示数据"按钮。**不含订单、客户、收入、成绩。**

## 5. 状态管理

- `store.ts` 保存 `{ phase: 'booting'|'ready'|'recovery', data: AppData, persistence: { lastSavedAt?, error? }, undo?: UndoEntry }`。
- 对外 API：`getState()`、`subscribe()`、`dispatch(command)`；`hooks.ts` 提供 `useStore(selector)`（基于 `useSyncExternalStore`）、`useToday()`（每天 0 点与 `visibilitychange` 时刷新）。
- **commands**：每个集合有 create/update/remove；另有领域命令：`completeTask`、`setSkillSelfLevel`（同时写入 `SkillChange`）、`addOutcome`（返回受影响技能的证据等级前后值，供 Toast 使用）、`convertIdeaToToolProject`、`createTaskFromGap`、`convertPriorityToTask`、`finalizeWeek`（写入快照）、`resetTo('starter'|'demo'|'empty')`、`replaceAll(envelope)`。
- commands 是纯函数 `(data, input, ctx) => { data, undo? }`，`ctx` 含 `clock` 与 `newId`，便于测试。
- **撤销**：破坏性命令返回逆操作；store 只保留最近一条，8 秒后清除；新的破坏性操作覆盖旧的。
- **派生数据**：只在 selectors 计算；用 `useMemo` 以 `data` 引用与 `today` 为依赖；按 id 的索引由 `buildIndex(data)` 缓存（`WeakMap<AppData, Index>`）。

## 6. 业务计算（selectors）

实现必须逐条符合 PRD 的 BR 定义。清单与签名意图：

| 模块 | 函数 | 对应 |
|---|---|---|
| `dates.ts` | `toDateString`、`addDays`、`diffDays`（日历日差）、`weekStart`、`weekRange`、`isInRange`、`formatCountdown` | A-01、FR-AC-02 |
| `priority.ts` | `taskArea`、`scoreTask(task, ctx) → { score, reasons[] }`、`rankTasks`、`getTodayFocus` | BR-01、FR-TK-05 |
| `exams.ts` | `getNextExam`、`examModeState(data, today) → { active, reason }` | BR-02 |
| `weekStats.ts` | `weekCompletion`、`weekStats(data, weekStart)` | BR-03、BR-09 |
| `roleMatch.ts` | `skillEvidenceLevel`、`roleMatch`、`roleGaps` | BR-04–06 |
| `projects.ts` | `projectProgress`（含最近活动日期） | FR-PR-06 |
| `income.ts` | `incomeMonthStats`、`bandPosition` | FR-IN-05、BR-07 |
| `timeline.ts` | `buildTimelineEvents(data, today, range)`、`buildAxisModel(events, today, width)`（含聚合与交错布局，纯几何） | FR-OV-08 |
| `overview.ts` | `overviewModel(data, today)`（聚合上述结果，不含 UI） | FR-OV-* |
| `checklist.ts` | `onboardingChecklist(data)`：①存在至少一门带考试日期的课程；②至少一个技能的 `selfLevel` 非空；③至少一个岗位存在 `origin=user` 的要求；④`settings.lastExportedAt` 非空 | UX §4.1 |

### 6.1 带手算结果的校验样例（必须写成单元测试）

固定时钟 `today = 2026-12-02`（周三，本周 2026-11-30 至 2026-12-06）；`examLeadDays = 14`；`examMode = auto`。课程"离散数学"考试日 2026-12-12（距今 10 天，考试期启用）。

**优先级（BR-01）**

| 任务 | 条件 | 计算 | 得分 |
|---|---|---|---|
| T4 交实验报告 | 关联离散数学；优先级低；截止 2026-11-30（逾期 2 天）；状态进行中 | 100 + 2×2 = 104；重要性 0；考试上下文 40 + round((14−10)/14×20) = 46；动量 10 | **160** |
| T1 复习第 3 章 | 关联离散数学；优先级中；截止 2026-12-05（3 天） | 40；15；46 | **101** |
| T2 给爬虫加去重 | 项目任务；优先级高；截止 2026-12-03（1 天） | 70；30；非学业但截止在 2 天内，无惩罚 | **100** |
| T3 写路由 | 项目任务；优先级中；截止 2026-12-20（18 天） | 10；15；非学业且不紧迫 −25 | **0** |

排序（仅 T1–T4）：T4、T1、T2、T3；`FX-A` 另含 T6（中优先级，截止 12-04，不属学业但在 2 天内，无惩罚，得分 55 + 15 = 70）。T1 的理由列表应为：`3 天后截止 +40`、`优先级 中 +15`、`考试在 10 天后（考试期） +46`。

**岗位匹配（BR-05/06）**：四条要求——Python（要求 3，必需 w=3）、FastAPI（3，必需 w=3）、SQL（2，重要 w=2）、Docker（2，加分 w=1）。证据等级：Python 3、FastAPI 2、SQL 0、Docker 0；自评：Python 3、FastAPI 3、SQL 2、Docker 未评估。

- 证据匹配 = (3×1 + 3×2/3 + 2×0 + 1×0) / 9 = 5/9 = 55.56% → 显示 **56%**。
- 自评匹配 = (3×1 + 3×1 + 2×1 + 1×0) / 9 = 8/9 = 88.89% → 显示 **89%**。
- 缺口：SQL 2.0、FastAPI 1.0、Docker 1.0（并列时按权重降序，再按名称），Python 无缺口。顺序：SQL、FastAPI、Docker。
- 少于 3 条要求时返回"不计算"。

**副业统计（2026-12 月）**：订单 A 已收款 2026-12-01 实收 300；订单 B 已收款 2026-11-28 实收 500（上月）；订单 C 进行中报价 400。本月副业工时日志：2026-12-01 120 分钟、2026-12-02 180 分钟。结果：本月实收 **¥300**；本月副业工时 **5 小时**；有效时薪 **¥60/小时**；若工时为 0 或实收为 0，时薪返回"—"。月目标区间 [300, 1000]：300 属于"在区间内"（含端点）。

**周数据**：`weekStart('2026-12-02', 1) = '2026-11-30'`；`diffDays('2026-12-12','2026-12-02') = 10`。

## 7. 持久化

### 7.1 适配器接口

`PersistenceAdapter`：`load() → Promise<LoadResult>`（`empty` | `ok(envelope)` | `corrupt(raw, reason)` | `unavailable(reason)`）；`save(envelope) → Promise<SaveResult>`（`ok` | `quota` | `unavailable` | `error`）；`readBackup()`、`writeBackup(entry)`；`clear()`；`estimateUsage()`。本地实现内部是同步的，但接口为异步，以便未来替换。

### 7.2 存储键与信封

| 键 | 内容 |
|---|---|
| `northstar:v1:data` | `{ app: 'northstar', schemaVersion: 1, savedAt, data }` |
| `northstar:v1:backup` | `{ reason: 'import'/'reset'/'migration', at, envelope }`，仅 1 份 |
| `northstar:v1:corrupt` | 最近一次损坏的原始字符串（仅 1 份，供手工取回） |
| sessionStorage `northstar:axis-played` | 北轴动画是否已播放 |

### 7.3 读写策略

- **写**：命令后 250ms 防抖保存；`visibilitychange=hidden`、`pagehide` 时立即同步刷写；写入失败不回滚内存状态。
- **读（启动）**：`load` → 解析 JSON → `validate`（zod）→ `integrity`（悬空引用置空并生成警告）→ 迁移 → 进入 `ready`。任一步失败进入 `recovery`，并把原文写入 `corrupt` 键。
- **迁移**：`migrations/index.ts` 是 `{from, to, migrate}` 的有序列表；`CURRENT_SCHEMA_VERSION = 1`。低于当前版本 → 先写备份再迁移；高于当前版本 → 拒绝并提示"该数据来自更新版本"。
- **空存储**：首次启动载入 Starter 并保存。
- **多标签页（P1，FR-DM-06）**：监听 `storage` 事件；保存前比对已知 `savedAt`，不一致则暂停写入并显示"另一标签页更新了数据"横幅，由用户选择"载入最新数据"。

### 7.4 导入导出

- 导出文件名 `northstar-export-YYYYMMDD-HHmm.json`；内容为信封，附 `exportedAt`、`appVersion`。
- 导入流程：读取文件 → 限制大小（≤ 5MB）→ `JSON.parse` → `validate` → `integrity` → 预览（集合条数、`schemaVersion`、`exportedAt`、警告）→ 用户确认 → 备份 → `replaceAll`。
- 验证失败时返回至多 5 条带路径的问题（例如 `tasks[12].dueDate：日期格式应为 YYYY-MM-DD`）；现有数据不变。
- 导出→导入往返必须逐字段一致（测试 AT-DATA-01/02）。

### 7.5 未来接入 FastAPI + SQLite

| 现在 | 未来 |
|---|---|
| `PersistenceAdapter` 本地实现 | 新增 `HttpAdapter`：第一步仅 `GET/PUT /api/v1/snapshot` 同步整份文档（带版本号做乐观并发）；第二步按集合提供 REST 端点，commands 层不变 |
| 集合 | SQLite 一表一集合；`stack`、`skillClaims`、`nextPriorities`、`snapshot` 用 JSON 列；`roles.requirements` 拆为 `role_requirements` 表 |
| 客户端生成 id | 保持不变，后端不重写主键，便于离线创建 |
| `updatedAt` | 后端按它做最后写入胜出；可增加 `deletedAt` 做软删除 |
| zod schema | 对应 Pydantic 模型；字段名保持一致 |

## 8. 错误处理

| 场景 | 处理 | 用户看到 |
|---|---|---|
| localStorage 不可用（隐私模式等） | 以内存模式运行；顶部持续横幅 | "本地存储不可用，改动不会保存。请先导出备份" |
| 容量已满 | `save` 返回 `quota`；保留内存数据；持续横幅 + 导出按钮 | UX §7"存储失败" |
| 启动时 JSON/结构损坏 | 进入 `/recover`；保留 `corrupt` 原文 | UX §7"存储损坏"，三个选项 |
| 导入文件非法 | 拒绝，列出至多 5 条路径问题 | UX §7"导入失败" |
| 悬空引用 | 导入/启动时置空并统计；预览中显示警告条数 | 警告而非阻断 |
| 渲染异常 | 每个路由包 `ErrorBoundary`：显示错误摘要 + "导出数据" + "返回 Overview" | 页面级错误，不白屏 |
| 非法日期/数值 | 表单层校验 + schema 兜底 | 行内错误 |
| 未知路由 | 404 页 | "页面不存在" |

所有错误路径必须有对应测试；`console.error` 仅用于未预期异常，正常流程不得产生控制台错误（AT-QG-01）。

## 9. 安全与隐私

- 不使用 `dangerouslySetInnerHTML`；所有用户文本按文本渲染。
- 链接字段只接受 `http:`/`https:`，渲染时加 `rel="noopener noreferrer"` 与 `target="_blank"`。
- 运行时无外部请求（AT-QG-04 以 Playwright 拦截验证）；生产构建建议在 `index.html` 加 CSP：`default-src 'self'; img-src 'self' data:; style-src 'self'`（开发模式因 HMR 需放宽，仅限 dev）。
- 导入的 JSON 只被当作数据，不执行。

## 10. 测试策略

| 层 | 工具 | 范围 | 目标 |
|---|---|---|---|
| 单元 | Vitest | `domain/*`（日期、全部 selectors、schema）、`data/*`（信封、迁移、导入导出、完整性、种子合法性） | 行覆盖 ≥ 90%；§6.1 样例全部通过 |
| 命令/存储 | Vitest + 内存适配器 | CRUD、引用完整性、撤销、重置、导入替换、防抖与刷写、失败路径 | 每个命令至少 1 个成功 + 1 个失败/边界用例 |
| 组件 | RTL + user-event | primitives、表单校验、台账、对话框焦点管理、空状态 | 每个 primitive 与每个表单均有用例 |
| 功能集成 | RTL（使用 `fixtures.ts` 的固定时钟与种子） | 每个模块的核心流程（对应 F1–F8） | 每个 FR 至少被一个测试覆盖 |
| 端到端 | Playwright（Chromium + 1 个移动视口 + WebKit 冒烟） | 冒烟、持久化、导入导出往返、响应式溢出、键盘流程、无功能按钮检查、零外部请求、axe 无障碍 | 见 `docs/ACCEPTANCE_TESTS.md` |

约定：测试统一使用固定时钟 `2026-12-02` 与确定性 id 生成器；不使用大 DOM 快照；E2E 在每个用例前清空存储并选择数据集。

## 11. 工程约定

- TypeScript `strict`、`noUncheckedIndexedAccess`；路径别名 `@/` 指向 `src`。
- ESLint：禁用 `any`；`react-hooks/exhaustive-deps` 为错误；`jsx-a11y` 推荐规则；`no-restricted-globals`（见 §2）；`no-restricted-imports`（features 互相引用）。
- npm scripts：`dev`、`build`、`preview`、`typecheck`、`lint`、`test`、`test:run`、`e2e`、`check`（= typecheck + lint + test:run + build）。
- Vite 配置 `base: './'`，使产物可部署到任意子路径或直接静态托管。
- 提交约定：每个阶段结束一次 `check` 全绿后提交，提交信息包含阶段编号（见 IMPLEMENTATION_PLAN）。
- 初始 JS（gzip）目标 ≤ 250KB（NFR-08）；路由级懒加载 `features/*` 页面以控制体积。
