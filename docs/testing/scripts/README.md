# 集成测试脚本

按 [集成测试用例](../integration-test-cases.md) 编写的可重复执行脚本，直接打真实后端与独立测试库。脚本只用于本地与联调环境，**不要指向演示库或共享联调库**：`DATA`、`MAIN` 等分组会重置 `schema.sql` + `seed.sql`。

## 前置

1. 独立测试库已建好（表结构不用手工导入，脚本会重置）。首次接管一个已有数据的库需走一次显式确认，见下方「执行」。
2. 后端以 `mysql,dev` 档启动在 `http://127.0.0.1:8080`，数据库指向同一个测试库。
3. 启动前确认后端 jar 由当前源码构建，且包含本次要验收的接口：`jar tf target/*.jar | grep -i <接口类名>`（JDK 自带的 `jar` 即可，Git Bash 默认没有 `unzip`；有 `unzip` 时 `unzip -l` 等价）。用旧 jar 时，缺失的路由会以 HTTP 404 `40401`「资源不存在」返回，看起来像业务缺陷（例如售后接口未打入时会误判为越权校验失败）。
4. 本机有 `mysql` 客户端（或用 `IT_MYSQL_BIN` 指定绝对路径）。
5. Node.js 18+（脚本用到 `fetch`，Node 18 起内置）。

## 环境变量

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `IT_DB_PASSWORD` | 是 | 测试库密码，缺失时脚本直接退出 |
| `IT_DB_HOST` / `IT_DB_PORT` | 否 | 默认 `127.0.0.1:3306` |
| `IT_DB_USER` / `IT_DB_NAME` | 否 | 默认 `root` / `emall_test`。库名需带 `test` 标识，否则拒绝重置 |
| `IT_DATA_DB` | 否 | DATA 组专用库，默认 `${IT_DB_NAME}_data`，与主库隔离 |
| `IT_DB_ALLOW_RESET` | 否 | 设为 `1` 时跳过库归属校验，用于首次接管已有测试库（接管后写入标记，无需再设） |
| `IT_MYSQL_BIN` | 否 | mysql 客户端路径，默认取 `PATH` 中的 `mysql` |
| `IT_API_BASE` | 否 | 默认 `http://127.0.0.1:8080/api/v1` |
| `IT_JWT_SECRET` | 否 | 与后端 `EMALL_JWT_SECRET` 一致；缺失时跳过过期令牌与 ADMIN 凭证两条断言 |
| `IT_ADMIN_USER` / `IT_ADMIN_PASSWORD` | 订单查询、售后与平台验收脚本需要有效管理员密码 | 管理端账号，默认 `admin`。缺少密码时 `admin-orders.cjs` 和 `after-sales.cjs` 会失败退出，`MAIN-07`、`IDEM-04`、`IDEM-05`、`MSG-04` 的发货相关断言记为阻塞 |

## 脚本与覆盖范围

| 脚本 | 覆盖用例 | 断言数 |
| --- | --- | --- |
| `init.cjs` | 初始化/接管测试库，写入库归属标记（不是用例） | — |
| `data.cjs` | IT-DATA-01 ~ 06（含 003 迁移和售后约束，跑在独立库 `IT_DATA_DB`） | 24 |
| `admin-orders.cjs` | IT-ADMIN-07（订单搜索、按下单用户和状态筛选、分页、详情快照、权限和参数错误） | 22 |
| `main.cjs` | IT-MAIN-01 ~ 10（07 走 PR #28 的后台发货接口） | 53 |
| `flow.cjs` | IT-STOCK-01 ~ 03、IT-CANCEL-01 ~ 03、IT-IDEM-01 ~ 05。自动关单用例缩短真库截止时间，由真实调度完成状态流转。 | 34 |
| `revmsg.cjs` | IT-REV-01 ~ 05、IT-MSG-01 ~ 04（含支付与发货两类事件通知） | 34 |
| `admin-messages.cjs` | IT-MSG-05 ~ 07（管理端查询、定向发送、接收隔离与已读回读） | 10 |
| `after-sales.cjs` | IT-AFTER-01 ~ 05（用户端申请与查询、管理端分页与审核、模拟退款、并发幂等和通知回滚） | 36 |
| `platform-handoff.cjs` | IT-ADMIN-01 / 04 的真库接口验证（跨日统计、流水分页、并发调库、商品引用保护） | 9 |
| `recommend.cjs` | IT-REC-01 ~ 05 | 18 |
| `guard.cjs` | 重置保护、账号状态与售后错库防护的反向用例（见下） | 16 |
| `user-web/scripts/verify-real.mjs` | 关闭 Mock 的浏览器侧复验：首页推荐、分类两级筛选、价格排序、资料编辑 | 14 |

