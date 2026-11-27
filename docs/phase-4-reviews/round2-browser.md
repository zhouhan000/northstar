# 阶段 4 第二轮独立真实浏览器评审

日期：2026-11-27。评审者：独立浏览器代理。候选提交：**5c845824b1bff1d25bff03eb39cd096e25227bbf**。分支：`codex/phase-4-academic-projects`。

**本轮已执行浏览器范围 PASS：8套独立新context脚本、384项实际断言全部通过。第一轮浏览器P2和指定三项设计修复均已独立实际复验通过；未发现新的P0/P1或尚未确认的浏览器缺陷。** 本报告是浏览器代理独立结果，不代替工程/设计代理结论；主代理另告知工程仍拟修复三处编辑成功Toast“已保存”措辞，本轮候选冻结期间未修改，须新提交后补验。

## 基准、隔离与环境

- 实测 Git HEAD 与分支匹配；开始与结束均只有原 `?? .impeccable/config.json`，`git diff --exit-code`=0。
- `.impeccable/config.json` SHA-256 始终 `96e7f74185615a3a1b471733a2a061d99c6606d23ded1d7981e288026919cc75`。
- `.codex/hooks.json` SHA-256 始终 `9d9561651f011530c5614404750fd5c59d752d9b112ad4ad91ab6c0b1ec515c3`。本代理未运行Hook、改变自动检测状态、安装或升级任何工具。
- 服务 `http://127.0.0.1:5173/` 由主代理管理；本代理未启动/停止服务。Chromium **148.0.7778.96** 与既有 Playwright-core **1.60.0**，没有下载或安装。
- 每套脚本新建独立临时 browser context；固定日期、时区、storage故障注入均局限测试context。不连接用户默认Chrome，不读取用户真实数据。
- 全部测试脚本/截图/JSON/导出测试文件只写本证据目录 `round2`。本代理未写项目文件、配置、原始规格或Git。
- 基准和终态证据：`candidate-snapshot.json`、`final-browser-snapshot.json`，终态 `BaselineUnchanged=true`。

## 实际命令与退出码

所有下列路径相对本报告目录；均实际启动本机Chromium，没有用静态配置替代浏览器执行。

| 实际命令 | 最终退出码 | 断言 | 结果 |
|---|---:|---:|---|
| `node scripts/academic.cjs` | 0 | 65 | 全Academic模块重新执行 |
| `node scripts/projects.cjs` | 0 | 102 | 全Projects模块重新执行 |
| `node scripts/projects-extra.cjs` | 0 | 21 | 动态成果表单、证据编辑、保存失败重新执行 |
| `node scripts/projects-removal.cjs` | 0 | 12 | 可选删除、真实8秒撤销到期、仓库触控重新执行 |
| `node scripts/overview.cjs` | 0 | 128 | Overview/北轴/Settings/考试时间矩阵/7视口重新执行 |
| `node scripts/safety.cjs` | 0 | 28 | 双引用删除撤销、备份失败、完整数据往返重新执行 |
| `node scripts/keyboard-and-fixes.cjs` | 0 | 22 | 完整纯键盘链与第一轮修复专项 |
| `node scripts/touch-labels.cjs` | 0 | 6 | 独立核实5个checkbox实际label触控区 |
| **合计** | **均0** | **384** | **全部PASS** |

主要脚本生成后实际执行 `node --check` 均0。它们的JSON与截图全部另存 `round2/browser/`，没有覆盖第一轮。

测试脚本自身的纠正也保留记录，未隐藏为“业务全部首跑通过”：复制Projects脚本时单组PowerShell数组展开导致`require('aath')`，首次退出1、未启动测试；按原脚本正确替换输出路径后成功。键盘脚本最初未处理完成任务后的真实“记录用时”对话框，需键盘跳过；中文错误节点包含可见`!`标记，首次精确纯文字定位未命中；受控radio连续方向键需等待前一步UI选中状态。对应 `keyboard/initial-time-form-navigation.*`、`initial-url-error-text-locator.*`、`initial-radio-timing.*` 保留，修正测试驱动后整条真实键盘链22断言通过。没有为通过测试改实现或规格。

