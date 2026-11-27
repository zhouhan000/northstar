⚠️ DEGRADED: single-context (delegated read-only run)

# NORTHSTAR 阶段 4 — 第一轮独立视觉评审

2026-11-27；评审：phase4_design。这里的 degraded 仅声明按 Impeccable 委派只读规则，本子代理先独立人工 Assessment A、再顺序执行 detector Assessment B，没有再嵌套两个设计子代理；阶段总体仍由主代理另外安排独立工程和浏览器代理。未读取它们的本轮发现来生成评分。未修改项目文件、规格、Skill、Engine 或 Hooks。

**结论：PARTIAL，第一轮视觉评分 88/100，Nielsen 33/40。** 完整第一轮已真实执行；当前有三个 P2 待修，无 P0/P1 视觉阻塞，尚不满足目标90。该分数在 detector 前写入 `design/assessment-a-before-detector.md`，后续修复不能回写第一轮分数。

## 范围与方法

按原 PRODUCT、PRD、UX_SPEC、DESIGN_BRIEF 以及 REVIEW_ADDENDUM / CODEX_HANDOFF 优先级评审完整阶段4，包含新 Academic、Projects、Outcome/技能证据、Overview摘要/来源、考试期和北轴来源。没有仅检查模块阶段的已知修复列表。

使用自己的 Chromium 新context，1440×900、768×1024、375×812，实际遍历80个状态并保存80张新截图。涵盖全空、正常有数据、自动考试期、手动开启但无考试、Academic课程/知识点/错题/复习任务、Projects台账/里程碑/任务/成果、动态声明、表单错误、删除确认、Overview三个来源弹窗和90天北轴聚合。演示内容均在隔离context标记[演示]，补充的普通考试期首屏仍在隔离context，无用户数据访问。

`design/inspect.cjs` 与 `design/focused-checks.cjs` 实际退出均0；原始数据在 browser.json/focused-checks.json。80状态均无文档横向溢出，pageerror/console.error为0。实际键盘验证：来源Dialog焦点进入内部；Dialog末按钮Tab回到关闭，森林绿2px焦点可见；90天轴Tab进入聚合来源，Esc回聚合按钮；错误首字段能聚焦且草稿Esc需确认。未把这些局部键盘测试当作完整读屏或axe通过。

## 独立评分

| 维度 | 分数 | 判断依据 |
|---|---:|---|
| 视觉辨识度 | 24/25 | 暖纸森林绿、编辑标题、台账、真实北轴保持NORTHSTAR身份，非通用卡片仪表盘 |
| 信息层级与排版 | 17/20 | 桌面7/5明确；手机考试卡和横幅使可执行焦点退出首屏 |
| 交互与可用性 | 18/20 | 来源可追踪、动态声明/撤销/草稿保护一致；长表单错误不可见影响纠错 |
| 移动端体验 | 12/15 | 手机堆叠和抽屉稳定，无溢出；首屏密度与错误滚动未收好 |
| 设计一致性 | 9/10 | 单一令牌体系与组件语言；考试横幅色彩语义偏离原brief |
| 无障碍 | 8/10 | 清晰标签、状态文字、焦点和局部键盘通过；可见错误与完整辅助技术仍有边界 |
| **合计** | **88/100** | **未达目标90，不以功能通过代替视觉目标** |

| Nielsen 启发式 | /4 | 主要证据或不足 |
|---|---:|---|
| 系统状态可见 | 4 | 保存状态、完成数/总数、Toast、错误聚焦均真实反馈 |
| 符合现实语言 | 4 | 课程、下一步、复习、技能证据和解除关联术语直接 |
| 控制与退出 | 4 | 返回、取消、Esc草稿保护、八秒撤销机制清晰 |
| 一致性与标准 | 3 | 考试横幅色彩与原brief不符 |
| 错误预防 | 4 | 默认保留任务/成果，确认列影响，重复技能声明拒绝 |
| 识别优于记忆 | 3 | 各记录常驻操作和分组明确；长表单仍需跨滚动记忆 |
| 灵活与效率 | 3 | Q、键盘、批量复习入口；手机考试焦点偏后 |
| 简约与美感 | 3 | 台账克制；窄屏考试信息与重复入口占位过多 |
| 错误识别与恢复 | 2 | 链接错误英文且被固定页脚挡住，需滚动找原因 |
| 帮助与说明 | 3 | 自评/证据、来源、删除说明够用；错误文案仍可改善 |
| **总分** | **33/40** | 十项均适用，不隐藏分母 |

## 设计判断

界面属于同一真实产品，台账和记录来源是结构而非装饰。正常Overview桌面主焦点/下一考试实际658px/470px（7/5）；考试期把考试置左7列、焦点在右5列，符合考试优先。平板/手机按结构叠排。正常与考试期整页各仅两个Numeral；今天考试用“今天”而非失真的0天百分比。数据不构成事实时使用空状态。

Academic的知识点五档明确区分null未评估与0不会，章节、掌握分布、错题正确/我的答案、原因和次数均有清楚层级。Projects把真实下一步、分子分母和三组记录组织在同一详情；成果明确写“此成果声明”等级与全部成果证据等级，自评不会伪装成证据。删除保留成果的语义在确认和详情中都有说明。

手机主要问题不是“还不够醒目”，而是可用空间优先级：考试期卡内容本身正确，但把本应立即可行动的主任务推到固定dock之下。无需添加装饰、动画或更大数字。

## 三项优先修复

### P2 D4-01：考试横幅未使用原规定的考试语义色

