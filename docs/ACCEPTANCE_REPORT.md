# NORTHSTAR 阶段 7 验收记录

2026-12-13，分支 codex/phase-7-acceptance。以 docs/ACCEPTANCE_TESTS.md 和 CODEX_HANDOFF §7 为准。本地验收覆盖 112 条，111 条 PASS，1 条 P1 延期。独立交付验收由接收方进行。

## 证据与边界

本机证据根目录为 D:/Projects/NORTHSTAR-backup/phase7-1797149467479。保留探索时的失败记录。下表使用修正后的结果，不把重跑累计为新增测试。

- verified/build-check.log 记录 86 项 Vitest、47 项 Node 测试及生产构建。postcoverage.log 在同一批 Node 测试上分别计量 domain 99.42% 和 data 98.59% 行覆盖率。入口和三个 modulepreload 按 dist/index.html 引用逐个 gzip 后相加。
- 浏览器套件见 tests/e2e/acceptance.mjs 和 README。verified 下各套件 results.json 保存断言与异常。Chromium 148.0.7778.96 执行主流程，WebKit 26.4 仅冒烟。固定日期的业务样例使用 2026-12-02，按场景补充数据。性能样例见 perf-1797149838817，计时为本机已打开总览后切入任务页和筛选，未测冷启动。
- verified/layout-1797149865969 包含 375、390、720、768、1024、1280、1440 宽度共 112 次布局检查及 32 次 axe。verified/zoom-1797150314014 另用独立临时配置设置原生 200% 缩放，1440 宽视口实测 innerWidth 720、devicePixelRatio 2，14 页无横向溢出，截图抽查。drawer.json 为手机快捷表单实测。
- verified/actions-1797150020102/actions.json 的 354 个入口中 339 个通过变化或禁用说明检查，15 个是当前页或已选条件。恢复页文件选择事件随新页面重新绑定。枚举覆盖各路由默认可见入口，深层表单按业务场景另测。
- regression2 使用旧浏览器脚本的独立副本跑当前生产构建，调整了本机路径、预览地址和无障碍名称定位。academic、projects、overview、exact-fxa 等共 11 组。首次 projects-extra 暴露继续编辑后抢焦点，修复后 21 项通过。旧键盘异常缺少调用栈，无法唯一归因，已补北轴聚合 Tab 回归。
- app-flows 指 src/ui/layout/app-flows.test.tsx，primitives 指 src/ui/primitives/primitives.test.tsx，页面名对应 src/features 各模块组件测试。phase3、domain、career-income 及导入数据用例见 tests/data-layer。保存失败和页面关闭使用受控注入或模拟生命周期，不涉及用户数据。独立浏览器审查抽查了 375、800、1280 的导航和聚合键盘路径。
- PASS 综合组件、领域、浏览器与人工复核。不会把所有条件都归为端到端实测。配色告警处理与截图见 design-review-log.md。

## 逐项结论