## 重新执行的整版功能与安全

| 范围 | 结果与实际行为 |
|---|---|
| Academic课程CRUD | 必填名称、非法负学分拒绝；课程名称/学分/日期/时间/地点/备注；编辑、刷新持久化；详情正常。 |
| 复习任务 | 5行含空行只建4项、关联courseId与kind=review；单条默认academic/review/当前课；刷新保持。 |
| 知识点与掌握度 | null与0不同；分布计数正确；原生方向键修改掌握度；五种状态在考试期按未评估→不会→模糊→基本掌握→熟练排序；没有虚构综合学习百分比。 |
| 错题 | 本人答案/正确答案/原因/关联知识点；复习次数0→1与复习日期正确；已掌握状态；删除撤销及刷新保留完整关联。 |
| 三个Starter与项目CRUD | 三个预置逐一编辑/删除/撤销；名称、简介、类型、状态、技术栈去重、开始日和下一动作；状态筛选及刷新；初始配置真实UI重置恢复三个预置。 |
| 外链安全 | 非法和javascript仓库链接拒绝；合法GitHub链接target=_blank、rel=noopener noreferrer；没有发出外部运行时请求。 |
| 里程碑 | 新增/编辑/完成/回退、doneAt正确；真实进度1/2；默认删除确认影响、取消不变、保留任务解除milestoneId、撤销完整恢复；可选同时删除任务路径通过。 |
| 项目任务 | 默认关联项目，可选里程碑；正确分组；实际来源跳Tasks；完成/状态回归正常。 |
| 成果与证据 | 动态多声明、重复技能拒绝、增删行保留草稿；仅加一行也需Esc放弃确认；真实最高证据计算，较低声明不虚报提升；新增提升Toast、编辑升降Toast、删除/去除声明回落到其他成果，selfLevel仍null；刷新保持。 |
| 破坏性删除 | 影响确认、合理默认保留任务、可选删任务、成果始终保留证据；课程级联知识点/错题、项目级联里程碑；真实工时/成果的双关联仅解除删除对象，另一对象关联保留；八秒内撤销data深比较完全一致。 |
| 撤销过期 | 真实等待8308ms后撤销不再提供，删除状态及刷新持久化；没有用手动hook或改Engine测试。 |
| 保存失败 | 单独让主数据键setItem失败，课程/成果编辑与项目删除均持续显示保存失败，内存新值保留、旧磁盘原文逐字不变；删除仍可撤销。 |
| 备份失败 | 单独让备份键写入失败后，RESET替换被阻断，确认框留存，主键原文和内存完整不变。 |
| 数据往返 | 实际下载导出JSON含课程/知识点/成果；取消重置不变；确认清空前备份完整；导入预览/取消；确认导入后data逐字段等于导出data，刷新保持。 |
| 原阶段1–3回归 | 原始3项目种子恢复、课程/订单空、自评未评估；任务Q快捷键、完成/用时跳过、来源跳转、Settings导出/重置/导入/备份、旧主存储保护均实际通过。 |

## Overview、考试期与北轴

- **AT-OV-04/05/06 PASS**：下一考试10天、课程复习1/2与真实错题数；本周60+90=150分钟即2.5小时，排除上周400分钟；近30天包含起始边界11月3日和今天12月2日成果，排除窗口外及未来；真实技术目标1/2任务来源；仅active项目及下一真实里程碑/最近活动，paused/shipped不混入。点击所有上述来源实际到任务/课程/项目或可读来源框。
- **AT-OV-02/10、BR-01/02 PASS**：手算146（70+30+46）、105、102、15与Tasks真实得分及逐项理由吻合；逾期非学业紧急豁免未被错误惩罚；关时学业加分消失、技术105超过学业100；实际Settings自动/开/关保存，阈值9外不激活、10边界激活，0被拒且旧值保留；手动无考试注明手动开启。
- **日期矩阵 PASS**：考试前一天/当天/后一天显示1天/今天/已结束；上海/UTC/洛杉矶按Settings日历日计算；实际改Settings时区立即更新且刷新保持；页面上海23:59:59跨午夜无刷新日期及下一考试自动变为今天；多门考试取最近，同日稳定顺序，考试视图退出恢复全部课程。
- **AT-OV-09 PASS**：实测SVG考试方块、里程碑圆形；今天原点宽度12%；考试来源到课程，里程碑到项目tab/id，旧任务到Tasks；30/90/目标范围、等价列表；聚合focus展开→Tab到首来源→Esc收起还焦、实际来源跳转通过。手机真实竖轴，桌面真实横轴。
- 投递/面试、Career矩阵及收入摘要按阶段5明确延期，没有将它们记作阶段4失败。

