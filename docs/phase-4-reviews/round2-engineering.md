# 阶段 4 第二轮独立工程评审

日期：2026-11-27。审查者：phase4_engineering。项目只读。固定候选 **5c845824b1bff1d25bff03eb39cd096e25227bbf**，阶段3原基准 d86a883e0a125ff53d64e210527743f16194cce1，模块基础 d2b1e8a558417c1dfed1f053cade590d47c7102d。

**固定候选工程结论：PARTIAL，有1项 P2 提示文案缺陷，覆盖3处；无 P0/P1。领域、数据安全、公式与来源逻辑 PASS。** 完整第一轮发现与历史独立结果保留，不以本轮报告回写历史。源码冻结，本代理没有修改任何项目文件。

## 未关闭发现

### ENG-R2-01 / P2：三个编辑器在持久化完成前提示“已保存”

位置：

- src/features/academic/forms/AcademicEditors.tsx:93：KnowledgeEditor，message="已保存知识点修改。"
- 同文件:219：MistakeEditor，message="已保存错题修改。"
- src/features/projects/forms/ProjectEditors.tsx:129：MilestoneEditor，message="已保存里程碑修改。"

实际路径：RecordEditor 提交后 store.dispatch 返回内存修改成功，即立即 notify 并关闭；真正保存由原 Store 防抖/刷写执行。此时还不能保证主键写成功。若后续发生 quota，顶部持续错误横幅正确出现且旧主键/内存受保护，但先前“已保存”仍会与真实状态矛盾。数据未丢失，故不是 P0/P1；这是应在交付前关闭的成功语义问题。

建议最小改为“已更新知识点。”“已更新错题。”“已更新里程碑。”，继续让顶部状态负责是否已保存。不要为这个问题改写 Store、增加等待或重写原始规格。全模块 rg 只有上述3处同类“已保存/保存成功”文案；其余新增模块采用已添加/已更新/已删除。

状态：**OPEN，候选冻结等待主代理统一修订**。修订后应保留本发现，只追加新检查点的独立复核，不把固定5c84582伪报无缺陷。

## 其他严重程度

- P0：无。
- P1：无。
- P2：仅 ENG-R2-01；本轮未发现其他数据或功能 P2。
- P3：建议把独立测试中的同日两考试、阈值1、跨时区午夜、在途保存等边界固化为常规回归。原 Store 与日期已有测试，本轮又独立执行；当前没有因此认定功能错误。

## 第一轮修订重新核对

| 修订 | 第二轮工程结果 |
| --- | --- |
| 考试 Banner 独立 tone=exam、砖红状态 | PASS。Banner 只有 tone=error 才 role=alert；考试不伪装系统保存错误。Academic 与 Overview 均使用新 tone，原错误横幅角色未移除 |
| 手机 NextExam 紧凑排版 | PASS（代码）。仍保留真实课程/日期/时间地点/复习分子分母及来源链接；新增布局没有改模型和优先级。像素与视觉分数由独立视觉/浏览器评审负责 |
| URL 中文校验 | PASS。非空 URL 先 URL.canParse 与 http(s) 前缀检查，错误为中文；之后整体 schema 仍兜底，不允许 javascript 或相对路径绕过。空值仍是可选，trim不破坏有效链接 |
| 首错误焦点与可视位置 | PASS（代码）。先聚焦控制项，再在下一动画帧滚动到字段；若无字段映射则聚焦 tabIndex=-1 的警报摘要。表单已关闭时跳过，不访问卸载form |
| 短链接手机触控 | PASS（CSS）。移动台账最后子项的归零规则明确排除 a，不再覆盖链接44px最小宽。全局来源/台账链接触控规则仍存在；实际几何交由浏览器独立复验 |
| extra DOM、结构dirty、编辑证据、章节分组、里程碑删除 | PASS。已重新读取共享编辑器/动作与领域实现，前述修复未回退 |
| 北轴考试/里程碑图例 | PASS。新增两种文字/形状，任务和目标原图例保留；列表标签与 sourceId 路由不变 |

## 全阶段业务与安全复审

### Academic 与考试模式

重新核对课程CRUD字段、考试日时间地点学分备注、知识点章节与null/0/1/2/3五档、上次复习日、错题答案/原因/引用/次数/状态、课程真实进度、批量复习任务，以及复用TaskForm的课程预填。领域统计集中在selectors，视图不访问localStorage，不合成学习百分比。