## 执行

先用 `init` 接管库，再依次运行 `data` → `admin-orders` → `main` → `flow` → `revmsg` → `after-sales` → `platform-handoff` → `recommend` → `guard`。`admin-orders` 使用初始订单状态，通过后再推进交易流程。`data` 跑在独立库上，`guard` 会临时停用主库管理员并在末尾恢复。

`node docs/testing/scripts/admin-messages.cjs` 可在 `init.cjs` 完成且后台管理员账号就绪后单独运行，需要设置 `IT_ADMIN_PASSWORD`。脚本核对 API 与 SQL 使用同一专用测试库，并在结束时清理本轮定向通知与停用用户夹具。

```bash
export IT_DB_PASSWORD='<测试库密码>'
export IT_MYSQL_BIN='/path/to/mysql'
export IT_JWT_SECRET='<与后端一致的签名密钥>'
export IT_ADMIN_PASSWORD='<管理员密码>'

# 首次接管一个已有数据的测试库，只需执行一次；空库直接跑也会自动接管
IT_DB_ALLOW_RESET=1 node docs/testing/scripts/init.cjs

# 已接管的库（含 it_reset_marker）随时可再跑一次，把库恢复到 schema + seed 基线，无需任何开关
node docs/testing/scripts/init.cjs

node docs/testing/scripts/data.cjs
node docs/testing/scripts/admin-orders.cjs
node docs/testing/scripts/main.cjs
node docs/testing/scripts/flow.cjs
node docs/testing/scripts/revmsg.cjs
node docs/testing/scripts/after-sales.cjs
node docs/testing/scripts/platform-handoff.cjs
node docs/testing/scripts/recommend.cjs
node docs/testing/scripts/guard.cjs
```

`init.cjs` 的退出码：`0` 重置成功；`2` 策略性拒绝（库名不含 `test`、系统库、有表无标记但未确认），此时库未被任何 `DROP` 改动；`1` 执行出错（连不上数据库、导入 SQL 失败）。判定逻辑只在 `lib.cjs` 的 `assertResettable` 维护一份，入口脚本按错误码翻译，不重复实现。

