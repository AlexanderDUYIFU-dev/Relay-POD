# 中文学习与模块验收手册

在本项目目录用 PowerShell 运行。第一次先读 README。TypeScript 的类型在编译后会消失，因此 API 边界还要运行 Zod。先用手排 src/fixtures.json，再从网页向后追到数据库。下文 npm 命令适用于有 Node/npm 的终端，本机可直接用脚本 build、test。

按序阅读。每节记录开发目标、决策、实际文件与验证。自测按括号中的标准验收。

## A · 运行环境

让另一个终端也能启动同一版本的软件。

**实现与数据流**　package.json、两个 lock 文件、scripts/local.ps1、docker-compose.yml。Node 运行 tsx，Vite 把 React 打包为浏览器资源。脚本读项目 .env，启动本地数据库，生成客户端并执行 SQL。

**复现**　`./scripts/local.ps1 build`

**验收记录**　PostgreSQL 17.12 已启动，Vite 构建成功。Compose 缺少引擎，未运行。

**排障**　npm 不在 PATH，复用旧工具副本。npm 下载数据库停滞，改为校验同源压缩包后解压。initdb 不接受 --pwfile=-，用临时文件并在 finally 清理。

**学习检查**

1. 概念　为何独立安装？（区分全局 PATH 和本地依赖）
2. 读码　读 Invoke-ParcelNpm（指出两条路径）
3. 操作　执行 build（看到两笔 SUCCEEDED）

下一步进入六张表。

## B · 六张表

避免找不到原始来源，也避免用一个字段保存整条时间线。

**实现与数据流**　prisma/schema.prisma 与 prisma/migrations/001_ledger/migration.sql。Carrier 一对多 Shipment，后者一对多 Job 与 Event。Job 保存多条 Raw。TrackingEvent 指向首次原始记录。Proof 用 shipmentId 同时做主外键。

**复现**　`npm test`

**验收记录**　实际触发 P2002 和 P2003。

**排障**　P2002 先查联合键，P2003 查父记录。数据库拒绝错误输入是测试预期。

**学习检查**

1. 概念　联合唯一键为何含承运商？（举出单号碰撞）
2. 读码　定位 rawId（解释 unique）
3. 操作　看 service 测试（找出触发两种错误的语句并复跑）

下一步进入转换来源。

## C · 转换来源

同一个物流动作可能有两种编码。

**实现与数据流**　src/adapters.ts、src/fixtures.json。ARC 的字符串时间带偏移，TIDE 的整数秒乘 1000 变毫秒。normalize 统一成 sourceId、at、state、place、receipt。

**复现**　`npm test`

**验收记录**　偏移换算、未知状态和缺时区校验通过。

**排障**　出现 1970 年通常是把秒当毫秒。UNKNOWN 在警告区保留。

**学习检查**

1. 概念　为何统一 UTC？（指出跨时区先后关系）
2. 读码　查 MOVE 和 3（均为 IN_TRANSIT）
3. 操作　手算 a1（UTC 01:40）

下一步进入排序、去重与恢复。

## D · 排序、去重与恢复

重发、迟到和进程重启都不能改变正确的包裹历史。

**实现与数据流**　src/jobs.ts、src/adapters.ts、scripts/seed.ts。enqueue 先保存整批，run 原子认领。advance 锁运单，使用 upsert，在同一个事务里推进 cursor。reconstruct 按毫秒、优先级、来源 ID 升序。送达优先，未知不改已知。

**复现**　`npm test`

**验收记录**　8 条来源得到 4 条轨迹，中断游标为 1，第二次完成 3 条。

**排障**　相同 ID 内容冲突会失败。永久错误要改正后提交新任务，原任务最多尝试三次。

**学习检查**

1. 概念　事务为何包含游标？（能解释崩溃窗口）
2. 读码　读 rank（同秒谁胜出）
3. 操作　倒转事件再导入（轨迹顺序不变）

下一步进入REST 服务。

## E · REST 服务

使网页和命令行共享查询规则。

**实现与数据流**　src/server.ts、src/main.ts、docs/API.md。Fastify 把 HTTP 输入交给 Zod 与 Prisma，异步等待任务并返回 job；查询从事件重算。

**复现**　`./scripts/local.ps1 start`

**验收记录**　注入请求覆盖 200、201、400、404、422，真实浏览器请求成功。

**排障**　400 先核对查询键，404 再查承运商和单号，422 用 job ID 查看 cursor。

**学习检查**

1. 概念　为何 422 仍有 ID？（已存原始数据）
2. 读码　找到 /proof（区分空凭证和未知单号）
3. 操作　访问 /health（ok 为 true）

下一步进入网页。

## F · 网页

让使用者定位签收和异常。

**实现与数据流**　index.html、src/web.tsx、src/web.css。React 状态控制搜索框。fetch 请求同源 JSON，时间线倒序展示，UTC 避免时区误读。

**复现**　`npm run test:ui`

**验收记录**　Edge 搜索、收据、异常、查无记录及 375px 宽度通过。

**排障**　样式没有更新时先 build，检查 dist 和端口。

**学习检查**

1. 概念　为何有两种排序？（区分数据库语义和展示）
2. 读码　读 track 的 finally（按钮恢复）
3. 操作　切换 TIDE-208（Exception 和 b3 警告）

下一步进入回归测试。

## G · 回归测试

将规则固定为可重复的断言。

**实现与数据流**　tests/*.test.ts、tests/lookup.spec.ts、playwright.config.ts、.github/workflows/ci.yml。node:test 验证纯函数及实际数据库，Playwright 启动临时服务并查看 DOM。

**复现**　`./scripts/local.ps1 test`

**验收记录**　7 个后端用例及 1 个浏览器用例通过。

**排障**　先退出 start 再测试，检查 4174 未占用。并发认领只在单服务模型验证。

**学习检查**

1. 概念　为何需要真数据库？（举出一项外键检查）
2. 读码　读 beforeRow（说明异常注入点）
3. 操作　重复跑测试（两轮都通过）

下一步进入独立复验和面试演练。