- 实际：Overview考试Banner `tone="notice"`，边线rgb(122,87,18)即赭色；DESIGN_BRIEF §4明确考试期砖红。
- 影响：原来北轴考试方块和考试压力色的跨页面语义不统一。
- 修复：添加非错误警报的exam语义样式，使用 `--brick`，保持信息型语气与正常可访问性；不要因为红色给正常考试期添加role=alert。
- 证据：`design/focused-checks.json` real-exam-priority-positions；phone-real-exam-viewport.png、desktop-exam-overview.png。
- 建议方向：clarify / polish；不要求运行会改写规格的命令。

### P2 D4-02：手机考试期把今日主任务挤出可视范围

- 非Demo375×812实测：考试panel y383.75、高382.17，今日焦点heading y797.92；固定dock从y695开始。主任务及开始/完成不在初始可行动区域。
- 影响：原产品要求快速回答“现在做什么”，考试期虽然优先显示考试，但主任务需要额外滚动；演示双横幅会更严重。
- 修复：手机紧凑考试panel，课程/复习与倒计时分列或合并元信息，移除重复入口占高，保留真实日期/地点/任务数；桌面7/5保持。需要复测真实非Demo与Demo，不只靠长图。
- 证据：focused-checks.json、phone-real-exam-viewport.png、phone-exam-overview-viewport.png。
- 建议方向：adapt / layout。

### P2 D4-03：链接错误文案与滚动定位未完成

- 输入`not a url`提交项目编辑后，错误是`Invalid URL`；input位于y704.77–749.95，错误文字位于y801.95–823.95，固定footer y750–811，错误在主体外不可见。
- 影响：用户只看到红框，不知道为何错误以及如何修复；这是可恢复错误路径的体验缺口，而非数据已保存成功。
- 修复：中文描述http/https要求；在错误渲染后将整组字段（含hint/error）滚动到Dialog主体可视区，再保留输入焦点。同步检查Academic/Outcome长表单，不能仅改URL特例。
- 证据：focused-checks.json error-visibility、phone-error-visibility-viewport.png、phone-project-url-error.png。
- 建议方向：harden / clarify。

## 认知、情绪与用户视角

认知负荷总体低到中：分段记录、章节分组、来源弹窗使单屏专注；桌面焦点清楚。手机考试层级是主要失败项；原生select选项较多但属于可搜索/原生领域词表，不把原规格六模块导航机械视为超载。动态成果表单逐步追加技能字段，用户不用一次填写不存在的证据。

Jordan首次使用可从空态开始，成果说明把自评/证据界线讲清；Casey手机用户在考试期需要额外找今日动作；Sam键盘用户有明确焦点与Dialog循环、北轴来源路径，但本轮未使用NVDA/VoiceOver。情绪高点是真实成果登记可追踪，低点是无效URL后只看到红框。破坏性确认展示条数、默认保留及撤销期限有效降低焦虑。

## Assessment B：真实 Impeccable

固定项目Engine 0.1.30，Skill4.11.0。源码detect扫描Academic、Projects、Overview、RecordEditor和recordActions：退出0，返回[]。该结果不判断布局，不是满分。三页面各用1440×900、768×1024、375×812执行shot，三个命令退出0、共9张CLI Starter截图；另对同样9个URL/视口执行detect，全部退出2，每次只有一项`cream-palette`，body rgb(241,237,227)。这是原DESIGN_BRIEF明定纸色，按原规格保留，未加ignore。

原始命令与退出码：`design/impeccable-commands.json`；全部stdout：detect-*.json、shot-*.txt；CLI图：impeccable-shot-*。CLI干净Starter图不冒充本轮有数据/交互截图。

## DESIGN_BRIEF §9 状态

| 项 | 本轮 |
|---|---|
| 一主动作/一视觉重心 | PARTIAL，D4-02手机行动重心需收紧 |
| 色彩令牌与对比 | PARTIAL，考试语义D4-01；未重写原令牌 |
| 至多两个Numeral | PASS，正常/考试布局实际均2 |
| 台账非卡片网格 | PASS |
| 真实数据与空态 | PASS |
| 三字体/非斜体/表格数字 | PASS，可见样本 |
| 状态不只靠颜色 | PASS，状态词/形状/分子分母均在 |
| 焦点可见 | PASS，本轮实际键盘范围；完整读屏DEFERRED |
| 手机无溢出/触达 | PARTIAL，无溢出但D4-02/03影响可用性 |
| 无装饰/渐变/阴影 | PASS，可见实现与源码样本 |

## Run Notes

- Target：src/features/overview、academic、projects。委派只读未调用critique-storage写入或持久化快照，没有项目内slug或趋势存储。
- Ignore list：未使用或新增；指定暖纸底按原brief解释，保留原输出。
- Independence：Assessment A在detector前冻结；未用工程/浏览器本轮结论代写本报告；B是本代理按委派规则顺序执行，明确single-context。
- Browser：使用已有Chromium/Playwright独立context，截图实际查看；没有原生浏览器工具可用，因此本地脚本捕获。未注入overlay或启动live-server，委派只读按官方fallback用URL detector。
- Cleanup：自己创建的browser/context全部关闭；主开发服务未关闭。证据/脚本留在项目外供复核；没有临时UI源码文件。
- Phase boundary：阶段5投递/面试、阶段7完整跨浏览器/物理读屏不作本阶段失败；功能与数据硬门槛由工程和浏览器独立报告负责，不能被视觉分数覆盖。

Questions skipped: delegated run