课程编辑与关联记录创建仍经过完整 schema/integrity；缺课程、跨课程知识点、无效日期/数值、重复ID不会部分保存。wrong-answer复习只递增次数与日期，不隐式变掌握。已读课程详情失效空态，删除确认取消、默认保留任务与级联知识点错题、可选删除关联任务，八秒撤销仍经原Store。

考试模式复用getNextExam/examModeState与优先级。自动、手动开/关、阈值及设置时区仍同原语义。同日按ID稳定取一门，归档课程的默认处理与OPEN_QUESTIONS一致；无未来考试保留全部课程并说明。useToday按时区午夜及visibility变化刷新，源文件未改。原FX-A得分160/101/100/70/0独立复算通过。

### Projects、里程碑、成果与BR-04

重新核对项目类型/状态/技术栈/仓库/开始日/下一步动作、三Starter项目、里程碑CRUD与首次完成时间/保留/回退、项目任务与milestone-only引用闭包、真实任务/里程碑分子分母、最近活动来源。状态过滤active，普通编辑不能制造recentActivity。

addOutcome与saveOutcome仍先全量校验再计算前后证据变化，新增/编辑/降级/移除声明均比较真实全部outcomes；自评不参与。重复/缺失技能、危险链接和缺失成果拒绝；项目删除仍保留成果与skillClaims，解除projectId而不毁证据。成果动态字段单次合法渲染、已有字段按稳定key保留，结构变化参与dirty；错误焦点修改不绕过draft保护。

### BR-08、R-02、撤销及并发

RemovalDialog覆盖courses/projects/milestones，实时显示级联删除和解除引用数量，默认不勾删除任务；取消不派发命令。有里程碑的项目任务闭包正确，保留工时和成果；八秒撤销使用真实Store entry，冲突拒绝整体恢复，不误撤销另一条删除。

原data/storage、Store、undo、useToday实现与阶段3基准无差异；唯一共享commands增量是返回evidenceChanges类型，新命令复用原validateChange。主键失败保留旧主键与当前内存、备份失败禁止替换、在途异步保存等待/锁定及备份最新dirty数据本轮重新独立实际测试。没有靠静态“不变”推断全部安全通过。

### Overview与北轴

重新核对下一考试与真实复习任务、周技术工时及来源、近30天成果闭区间和未来排除、活跃技术目标关联事项、进行中项目下一里程碑及最近活动。新增技术目标正式测试排除dropped和非活跃目标。来源弹窗保持实际记录，孤立成果保留证据事实。

考试节点id为课程、里程碑sourceId为父项目，图形/等价列表/聚合详情共用来源链接；原任务与目标、12%今天原点、30/90天聚合、键盘与手机列表逻辑保留。附带milestone参数尚未做逐项精准聚焦，实际能力是打开所属项目里程碑列表，不应扩大宣传。投递/面试未提前实现。

## 本代理独立运行及保护检查

1. `node --experimental-strip-types --experimental-test-isolation=none --test tests/data-layer/*.test.ts`：**退出0，41/41通过**，含全部原27项领域/数据测试与本阶段新增。最终候选HEAD核对完全匹配。
2. `node --experimental-strip-types <本目录>/engineering-safety.mjs`：**退出0，6组安全/边界通过**。脚本是本代理写在项目外的独立测试，模块均从项目固定路径导入：
   - 项目删除主键写失败：旧主键逐字保留、内存删除可见、错误状态与撤销仍正常。
   - 课程dirty后备份失败：RESET拒绝，旧主键与内存修改保留。
   - 7999ms撤销成功、8000ms拒绝。
   - 在途异步保存时更新课程、再RESET：进入replacing锁；并发修改/重复RESET返回busy；放行旧写入后串行完成，备份中包含最新课程编辑。
   - 阈值1两侧、同日多考稳定ID、考试后下一场、上海午夜与洛杉矶同瞬间、原优先级固定得分。
   - 成果移除最后claim证据3→0，自评及原输入不变。
   所有模拟存储都是临时Map，所有Store dispose，不访问用户实际数据。