| 用例 | 结果 | 证据 |
| --- | --- | --- |
| AT-BOOT-01 | PASS | data 首次载入与预置数量 |
| AT-BOOT-02 | PASS | data 刷新深比较 |
| AT-BOOT-03 | PASS | app-flows 与 layout/nope |
| AT-NAV-01 | PASS | app-flows 当前页、actions 导航 |
| AT-NAV-02 | PASS | 独立 Chromium 375 宽更多菜单四项 |
| AT-NAV-03 | PASS | 独立 Chromium 800 宽顶栏六路由 |
| AT-SET-01 | PASS | edge 阈值 5 天、T3 得分 25 |
| AT-SET-02 | PASS | links 500–2000 区间 |
| AT-DATA-01 | PASS | data 下载与 app-flows |
| AT-DATA-02 | PASS | data 导出清空导入深比较 |
| AT-DATA-03 | PASS | data 非法文件与 app-flows |
| AT-DATA-04 | PASS | app-flows 三种重置与取消 |
| AT-DATA-05 | PASS | app-flows 容量确认 |
| AT-DATA-06 | PASS | data 新版本拒绝 |
| AT-ERR-01 | PASS | app-flows 保存失败 |
| AT-ERR-02 | PASS | data 损坏原文与备份恢复 |
| AT-ERR-03 | PASS | app-flows 路由错误边界 |
| AT-ERR-04 | DEFERRED | P1 跨标签主动载入，交接 §7 豁免 |
| AT-ERR-05 | PASS | app-flows 内存模式 |
| AT-TASK-01 | PASS | data 与 TasksPage 快捷键 |
| AT-TASK-02 | PASS | TasksPage 技能、编辑与刷新 |
| AT-TASK-03 | PASS | TasksPage 标题验证 |
| AT-TASK-04 | PASS | TasksPage 完成、重开 |
| AT-TASK-05 | PASS | TasksPage 筛选与 phase3 夹具 |
| AT-TASK-06 | PASS | links 两种删除策略 |
| AT-TASK-07 | PASS | TasksPage 撤销与 store 8000 ms |
| AT-TIME-01 | PASS | links 任务默认类别与 360 分钟 |
| AT-OV-01 | PASS | OverviewPage 空状态 |
| AT-OV-02 | PASS | phase3 固定分值与理由 |
| AT-OV-03 | PASS | phase3 周边界与 OverviewPage |
| AT-OV-04 | PASS | overview 与 exact-fxa 考试 |
| AT-OV-05 | PASS | overview 工时与来源 |
| AT-OV-06 | PASS | exact-fxa 与 starter-empties |
| AT-OV-07 | PASS | career 匹配与回落 |
| AT-OV-08 | PASS | career 收入与周工时 |
| AT-OV-09 | PASS | phase3 聚合、OverviewPage Tab、独立浏览器来源跳转 |
| AT-OV-10 | PASS | overview 与 AcademicPage 考试模式 |
| AT-ACA-01 | PASS | academic、exact-fxa、AcademicPage 与领域测试 |
| AT-ACA-02 | PASS | academic、exact-fxa、AcademicPage 与领域测试 |
| AT-ACA-03 | PASS | academic、exact-fxa、AcademicPage 与领域测试 |
| AT-ACA-04 | PASS | academic、exact-fxa、AcademicPage 与领域测试 |
| AT-ACA-05 | PASS | academic、exact-fxa、AcademicPage 与领域测试 |
| AT-ACA-06 | PASS | academic、exact-fxa、AcademicPage 与领域测试 |
| AT-ACA-07 | PASS | academic、exact-fxa、AcademicPage 与领域测试 |
| AT-PRJ-01 | PASS | ProjectsPage 与 projects 仓库链接 |
| AT-PRJ-02 | PASS | links 暂停后总览移除 |
| AT-PRJ-03 | PASS | projects 里程碑 |
| AT-PRJ-04 | PASS | projects 与 projects-removal 任务 |
| AT-PRJ-05 | PASS | sql-evidence 与 career 等级回落 |
| AT-PRJ-06 | PASS | starter-empties 与 exact-fxa |
| AT-PRJ-07 | PASS | links 三个预置逐一编辑、删除、恢复 |
| AT-CAR-01 | PASS | career 的 CAR01 与 career-income |
| AT-CAR-02 | PASS | career 与 review 技能变更 |
| AT-CAR-03 | PASS | career 的 CAR03 与 career-income |
| AT-CAR-04 | PASS | career 的 CAR04 与 career-income |
| AT-CAR-05 | PASS | career 的 CAR05 与 career-income |
| AT-CAR-06 | PASS | career 的 CAR06 与 career-income |
| AT-CAR-07 | PASS | career 的 CAR07 与 career-income |
| AT-CAR-08 | PASS | career 的 CAR08 与 career-income |
| AT-CAR-09 | PASS | career 的 CAR09 与 career-income |
| AT-CAR-10 | PASS | career 的 CAR10 与 career-income |
| AT-CAR-11 | PASS | career 的 CAR11 与 career-income |
| AT-INC-01 | PASS | career 的 INC01 与 career-income |
| AT-INC-02 | PASS | career 的 INC02 与 career-income |
| AT-INC-03 | PASS | career 的 INC03 与 career-income |
| AT-INC-04 | PASS | career 的 INC04 与 career-income |
| AT-INC-05 | PASS | career 的 INC05 与 career-income |
| AT-INC-06 | PASS | career 的 INC06 与 career-income |
| AT-INC-07 | PASS | career 的 INC07 与 career-income |
| AT-REV-01 | PASS | review 的 REV01，375、768、1280 宽 |
| AT-REV-02 | PASS | review 的 REV02，375、768、1280 宽 |
| AT-REV-03 | PASS | review 的 REV03，375、768、1280 宽 |
| AT-REV-04 | PASS | review 的 REV04，375、768、1280 宽 |
| AT-REV-05 | PASS | review 的 REV05，375、768、1280 宽 |
| AT-REV-06 | PASS | review 的 REV06，375、768、1280 宽 |
| AT-RSP-01 | PASS | layout 112 个路由宽度组合 |
| AT-RSP-02 | PASS | layout 375 触控与 touch-labels |
| AT-RSP-03 | PASS | drawer.json 底边 812、宽 375、输入字号 16px，手机台账截图 |
| AT-RSP-04 | PASS | layout 双端北轴与 overview |
| AT-RSP-05 | PASS | 隔离 Chromium 原生缩放 200%，14 页，720 CSS px |
| AT-KEY-01 | PASS | data 全键盘创建、完成、课程、成果、导出 |
| AT-A11Y-01 | PASS | layout 32 次 axe |
| AT-A11Y-02 | PASS | contrast 与独立 13 组复算 |
| AT-A11Y-03 | PASS | layout 375 焦点环与 data 键盘 |
| AT-A11Y-04 | PASS | primitives、projects-extra 草稿 |
| AT-A11Y-05 | PASS | app-flows 与 primitives 通知语义，未接实体读屏器 |
| AT-A11Y-06 | PASS | edge 动画名及过渡时长 |
| AT-VIS-01 | PASS | 样式与 TSX 字面量扫描 |
| AT-VIS-02 | PASS | 本地字体包、layout 请求检查 |
| AT-VIS-03 | PASS | 样式扫描，50% 只作圆形图元 |
| AT-VIS-04 | PASS | 双端 Overview 截图复核 |
| AT-VIS-05 | PASS | layout 文本抽检与截图 |
| AT-VIS-06 | PASS | layout 七宽空状态、第二轮设计复核 |
| AT-VIS-07 | PASS | 双端截图与北轴形状 |
| AT-VIS-08 | PASS | design-review-log §9 十项 |
| AT-QG-01 | PASS | 各套 results.json 的 issues |
| AT-QG-02 | PASS | verified/build-check.log |
| AT-QG-03 | PASS | postcoverage.log 与下方 P0 映射 |
| AT-QG-04 | PASS | 同源拦截与请求失败监听 |
| AT-QG-05 | PASS | actions.json 354 项，15 项保持当前状态 |
| AT-QG-06 | PASS | 入口与预加载合计 174071 字节 gzip |
| AT-QG-07 | PASS | perf 5000 任务和 20000 工时，54 / 19 ms |
| AT-EDGE-01 | PASS | edge 手机中文与连续英文各 500 字符 |
| AT-EDGE-02 | PASS | edge 文本渲染与 data.test.ts 往返 |
| AT-EDGE-03 | PASS | domain 与 phase3 边界 |
| AT-EDGE-04 | PASS | 日期校验组件与导入测试 |
| AT-EDGE-05 | PASS | 工时表单与 career-income 金额 |
| AT-EDGE-06 | PASS | career 重复要求与领域校验 |
| AT-EDGE-07 | PASS | app-flows 修复预览与数据层 |
| AT-EDGE-08 | PASS | 空状态与选择器测试 |
| AT-EDGE-09 | PASS | store/hooks.test.tsx 跨日 |
| AT-EDGE-10 | PASS | store.test.ts 连续修改与刷写 |

