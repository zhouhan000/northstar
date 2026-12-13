# NORTHSTAR

本地优先的个人学习与求职工作台。总览串联学业、项目、求职、副业和周复盘。按 Q 添加任务，按 ? 查看快捷键。

## 本地运行

在仓库根目录使用 Node.js 22.13+（22 系列）或 24 及以上。验收环境使用 Node.js 24.16.0。在 PowerShell 运行以下命令。

```powershell
npm.cmd ci
npm.cmd run dev
```

打开终端打印的本机地址。生产预览使用 npm.cmd run build 后运行 npm.cmd run preview。使用相同浏览器配置和固定的协议、主机名及端口。开发服务和预览服务常用不同端口，存储彼此隔离。不要直接双击 dist/index.html。

## 数据与恢复

- 记录保存在本机浏览器当前站点的 localStorage。没有云端同步。建议一次只在一个标签页编辑，操作完成后留意保存状态。
- 在设置中选择“导出数据”，把 JSON 另存到安全目录。更换浏览器、清理站点或执行重置前先导出。文件可能包含个人资料。
- 恢复时选“导入文件”，核对预览中的数量和引用修复，再确认替换。发现异常先取消。损坏恢复页可导出原文，使用可用的本地备份或导入已有文件。站点内的备份也会随站点数据清除。
- 出现保存失败或内存模式提示时，先导出当前数据，保留页面直到确认文件已保存。演示和重置操作会替换数据，请在独立浏览器配置中试用。

## 复核

```powershell
npm.cmd run check
npm.cmd run test:coverage
# 缺少项目对应的浏览器时才执行下一行
.\node_modules\.bin\playwright.cmd install chromium webkit
foreach ($suite in 'data','links','edge','career','review','layout','actions','perf','webkit') {
  node --experimental-strip-types tests/e2e/acceptance.mjs $suite
  if ($LASTEXITCODE -ne 0) { throw $suite }
}
```

check 包含类型检查、lint、Vitest、Node 测试和构建。浏览器套件读取 dist，使用随机本机端口、隔离浏览器上下文和测试数据。结果默认写入 test-results 下的独立目录，环境变量 OUT 可指定其他位置。actions 会反复加载路由，请等待执行结束。

详见 [验收记录](docs/ACCEPTANCE_REPORT.md)、[进度](docs/PROGRESS.md) 和 [设计复核](docs/design-review-log.md)。