## 第一轮问题与指定修复的独立实测

| 项目 | 本轮实际值 | 结论/证据 |
|---|---|---|
| 第一轮短课程名“数分”触控宽度 | x303,y451.94，**44×44px** | PASS，`keyboard/375-short-course.png`、JSON shortCourseBox。 |
| Projects早期仓库链接宽不足 | **44×44px** | PASS，projects/removal-extra JSON及手机图。 |
| 手机考试期下一考试过高、焦点下沉 | 考试区高**195.19px**；焦点标题bottom**662.94px**，dock top**695px** | PASS，首屏能看到真实焦点标题，未被dock遮挡；`keyboard/375-exam-first-screen.png`。 |
| 考试语义色与警报角色 | border `rgb(156,53,36)` 对应brick `#9c3524`；内部role=alert数量0 | PASS，考试提醒采用砖红语义而非存储失败警报角色，JSON bannerStyles。 |
| 手机中文URL错误可见 | 实际输入javascript并提交；聚焦repoUrl，中文“请输入完整的 http 或 https 链接。”；错误y504.95–526.95在body y153.52–750内 | PASS，错误关联aria-describedby正确，`keyboard/375-url-chinese-error.png`。 |
| Academic旧扫描记录22px checkbox | 可见方框22×22，但实际label为4个**110×44**、1个**126×44** | 不是未修P2；独立新context实测完整可点击区域符合44，`academic/touch-labels.json`及图。保留旧扫描发现，不删除原始信息。 |

## 完整纯键盘核心链

本轮从页面载入后，整条核心链**只发送真实键盘事件**；读取DOM仅用于确认当前焦点，没有用DOM focus、click或locator.fill冒充键盘操作：

1. `Q`打开任务→键盘输入标题→Ctrl+Enter保存。
2. Tab到全部任务→Enter→Tab到新任务复选框→Space完成→Tab到“跳过”→Enter关闭工时框。
3. Tab到Academic→Enter→Tab到添加课程→Enter→键盘输入→Ctrl+Enter保存。
4. Tab到Projects和项目→里程碑radio方向键切到成果→Tab到添加成果→Enter→键盘输入→Ctrl+Enter保存。
5. Tab到Settings→Tab到导出→Enter触发真实download；导出JSON确实包含新课程与新成果。

**PASS**。实际Tab次数、每步数据断言、download文件与截图保存在 `keyboard/keyboard-and-fixes.json`、`keyboard-export.json`、`keyboard-export-complete.png`。Dialog焦点进入/圈定、Esc草稿确认与还焦、掌握度方向键和北轴聚合键盘还由完整模块脚本重新覆盖。

## 七视口、错误与证据范围

重新执行375×812、390×844、768×1024、1024×768、1280×800、1440×900、720×900；Academic28、Projects28、整版Overview等路由49处布局检查合计105处均无横向溢出，另有7组表单对话框检查。手机输入字体≥16px，关键操作区域实测≥44。720是1440宽200%布局等效验证，未冒称原生浏览器缩放。