## P0 需求追踪

按 PRD 的 63 条 P0 对应上表。关联项沿用原始编号。

| 需求 | 验收用例 |
| --- | --- |
| FR-SH-01 | AT-NAV-01 |
| FR-SH-02 | AT-TASK-01 |
| FR-SH-03 | AT-ERR-01 |
| FR-SH-04 | AT-SET-01 |
| FR-SH-05 | AT-VIS-01 |
| FR-DM-01 | AT-DATA-01 |
| FR-DM-02 | AT-DATA-02, AT-DATA-03 |
| FR-DM-03 | AT-DATA-04 |
| FR-DM-04 | AT-ERR-02 |
| FR-TK-01 | AT-TASK-01–03 |
| FR-TK-02 | AT-TASK-04 |
| FR-TK-03 | AT-TASK-06 |
| FR-TK-04 | AT-TASK-05 |
| FR-TK-05 | AT-OV-02 |
| FR-TK-06 | AT-TIME-01 |
| FR-TK-08 | AT-TASK-07 |
| FR-OV-01 | AT-OV-01, AT-OV-02 |
| FR-OV-02 | AT-OV-03 |
| FR-OV-03 | AT-OV-04 |
| FR-OV-04 | AT-OV-05 |
| FR-OV-05 | AT-OV-06 |
| FR-OV-06 | AT-OV-07 |
| FR-OV-07 | AT-OV-08 |
| FR-OV-08 | AT-OV-09 |
| FR-OV-09 | AT-OV-10 |
| FR-AC-01 | AT-ACA-01 |
| FR-AC-02 | AT-ACA-02 |
| FR-AC-03 | AT-ACA-03 |
| FR-AC-04 | AT-ACA-04 |
| FR-AC-05 | AT-ACA-05 |
| FR-AC-06 | AT-ACA-06 |
| FR-AC-07 | AT-ACA-07 |
| FR-PR-01 | AT-PRJ-01 |
| FR-PR-02 | AT-PRJ-02 |
| FR-PR-03 | AT-PRJ-03 |
| FR-PR-04 | AT-PRJ-04 |
| FR-PR-05 | AT-PRJ-05 |
| FR-PR-06 | AT-PRJ-06 |
| FR-PR-07 | AT-PRJ-07 |
| FR-CA-01 | AT-CAR-01 |
| FR-CA-02 | AT-CAR-02 |
| FR-CA-03 | AT-CAR-03 |
| FR-CA-04 | AT-CAR-04 |
| FR-CA-05 | AT-CAR-05 |
| FR-CA-06 | AT-CAR-06 |
| FR-CA-07 | AT-CAR-07 |
| FR-CA-08 | AT-CAR-08 |
| FR-CA-09 | AT-CAR-09 |
| FR-CA-10 | AT-CAR-10 |
| FR-CA-11 | AT-CAR-11 |
| FR-IN-01 | AT-INC-01 |
| FR-IN-02 | AT-INC-02 |
| FR-IN-03 | AT-INC-03 |
| FR-IN-04 | AT-INC-04 |
| FR-IN-05 | AT-INC-05 |
| FR-IN-06 | AT-INC-06 |
| FR-IN-07 | AT-INC-07 |
| FR-WR-01 | AT-REV-01 |
| FR-WR-02 | AT-REV-02 |
| FR-WR-03 | AT-REV-03 |
| FR-WR-04 | AT-REV-04 |
| FR-WR-05 | AT-REV-05 |
| FR-WR-06 | AT-REV-06 |
