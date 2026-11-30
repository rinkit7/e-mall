# 用户端前端接口约定记录（郭）

记录用户端（`user-web`）开发依赖的接口口径确认结果。**以本文为准**，代码中的常量集中在 `user-web/src/config/api.js`。

- 最后更新：2026-11-30
- 确认人：朱（基础平台与认证）、谢（交易与履约）、饶（评价与消息）
- 相关契约：`docs/api/review-message-api.md`（饶）、朱在 `docs/api/` 下新增的接口总约定与 A/B 组文档

---

## 一、基础路径与代理

| 项 | 结论 |
| --- | --- |
| 基础路径 | `/api/v1`（axios `baseURL` 即此，请求只写后半段如 `/auth/login`） |
| 开发环境 | Vite `server.proxy['/api'] → http://localhost:8080`，**不做 rewrite** |
| 后端配合 | 建议后端 `context-path=/api` + Controller `/v1/**` 拼接 |
| 生产环境 | Nginx `location /api/ { proxy_pass http://backend:8080; }`，路径与开发一致 |
| 版本策略 | 只有破坏性变更才升 v2；新增字段或接口不升版本 |

## 二、统一响应与错误码

响应体固定 `{ code, message, data }`，**成功 `code = 0`**，失败时 `data` 恒为 `null`，`message` 可直接用于 toast。

规则：**业务码 = HTTP 状态码 × 100 + 序号**。成功统一返回 HTTP 200（不用 201/204）。

| HTTP | code | 场景 |
| --- | --- | --- |
| 200 | 0 | 成功 |
| 400 | 40001 | 参数非法 |
| 400 | 40002 | 账号或密码错误 |
| 400 | 40003 | 业务规则不通过（地址超 20 条、验证码错） |
| 401 | 40101 | 未登录、token 非法、token 过期 |
| 403 | 40301 | 无权限（如用户端 token 调管理端接口） |
| 403 | 40302 | 账号被禁用 |
| 404 | 40401 | 不存在或非本人资源 |
| 409 | 40901 | 学号或手机号已注册 |
| 409 | 40911 | 库存不足（谢的 Mock 草案，待朱统一核对） |
| 429 | 42901 | 请求过于频繁 |
| 500 | 50001 | 服务端错误 |

> ⚠️ **易错点（朱特别强调）**：登录失败必须用 `40002`，**不能用 `40101`**。否则全局 401 处理会把正在登录页的用户当成「会话过期」再踢一次，并清掉 token。

## 三、鉴权

| 项 | 结论 |
| --- | --- |
| 请求头 | `Authorization: Bearer <token>` |
| token | JWT，有效期 7 天（`expires_in: 604800`） |
| refresh token | **本期不做**，过期即重新登录 |
| 失效响应 | HTTP 401 + `code 40101`，前端不做细分 |
| 失效处理 | 清 token → `/login?redirect=<当前路径>` |
| 跨端 | 用户端 token 调管理端接口返回 403 + 40301，两端 token 不通用 |
| 路由守卫 | **只判断「有没有 token」**，不解析 JWT、不判断过期；过期交给后端 40101 判定，避免两端时钟不一致误拦截 |

## 四、字段口径（对齐 schema.sql，不再包一层）

| 项 | 结论 |
| --- | --- |
| 命名 | 全部 **snake_case**，前端不做驼峰映射：`student_no`、`price_cent`、`stock_quantity`、`is_default`、`created_at` |
| 金额 | 整数分。`price_cent` / `original_price_cent`，展示用 `(v/100).toFixed(2)` |
| 商品状态 | 只有 `ON_SALE` / `OFF_SALE`。**售罄不是状态**，看 `stock_quantity === 0`，不要新增 `SOLD_OUT` |
| id | JSON number（自增 BIGINT）。**不要用雪花 ID**，否则 JS 精度丢失 |
| 时间 | ISO 8601 带 `+08:00`，`new Date()` 在 iOS 上也能解析 |
| 分页 | `{ list, total, page, page_size }`，`page` 从 1 开始；`page_size` 上限 50 |
| 空值 | 数组空给 `[]`；可选字段空给 `null` 但**保留 key** |

