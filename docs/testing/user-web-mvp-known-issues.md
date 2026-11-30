> 下方记录对应合入购物车之前的 `a1d929c` 快照。购物车已合入当前 `main`，相关历史问题与合并顺序保留供追溯。订单、售后和消息联调仍待开展，使用现有代码时应重新验证。

# 用户端 MVP 已知问题与复现步骤

| 项 | 内容 |
| --- | --- |
| 版本 | v1.0（2026-11-30） |
| 维护 | 饶（DB / 评价消息后端 / 测试） |
| 范围 | 分支 `fix/user-web/cart-contract`（基于当时的 main `a1d929c`，后已合入）对接 main 后端的实际运行情况 |
| 验证 | 真实后端 + Mock 降级：`npm run test:smoke` 32/32 通过；后端关闭纯 Mock：32/32 通过；`npm run build` 通过 |

---

## 1. 复现步骤（MVP 最小可运行）

### 1.1 数据库

MySQL 8，空库依次导入：

```sql
CREATE DATABASE emall DEFAULT CHARACTER SET utf8mb4;
-- 在 mysql 客户端里依次执行 docs/database/sql/schema.sql、docs/database/sql/seed.sql
```

`schema.sql` 没有 `DROP TABLE IF EXISTS`，`seed.sql` 显式指定主键，**重复执行一定报错**。重置环境用 `DROP DATABASE emall;` 再重建，不要二次导入。

### 1.2 后端（`backend/`）

```bash
export SPRING_PROFILES_ACTIVE=mysql,dev
export EMALL_DB_URL='jdbc:mysql://127.0.0.1:3306/emall?serverTimezone=Asia/Shanghai'
export EMALL_DB_USERNAME=root
export EMALL_DB_PASSWORD='<本机密码>'
export EMALL_JWT_SECRET='<至少 32 字节随机串>'
export EMALL_ADMIN_PASSWORD='<至少 12 字符>'
mvn spring-boot:run
```

- 不设 `EMALL_ADMIN_PASSWORD` 或不足 12 字符：启动直接失败（`DataInitializer` 抛异常），不是接口报错。
- `dev` profile 才有 `app.sms.mock=true`，注册时验证码固定 `123456`；只用 `mysql` 时发送验证码 / 注册返回业务错误。
- 验证：`GET http://localhost:8080/api/v1/categories` 返回 2 条分类即表示库和后端都通了。

### 1.3 前端（`user-web/`）

```bash
npm install
npm run dev            # http://localhost:5173，/api 代理到 8080
```

种子账号（密码统一 `123456`）：小明 `2023001` / `13800000001`，小红 `2023002` / `13800000002`。登录接口按学号或手机号匹配。

### 1.4 冒烟脚本

```bash
npm run dev -- --port 5199 --host 127.0.0.1
chrome --headless=new --remote-debugging-port=9222 --user-data-dir=<临时目录> about:blank
npm run test:smoke      # 默认打 127.0.0.1:5199 与 CDP 9222，可用 SMOKE_BASE / SMOKE_CDP 覆盖
```

---

## 2. 当前哪些模块是真的、哪些是 Mock

main 上真实可用：认证（登录 / 注册 / `users/me`）、收货地址、分类与商品、商品评价（提交 + 列表）。
**尚未合并到 main**（谢的 `feat/order/trade`、饶的 `feat/message/read-status`）：购物车、订单、售后、站内消息。

前端对这些接口一律 `withFallback` 降级到浏览器内存 Mock，页面顶部出现「演示数据 · 接口未就绪（40401）」横幅即表示该页数据是假的。

---

## 3. 已知问题清单

严重度：🔴 阻塞联调 / 合并后必须处理　🟡 功能不正确但可演示　🟢 体验或文档