主要脚本均记录 `pageerror=0`、`console.error=0`、外部运行时请求=0；Overview额外记录requestFailures=[]。测试中真实注入存储失败不被隐瞒为成功。当前证据目录含104张截图（包括保留的测试驱动纠正截图），实际查看375首屏、375中文错误、桌面/手机整页内容。视觉专业评分由UI/UX代理独立给出，本代理不代写评分。

## PASS / PARTIAL / DEFERRED / FAIL及下一步

- **PASS**：本候选上述所有实际执行阶段4及原阶段关键回归、完整键盘链、第一轮浏览器发现复验。
- **PARTIAL**：浏览器报告只证明执行范围；工程代理另提出的三处成功Toast措辞调整须在新提交单独复验。最终发布材料和总体验收由主代理汇总，本代理未替其他代理结论。
- **DEFERRED**：阶段5Career矩阵/投递面试/收入；阶段7跨引擎、完整axe/读屏、全部逐按钮及大型数据性能。没有运行axe，也没有宣称无障碍全项通过；现有键盘/可见焦点/错误关联有真实证据。
- **FAIL**：本轮最终无未解决的实际浏览器失败；测试驱动的首次错误及原始截图保留且已解释，不混作产品缺陷。

本轮已冻结并通知主代理可以结束候选源码冻结。后续若仅作三条成功Toast文案修复，要求新HEAD与差异确认，并在模拟保存失败时真实打开相应三个编辑器提交，独立检查反馈不宣称已写入磁盘；无需重跑无关布局或改动Hooks。

## 第二轮后的最小文案差异复核（2026-11-27）

追加候选：**25ff83b1564646c7b229d1b07006ec59b26d5c2a**。此为独立追加证据，**上文384项完整轮仍对应原5c845824提交，未覆盖、改写或冒称另跑一轮完整测试**。

独立实际读取 `git diff 5c845824b1bff1d25bff03eb39cd096e25227bbf 25ff83b1564646c7b229d1b07006ec59b26d5c2a`，退出0：只有两个forms文件三条字符串改变，无逻辑、样式或其他源文件差异：知识点“已保存知识点修改。”→“已更新知识点。”；错题“已保存错题修改。”→“已更新错题。”；里程碑“已保存里程碑修改。”→“已更新里程碑。”。原始完整diff存 `browser/toast-delta/wording-only.diff`。

实际执行：

- `node --check scripts/toast-delta.cjs`：退出0。
- `node scripts/toast-delta.cjs`：退出0，**24项断言PASS**。
- 实际 Chromium148；三个独立新context各自加载已有知识点/错题/里程碑，只有主数据键setItem精确抛QuotaExceededError；分别真实打开已有记录编辑器、更改标题/题目、点击提交。每项确实观察到失败写入次数≥1，不是仅预置错误横幅。
- 三个实际Toast分别为“已更新知识点。”“已更新错题。”“已更新里程碑。”，均没有原“已保存…”措辞；持久保存失败role=alert横幅出现且继续保留，页面仍显示内存更新的新内容；每次磁盘主键原文逐字等于修改前，没有伪报已持久化。
- pageerror=0、console.error=0、外部运行时请求=0；关闭全部测试context和本代理浏览器，未改变服务。

新增证据 `browser/toast-delta/toast-delta.json`、`knowledge-failed-save.png`、`mistake-failed-save.png`、`milestone-failed-save.png`。实际查看里程碑失败截图，可同时看到持续“保存失败”横幅、内存新标题和“已更新里程碑。”Toast。

追加复核结束HEAD仍25ff83b，分支正确，config与hooks哈希和完整轮相同。本代理没有写项目文件。期间主代理已经开始文档收尾，实测Git状态为 ` M docs/PROGRESS.md` 加原 `?? .impeccable/config.json`，所以当时 `git diff --exit-code`=1；这一状态如实保存在 `browser/toast-delta/final-git-snapshot.json`，不伪称工作区干净，也不将主代理获授权的进度文档更新误判成本代理写入或业务回归。

**追加结论：PASS。三处工程P2文案风险已独立验证关闭；本轮未发现未解决P0/P1。** 最终交付提交和完整工作区状态由主代理收尾后重新确认。