## 五、朱提供的接口范围

### A 组：认证与用户（9 个）

| 接口 | 方法与路径 |
| --- | --- |
| 发送验证码 | `POST /api/v1/auth/sms-code` |
| 注册 | `POST /api/v1/auth/register` |
| 登录 | `POST /api/v1/auth/login` |
| 当前用户 | `GET /api/v1/users/me` |
| 地址列表 | `GET /api/v1/users/me/addresses` |
| 新增地址 | `POST /api/v1/users/me/addresses` |
| 编辑地址 | `PUT /api/v1/users/me/addresses/{id}` |
| 删除地址 | `DELETE /api/v1/users/me/addresses/{id}` |
| 设默认地址 | `PUT /api/v1/users/me/addresses/{id}/default` |

- 开发环境验证码固定 `123456`，不真发短信。
- 地址归属校验失败一律 `40401`，不暴露「存在但不属于你」。

### B 组：商品（3 个）

| 接口 | 方法与路径 |
| --- | --- |
| 分类列表 | `GET /api/v1/categories` |
| 商品列表 | `GET /api/v1/products`（分页 + 分类筛选 + 关键词） |
| 商品详情 | `GET /api/v1/products/{id}` |

### 本批未纳入、后续再补

修改资料、修改密码、学号认证、短信验证码登录、图形验证码、SKU 完整加购、价格区间筛选、评价数、收藏状态。

## 六、谢提供的交易口径

| 项 | 结论 |
| --- | --- |
| 订单状态 | 沿用 schema 五种：`PENDING_PAYMENT` 待支付 / `PENDING_SHIPMENT` 待发货 / `PENDING_RECEIPT` 待收货 / `COMPLETED` 已完成 / `CANCELLED` 已取消 |
| 「售后中」「已退款」 | **不是订单状态**。订单仍显示原状态，旁边另挂售后状态标签（如已完成 + 已退款） |
| 售后状态 | 未定稿。Mock 先用 `PENDING` 待审核 / `REJECTED` 已驳回 / `REFUNDED` 已退款 |
| 库存扣减时点 | **提交订单时扣减**，模拟支付不再扣 |
| 库存预校验 | 加购、改数量可提前提示；提交订单时**必须再校验一次**（结算期间库存可能变化） |
| 库存不足响应 | HTTP `409` + 业务码 `40911`（Mock 草案） |
| 应付金额 | **由后端计算**：前端提交选中的购物车条目 ID + 收货地址 ID，展示后端返回的金额（单位：分） |

## 七、⚠️ 与饶的契约 v0.2 的冲突（需要同步）

朱已说明他会同步饶的文档，但下列 4 处在他同步前仍可能被误用，开发时以**本文第四、五节**为准：

| # | 项 | 饶的 v0.2 | 朱/谢的口径（以此为准） |
| --- | --- | --- | --- |
| 1 | 分页结构 | `{ page, pageSize, total, pages, list }` | `{ list, total, page, page_size }`（**无 `pages`，`pageSize` 改 `page_size`**） |
| 2 | 成功状态码 | 查询 `200`、创建 `201` | 统一 `200` |
| 3 | 时间格式 | `yyyy-MM-dd HH:mm:ss` | ISO 8601 带 `+08:00` |
| 4 | 金额字段 | — | 谢口头用 `totalAmountCent`（驼峰），与「全 snake_case」冲突 → 应为 `total_amount_cent`，**需谢确认** |

> 第 4 条是谢的回答里唯一与朱的字段规则矛盾的地方，建议直接问谢一句：「下单响应里的应付金额字段名是 `total_amount_cent` 吧？」
>
> **更新（2026-11-30，饶）**：main 上的 `review-message-api.md` 已是 v0.3，第 1～3 条已按本表口径定稿（`page_size`、统一 `200`、ISO 8601 `+08:00`），不再冲突。第 4 条仍待谢确认。

## 八、使用方式

以上所有取值集中实现在 `user-web/src/config/api.js`，拦截器逻辑在 `user-web/src/api/http.js`。定稿变更时只改这两处，**不在页面里散落硬编码**。
