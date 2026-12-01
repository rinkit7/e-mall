# 集成测试脚本

按 [集成测试用例](../integration-test-cases.md) 编写的可重复执行脚本，直接打真实后端与独立测试库。脚本只用于本地与联调环境，**不要指向演示库或共享联调库**：`DATA`、`MAIN` 等分组会重置 `schema.sql` + `seed.sql`。

## 前置

1. 独立测试库已建好并导入 `docs/database/sql/schema.sql` 与 `seed.sql`（脚本自身也会重置，首次仅需建库）。
2. 后端以 `mysql,dev` 档启动在 `http://127.0.0.1:8080`，数据库指向同一个测试库。
3. 本机有 `mysql` 客户端（或用 `IT_MYSQL_BIN` 指定绝对路径）。
4. Node.js 18+（脚本用到 `fetch`，Node 18 起内置）。

## 环境变量

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `IT_DB_PASSWORD` | 是 | 测试库密码，缺失时脚本直接退出 |
| `IT_DB_HOST` / `IT_DB_PORT` | 否 | 默认 `127.0.0.1:3306` |
| `IT_DB_USER` / `IT_DB_NAME` | 否 | 默认 `root` / `emall_test`。库名需带 `test` 标识，否则拒绝重置 |
| `IT_DB_ALLOW_RESET` | 否 | 设为 `1` 时跳过库名与外来表校验（仅限明确知道目标库可被覆盖时使用） |
| `IT_MYSQL_BIN` | 否 | mysql 客户端路径，默认取 `PATH` 中的 `mysql` |
| `IT_API_BASE` | 否 | 默认 `http://127.0.0.1:8080/api/v1` |
| `IT_JWT_SECRET` | 否 | 与后端 `EMALL_JWT_SECRET` 一致；缺失时跳过过期令牌与 ADMIN 凭证两条断言 |
| `IT_ADMIN_USER` / `IT_ADMIN_PASSWORD` | 否 | 管理端账号，默认 `admin`。缺失时 `MAIN-07`、`IDEM-04`、`IDEM-05`、`MSG-04` 的发货相关断言记为阻塞 |

## 脚本与覆盖范围

| 脚本 | 覆盖用例 | 断言数 |
| --- | --- | --- |
| `data.cjs` | IT-DATA-01 ~ 05 | 16 |
| `main.cjs` | IT-MAIN-01 ~ 10（07 走 PR #28 的后台发货接口） | 53 |
| `flow.cjs` | IT-STOCK-01 ~ 03、IT-CANCEL-01 ~ 02、IT-IDEM-01 ~ 05（CANCEL-03 依赖自动关单，未覆盖） | 30 |
| `revmsg.cjs` | IT-REV-01 ~ 05、IT-MSG-01 ~ 04（含支付与发货两类事件通知） | 34 |
| `recommend.cjs` | IT-REC-01 ~ 05 | 18 |
| `user-web/scripts/verify-real.mjs` | 关闭 Mock 的浏览器侧复验：首页推荐、分类两级筛选、价格排序、资料编辑 | 14 |

## 执行

```bash
export IT_DB_PASSWORD='<测试库密码>'
export IT_MYSQL_BIN='/path/to/mysql'
export IT_JWT_SECRET='<与后端一致的签名密钥>'

node docs/testing/scripts/data.cjs
node docs/testing/scripts/main.cjs
node docs/testing/scripts/flow.cjs
node docs/testing/scripts/revmsg.cjs
node docs/testing/scripts/recommend.cjs
```

浏览器侧复验需另开两个进程：

```bash
cd user-web
VITE_USE_MOCK=false npm run dev -- --port 5199 --host 127.0.0.1
chrome --headless=new --remote-debugging-port=9222 --user-data-dir=<临时目录> about:blank
npm run test:real
```

## 说明

- **重置有前置校验**。脚本会执行含 `DROP TABLE` 的 `schema.sql`，因此 `resetDb()` 落库前做三道检查：不允许系统库（`mysql` / `information_schema` / `performance_schema` / `sys`）；库名需带 `test` 标识；库中不得存在 `schema.sql` 未定义的表。任一不满足即中止并打印原因。确实要覆盖特殊命名或含外表的库时，显式设 `IT_DB_ALLOW_RESET=1`，此时会在日志里标注「强制」。
- **迁移测试用一次性库**。`IT-DATA-05` 每次运行创建 `${IT_DB_NAME}_migrate_<时间戳>_<pid>` 并只删除本次创建的那个；创建用 `CREATE DATABASE`（无 `IF NOT EXISTS`），撞名即失败退出，不会清理任何不是本次创建的库。
- **SQL 失败即中断**。查询退出码非 0 时 `sql()` 直接抛错；数值断言统一走 `sqlNum()`，空输出或非数字不再被 `Number('')` 隐式转成 `0`。预期失败的约束用例继续用 `sqlExpectError()`。
- **销量断言取精确增量**。`MAIN-06` 按订单明细逐商品比较支付前后的 `sales_count` 差值（相等而非「不减少」），并校验 `paid_at` 已写入与 `SALES` 流水条数。
- **管理员账号跨重置保留**。管理员由后端启动时初始化、与种子数据同表，重置会一并清掉。`main` / `flow` / `revmsg` 调用 `resetDb({ keepAdmin: true })` 会在重置前取出 ADMIN 行、灌完种子后写回，因此管理端断言可反复执行；`data` 保持不保留，以便 `DATA-01` 断言基线只有两位种子用户。
- **发货走真实接口**。`MAIN-07` 用管理员凭证调 `POST /admin/orders/{id}/ship`，`MAIN-08` 与 `IDEM-04` 在真实发货后收货，`IDEM-05` 覆盖并发同物流、不同运单重试与收货后重试。此前的「SQL 置 `PENDING_RECEIPT`」模拟已全部移除。
- `main.cjs` 含 60 秒验证码冷却等待，整轮约 1 分钟，属预期行为。
- 浏览器复验的 `verify-real.mjs` 全程累积控制台错误并按页面归集，中途页面报错不会被后续导航清掉，失败时会指出出错页路径。
- 脚本全部以 `PASS` / `FAIL` 逐条输出，末尾给出 `合计：PASS x / FAIL y`，退出码非 0 表示存在失败。