`node docs/testing/scripts/admin-orders.cjs` 可单独运行。先导入 `schema.sql` 和 `seed.sql`，按[根 README](../../../README.md#2-构建与启动后端)初始化管理员。脚本通过管理员和种子用户登录后查询真实后端，用同一测试库核对收货人筛选。脚本不重置库，不推进订单状态。种子订单 1、2、3 须保持初始状态，新增联调订单可以留在原库。[双端验收准备](../integration-test-cases.md#双端订单页面验收)

`node docs/testing/scripts/after-sales.cjs` 可单独运行。初始化管理员后执行。脚本重置独立测试库并保留管理员账号，随后在种子商品中临时写入本轮唯一标记，通过公开商品详情接口确认 `IT_API_BASE` 连到该库。读回后恢复商品名称，核验失败时在登录与其他 API 写请求前退出。验证通知写入失败时会建立临时触发器并在该场景结束后删除。测试库账号需有 `TRIGGER` 权限。

浏览器侧复验需另开两个进程：

```bash
cd user-web
VITE_USE_MOCK=false npm run dev -- --port 5199 --host 127.0.0.1
chrome --headless=new --remote-debugging-port=9222 --user-data-dir=<临时目录> about:blank
npm run test:real
```

## 说明

- **重置前验证库归属**。脚本会执行含 `DROP TABLE` 的 `schema.sql`，`resetDb()` 落库前做四道校验：库名合法、非系统库（`mysql` / `information_schema` / `performance_schema` / `sys`）、库名带 `test` 标识、库由本脚本接管过（存在归属标记表 `it_reset_marker`）。只有「空库」或「已有标记」才直接放行——共享联调库的表结构可能与本项目完全一致，仅凭结构无法判断可清空。首次接管已有库须设 `IT_DB_ALLOW_RESET=1`，日志标注「强制接管」，成功后写入标记，之后无需再设。反例见 `GUARD-03`。
- **DATA 组跑在独立库**。基线断言要求「没有管理员、只有两位种子用户」，若在主库执行会把后端初始化好的管理员删掉，后续 `keepAdmin` 就找不到账号可恢复，发货与收货断言会连锁失败。因此 `data.cjs` 使用 `IT_DATA_DB`（默认 `${IT_DB_NAME}_data`），主库完全不受影响。
- **迁移测试用一次性库**。`IT-DATA-05` 每次运行创建 `${IT_DATA_DB}_migrate_<时间戳>_<pid>` 并只删除本次创建的那个；创建用 `CREATE DATABASE`（无 `IF NOT EXISTS`），撞名即失败退出。
- **SQL 失败即中断**。查询退出码非 0 时 `sql()` 直接抛错；数值断言统一走 `sqlNum()`，空输出或非数字不再被 `Number('')` 隐式转成 `0`。预期失败的约束用例继续用 `sqlExpectError()`。
- **销量断言取精确增量**。`MAIN-06` 按订单明细逐商品比较支付前后的 `sales_count` 差值（相等而非「不减少」），并校验 `paid_at` 已写入与 `SALES` 流水条数。
- **管理员账号跨重置保留且保持原状态**。管理员由后端启动时初始化、与种子数据同表，重置会一并清掉。`main` / `flow` / `revmsg` / `recommend` 调用 `resetDb({ keepAdmin: true })` 时，先备份 `login_name`、`password_hash`、`display_name` 与 `status`，灌完种子后按原状态写回——停用的账号不会被悄悄启用（`GUARD-06`）。`data` 组因为跑在独立库，不涉及。
- **发货走真实接口**。`MAIN-07` 用管理员凭证调 `POST /admin/orders/{id}/ship`，`MAIN-08` 与 `IDEM-04` 在真实发货后收货，`IDEM-05` 覆盖并发同物流、不同运单重试与收货后重试。此前的「SQL 置 `PENDING_RECEIPT`」模拟已全部移除。
- `main.cjs` 含 60 秒验证码冷却等待，整轮约 1 分钟，属预期行为。
- 浏览器复验的 `verify-real.mjs` 全程累积控制台错误并按页面归集，中途页面报错不会被后续导航清掉，失败时会指出出错页路径。
- 脚本全部以 `PASS` / `FAIL` 逐条输出，末尾给出 `合计：PASS x / FAIL y`，退出码非 0 表示存在失败。

## 反向用例（`guard.cjs`）

GUARD 每次运行使用唯一的临时库名。若建库时发现同名库，脚本会报错退出，只清理本次成功创建的库。

| 断言 | 场景 |
| --- | --- |
| GUARD-01 / 02 | 空库首次接管成功并写入标记；已接管库可反复重置 |
| GUARD-03 | 表结构与本项目完全一致、含数据但无标记的库被拒绝重置，且拒绝发生在任何 `DROP` 之前（数据与表名原样保留） |
| GUARD-04 | 显式 `IT_DB_ALLOW_RESET=1` 后接管成功并写入标记 |
| GUARD-05 | 库名不含 `test`、指向系统库时分别被拒绝 |
| GUARD-06 | 停用管理员重置后仍为 `DISABLED`、登录仍返回 `40302`；脚本末尾恢复运行前状态 |
| GUARD-07 | 以子进程执行 `init.cjs`：全新空库接管成功（`exit 0`、13 张业务表 + 标记表）；有表无标记库被拒绝（`exit 2` 而非 `1`，且表数不变） |
| GUARD-08 | 为 `after-sales.cjs` 指定返回同一件种子商品的模拟错库 API，确认子进程以 `exit 1` 退出，只发送一条 `GET /products/1`，且本轮临时标记已从 SQL 夹具清除 |