3. 原始baseline的**12个保护文件SHA全部一致**，记录在 `engineering-protected-hashes.json`。原规格、DESIGN指针、hooks/config未被覆盖。
4. `.impeccable/config.json`仍唯一原有未跟踪配置。原受保护SHA **96e7f74185615a3a1b471733a2a061d99c6606d23ded1d7981e288026919cc75**一致。Hooks关闭，不执行hook。
5. Engine文件存在，SHA匹配 **8d24aca8fafda621dae8c717c427552d8007b2eaeb40309e80298b41caa54361**，VERSION=0.1.30。没有运行/升级Engine或修改Skill。
6. git diff基准确认package-lock、原data层、priority/exams、Store/undo/hooks不变；package只改测试脚本枚举，没有新依赖。新增UI无fetch/XMLHttpRequest/直接localStorage，没有额外API请求代码。

## 引用主代理日志，非本人重跑

- round2-candidate-check.log：完整check退出0的候选日志，10个Vitest文件85测试、41项Node、类型/lint/构建通过。这里的整体check为主代理执行；本代理自己只重跑上述Node与独立安全脚本。
- coverage-final.log：domain行 **99.36%**、data行 **97.17%**，符合按层90%门槛。不是每个文件各90%，也不是本代理重新执行覆盖率。
- 本代理没有替代设计或浏览器代理操作页面、计算视觉分数；像素触控、实际错误显现和新布局由其各自第二轮报告给出。

## PASS / PARTIAL / DEFERRED / FAIL

| 范围 | 结论 |
| --- | --- |
| Academic/Projects完整领域、BR04成果证据、BR08数据/撤销、R02并发备份及保存失败 | PASS |
| 原阶段0–3数据/领域回归、优先级原公式、规格与受保护文件 | PASS |
| Overview真实统计/来源、考试/里程碑北轴 | PASS（工程） |
| ENG-R2-01持久化前“已保存”文案 | PARTIAL，3处待最小修订 |
| 最终整体阶段4交付 | PARTIAL，待文案闭环、独立设计/浏览器第二轮和最终归档/提交/打包 |
| AT-PRJ-05 Career矩阵子项、投递/面试、Career/Income/Review | DEFERRED至原阶段5/6，不是本阶段失败 |
| 阶段7完整跨浏览器、axe/读屏、全部按钮枚举、5000任务/20000工时性能门槛 | DEFERRED，不能把本阶段Chromium和部分键盘证据扩称全部完成 |
| 功能或安全FAIL | 无 |

完成后本代理停止项目操作，等待主代理统一最小文案修订的delta复核。不会自行批准Hooks或开始阶段5。

## ENG-R2-01 独立关闭复核（保留以上固定候选 PARTIAL / OPEN 历史）

复核日期：2026-11-27。主代理统一修订后的源码检查点 **25ff83b1564646c7b229d1b07006ec59b26d5c2a**；比较上一完整第二轮候选 5c845824b1bff1d25bff03eb39cd096e25227bbf。

本代理实际只读检查 Git HEAD/分支、完整 commit diff 和文件内容：只改变2个源码文件、3个字符串，恰为“已更新知识点。”“已更新错题。”“已更新里程碑。”，未夹带存储、业务、验证、Hook或公式修改。重新rg确认这两个编辑器文件已无“已保存/保存成功/已成功保存”旧提示。**ENG-R2-01 已关闭，PASS。** “已更新”只表示本次内存记录修改，顶部保存状态继续负责持久化，不再提前保证已写入。

重新核对 baseline 12个保护文件：全部 SHA-256 一致，明细另存 engineering-closure-protected-hashes.json。原config仍为唯一未跟踪文件；受保护原规格、DESIGN指针和Hooks均未变。git diff --exit-code 退出0，未跟踪枚举仅 .impeccable/config.json。分支仍为 codex/phase-4-academic-projects。

读取主代理 final-wording-check-result.json 及原始log：npm run check 退出0，10文件85项Vitest、41项Node、构建通过。此次完整check由主代理执行，本代理只核读；因为delta只有三个字符串且无执行逻辑改变，本代理没有无依据地重复整套测试。之前固定候选的独立41项Node与6组安全边界证据仍适用于相同逻辑。

**工程最终结论：PASS，无未关闭P0/P1/P2。** 有效评审链为“5c84582完整第二轮工程审查＋25ff83b三处文案独立复核”，不把前一候选的P2历史抹去，不将此追加当作另一次全量浏览器/视觉执行。P3回归固化建议和阶段5/6/7 DEFERRED边界继续保留。整体交付需主代理汇总其余两代理第二轮与最终包/提交验证。

后续仅更新PROGRESS、PHASE_4_ACCEPTANCE、design-review-log与归档评审报告是用户授权的交付文档工作，不属于新的业务实现；最终源码应与25ff83b一致，原12个保护文件仍须保留。