| # | 严重度 | 问题 | 现状 / 临时处理 | 合并后要做的事 | 负责人 |
| --- | --- | --- | --- | --- | --- |
| 1 | 🟡 | 购物车 / 订单 / 售后 / 消息全部走 Mock，数据只在内存，刷新即丢 | 前端按真实接口写，降级保证可点 | 谢、饶的分支合入 main 后，这些页面自动切到真实接口，无需改页面代码 | 谢、饶 |
| 2 | 🔴 | **40401 歧义**：后端对未实现的路径统一返回 `40401 资源不存在`，与「订单不存在」同一个码。原来 `fetchOrderDetail` / `createAfterSale` 把 `NOT_FOUND` 列为业务码直接抛出，导致订单详情页打开即报错，整条下单链路在真实后端下卡死 | 已从 `keepCodes` 移除 `NOT_FOUND`（`src/api/order.js` 顶部有注释），统一走降级 | 订单 / 售后接口合并后**必须把 `NOT_FOUND` 加回** `fetchOrderDetail` 与 `createAfterSale` 的 `keepCodes`，否则「订单不存在」会被 Mock 吞掉 | 郭 → 谢 |
| 3 | 🔴 | **评价与订单不同源**：订单来自 Mock 时，提交评价打到真实后端必然 `40401 明细不存在`；改成 Mock 评价后，商品详情的评价列表又从真实后端读，看不到刚提交的评价 | `adapter.js` 新增按模块记录降级状态（`usingMockFor` / `forceMockFor`）：订单模块走 Mock 时评价也强制走 Mock，评价列表在同会话内也从 Mock 读 | 订单接口合并后自动恢复为真实评价；Mock 评价只在内存，刷新后商品详情恢复显示真实评价（含种子数据） | 饶（已处理） |
| 4 | 🟡 | **真实登录 + Mock 模块 = 账号串数据**：真实 token 不是 `mock-token-`，Mock 层拿不到用户 id，`currentUserId()` 兜底为 1。小红用真实账号登录后，购物车 / 订单 / 消息这些 Mock 页面显示的是小明的数据 | 演示阶段只用小明账号验证；或把 `MOCK_USER_KEY` 写成当前用户 id | 接口合并后消失；若长期保留 Mock，需要在登录成功时把 `user.id` 写入 `MOCK_USER_KEY` | 郭 |
| 5 | 🟢 | 后端未启动时登录也走 Mock（`mock-token-1`），原提示文案「登录接口未交付」已过时，现在更常见的原因是后端没起来 | 文案已改为「登录接口不可用，使用本地演示账号」 | — | 饶（已处理） |
| 6 | 🟡 | `ProductDetailView` 用 `v-html` 渲染 `description`，依赖后端做 XSS 白名单过滤（B3 契约） | 种子数据 description 都是纯文本 | 契约里写明过滤规则；若后端过滤不可靠，改为纯文本渲染 | 朱 → 郭 |
| 7 | 🟢 | `ProfileView` 显示 `profile.role`，真实 `UserVO` 没有 `role` 字段，页面显示「学号 2023001 · 」 | 已改为仅在有值时显示 | — | 饶（已处理） |
| 8 | 🟢 | 评价资格正向用例在真实后端下**无法验证**：`seed.sql` 订单 2 已完成但明细 3 已有评价，没有「已收货未评价」的明细；订单接口未合并也走不了完整下单 | 冒烟脚本靠 Mock 订单覆盖正向路径 | 建议在 seed 增加一条已完成、未评价的明细（契约第 6 节饶自己提的需求） | 饶 |
| 9 | 🟢 | 冒烟脚本的「演示订单 3 显示评价入口」依赖 Mock 数据里的订单 3，真实后端下没有这条订单 | 保留，用来说明 Mock 路径 | 接口合并后把该用例改成真实数据或删除 | 郭 |
| 10 | 🟢 | 用 Git Bash 的 curl 发中文昵称注册返回 `40001`，是终端按 GBK 发送导致的客户端编码问题，不是后端 bug | 用 ASCII 昵称或 Postman 验证 | — | — |
| 11 | 🟢 | `seed.sql` 的时间是 `yyyy-MM-dd HH:mm:ss` 字面量，接口返回按 Jackson 配置序列化（snake_case、Asia/Shanghai），两者格式不同属正常 | 不处理 | — | — |
| 12 | 🟢 | `sales_order_item.sku_id` 可空且没有 sku 表，前端按 `product_id` 展示，`sku_id` 暂未使用 | 不处理 | 若后续引入 SKU 再补契约 | 谢 |
| 13 | 🟢 | `docs/team/alignment.md` v1.1 多处与 main 不符（4 个字段缺口已补、后端现状、饶的接口合并状态） | 已修订为 v1.2；历史接口对齐记录注明 v0.3 已消除部分冲突 | — | 饶（已处理） |

---

## 4. 合并顺序建议

1. 谢 `feat/order/trade`、饶 `feat/message/read-status` 合入 main → 用户端无需改页面，自动切到真实接口。
2. 合并当周按第 3 节第 2 条把 `NOT_FOUND` 加回 `fetchOrderDetail` / `createAfterSale`。
3. 跑一次真实后端下的 `npm run test:smoke`，确认「演示数据」横幅只在预期的地方出现。
