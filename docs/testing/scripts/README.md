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
| `IT_DB_USER` / `IT_DB_NAME` | 否 | 默认 `root` / `emall_test` |
| `IT_MYSQL_BIN` | 否 | mysql 客户端路径，默认取 `PATH` 中的 `mysql` |
| `IT_API_BASE` | 否 | 默认 `http://127.0.0.1:8080/api/v1` |
| `IT_JWT_SECRET` | 否 | 与后端 `EMALL_JWT_SECRET` 一致；缺失时跳过过期令牌与 ADMIN 凭证两条断言 |

## 脚本与覆盖范围

| 脚本 | 覆盖用例 | 断言数 |
| --- | --- | --- |
| `data.cjs` | IT-DATA-01 ~ 05 | 14 |
| `main.cjs` | IT-MAIN-01 ~ 06、08 ~ 10（07 依赖后台发货接口，未覆盖） | 44 |
| `flow.cjs` | IT-STOCK-01 ~ 03、IT-CANCEL-01 ~ 02、IT-IDEM-01 ~ 04（CANCEL-03 依赖自动关单，未覆盖） | 23 |
| `revmsg.cjs` | IT-REV-01 ~ 05、IT-MSG-01 ~ 04 | 31 |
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

- `main.cjs` 含 60 秒验证码冷却等待，整轮约 1 分钟，属预期行为。
- 需要「待收货」状态的用例（`MAIN-08`、`IDEM-04`）在后台发货接口交付前，用 SQL 把订单改成 `PENDING_RECEIPT` 模拟已发货；接口交付后应改为真实发货链路。
- 脚本全部以 `PASS` / `FAIL` 逐条输出，末尾给出 `合计：PASS x / FAIL y`，退出码非 0 表示存在失败。
