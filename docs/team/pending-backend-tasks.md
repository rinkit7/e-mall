# 待交付后端任务（谢 / 饶）

| 项 | 内容 |
| --- | --- |
| 用途 | 谢、饶照本文实现；郭照本文验收。写完本文时主线为 `main ff5b3b7` |
| 背景 | 用户端 14 个页面已全部实现，认证 / 地址 / 商品 / 评价 / 购物车已对真实后端逐项验证通过；**订单、售后、消息仍走 Mock 降级**，无法真联调 |
| 范围 | 谢：订单 5 个 + 售后 3 个接口；饶：消息 2 个接口 + 种子数据补齐 + 建表脚本幂等 |
| 不在本文范围 | 物流 2 个接口（消费方是运营后台，张）、推荐位、优惠券 |

> **怎么用**：第 1、2 节是谢的任务，第 3、4 节是饶的任务，第 5 节是验收清单。字段名、路径、错误码请**照抄**——用户端已按这些写完，照抄则双方零返工；如认为某处不合理，请先在群里说定再改，并同步修改本文与契约文档。

---

## 0. 通用约定（已冻结，勿改）

| 项 | 约定 |
| --- | --- |
| 基础路径 | `/api/v1` |
| 响应包 | `{ "code": 0, "message": "ok", "data": ... }`，成功 `code=0` 且 HTTP 200 |
| 认证 | `Authorization: Bearer <JWT>`，缺失或失效返回 `401 / 40101` |
| 字段命名 | **snake_case**，例如 `total_amount_cent`，不要 `totalAmountCent` |
| 金额 | 整数分（cent） |
| 时间 | ISO 8601 带时区，例如 `2026-11-30T19:20:00+08:00` |
| 分页 | 入参 `page`（从 1 开始）、`page_size`；出参 `{ page, page_size, total, list }` |
| 数据隔离 | 列表只返回当前登录用户自己的数据；访问他人资源一律 `404 / 40401`（不要用 403，避免泄露存在性） |

**错误码**

| HTTP / 业务码 | 使用场景 |
| --- | --- |
| `400 / 40001` | 缺字段、格式错误、取值非法（含分页参数、状态白名单外取值） |
| `400 / 40003` | 业务规则不通过：库存不足、商品下架、状态不允许、重复申请 |
| `401 / 40101` | 未登录、凭证无效或过期 |
| `404 / 40401` | 资源不存在，或不属于当前用户 |
| `500 / 50001` | 服务端异常 |

---

## 1. 谢：订单 5 个接口

| # | 方法 | 路径 | 说明 |
| --- | --- | --- | --- |
| O1 | POST | `/api/v1/orders` | 创建订单 |
| O2 | GET | `/api/v1/orders` | 订单列表（分页、可按状态筛选） |
| O3 | GET | `/api/v1/orders/{id}` | 订单详情 |
| O4 | POST | `/api/v1/orders/{id}/cancel` | 取消订单 |
| O5 | POST | `/api/v1/orders/{id}/pay` | 模拟支付 |

> `POST /api/v1/orders/{id}/receive`（确认收货）用户端也在调用，算在 O5 同一批交付，共 **6 个**动作。

### O1 `POST /api/v1/orders` 创建订单

**入参**（只接受这两个字段，**金额前端不传**）

```json
{ "cart_item_ids": [12, 13], "address_id": 3 }
```

**业务规则（按此顺序校验）**

1. `cart_item_ids` 非空、去重、必须全部属于当前用户且真实存在 → 否则 `40001`（空）/ `40401`（不属于本人）
2. `address_id` 必须属于当前用户 → 否则 `40001`，文案「请选择收货地址」
3. 逐条校验商品：商品存在、`status='ON_SALE'`、`quantity <= stock_quantity`
   - 下架 → `40003`，文案「「商品名」已下架」
   - 库存不足 → `40003`，文案「「商品名」库存不足」（与购物车接口保持同一句式）
4. 金额 = Σ(`product.price_cent` × `quantity`)，**按下单时的价格做快照**，前端传的金额一概不信
5. 生成 `order_no`：`EM` + 下单日期（`yyyyMMdd`）+ 16 位随机十六进制字符（订单号总长 26 字符），由 `uk_order_no` 兜底。前端直接展示。
6. 写 `orders`（收货人 / 电话 / `address_line` 从地址表**快照**过来，不存地址 id）与 `sales_order_item`（写 `sku_id`、`product_name`、`product_cover_url`、`unit_price_cent` 快照）
7. **扣库存**（默认口径，见 §1.7）：原子扣减，影响行数为 0 即视为库存不足
   ```sql
   UPDATE product SET stock_quantity = stock_quantity - #{qty}
    WHERE id = #{productId} AND stock_quantity >= #{qty}
   ```
   同时写 `stock_log`（`order_no` + `product_id` + `type='DEDUCT'`，表上有唯一键，天然幂等）
8. 删除已下单的 `cart_item` 记录
9. 以上全部在**同一事务**内

**出参** `data` 为 §1.6 的订单对象（含 `items`）。新订单状态为 `PENDING_PAYMENT`，`items[].reviewed` 为 `false`，售后、物流和后续状态时间字段为 `null`。

联调：取本人购物车及地址 ID 调用本接口。核对金额、商品及收货快照、库存流水和未选条目。再将库存调低，确认响应为 `40003` 且保留购物车条目。重复提交已结算的条目返回 `40401`，不产生第二笔订单。

### O2 `GET /api/v1/orders?status=&page=&page_size=`

- `status` 可选，白名单：`PENDING_PAYMENT` / `PENDING_SHIPMENT` / `PENDING_RECEIPT` / `COMPLETED` / `CANCELLED`；白名单外建议 `40001`
- 只返回当前用户的订单，按 `created_at` 倒序
- **列表也要返回 `items`**（订单列表页要用缩略图、商品名和「评价」入口）。若要为性能改成只在详情返回 `items`，请先通知郭，前端需要改

### O3 `GET /api/v1/orders/{id}`

- 非本人或不存在 → `40401`
- 返回 §1.6 完整对象
- **`items[].reviewed` 必须有**：`LEFT JOIN product_review ON pr.order_item_id = i.id`，有记录为 `true`。前端靠它决定是否显示「评价」按钮

### O4 `POST /api/v1/orders/{id}/cancel`

- 仅 `PENDING_PAYMENT` 可取消，其他状态 → `40003`，文案「只有待支付订单可以取消」
- 已 `CANCELLED` 再调 → **幂等**，返回 200 与当前状态（不报错）
- 取消时按 §1.7 的口径回滚库存，写 `stock_log`（`type='RELEASE'`）

### O5 `POST /api/v1/orders/{id}/pay`

- 仅 `PENDING_PAYMENT` → `PENDING_SHIPMENT`，写 `paid_at`
- 已是 `PENDING_SHIPMENT` 重复调用 → **幂等**，200 返回当前状态
- 其他状态 → `40003`，文案「当前订单状态不可支付」

### O6 `POST /api/v1/orders/{id}/receive`

- 仅 `PENDING_RECEIPT` → `COMPLETED`，写 `received_at`
- 已 `COMPLETED` → **幂等**，200 返回当前状态
- 其他状态 → `40003`

> 发货（`PENDING_SHIPMENT` → `PENDING_RECEIPT`）是**运营后台**的动作，由张在 `admin-web` 侧调用后端接口，用户端没有入口。用户端目前有一个「模拟发货（演示）」按钮，只在 `VITE_USE_MOCK=true` 时可用，真实链路下会被直接拒绝。**这意味着：`PENDING_SHIPMENT` 之后的用户端流程要等后台发货接口可用才能完整演示。**

### 1.6 订单对象字段（严格按此返回）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | number | 订单 id |
| `order_no` | string | 订单号 |
| `status` | string | 五状态之一 |
| `total_amount_cent` | number | 应付金额（分） |
| `recipient_name` | string | 收货人快照 |
| `recipient_phone` | string | 电话快照 |
| `address_line` | string | 完整地址快照（服务端拼好） |
| `carrier_name` | string \| null | 承运方，发货前为 null |
| `tracking_no` | string \| null | 运单号，发货前为 null |
| `created_at` | string | 下单时间，ISO 8601，带 `+08:00` 偏移 |
| `paid_at` | string \| null | 支付时间 |
| `shipped_at` | string \| null | 发货时间 |
| `received_at` | string \| null | 收货时间 |
| `items` | array | 见下 |
| `after_sale` | object \| null | 该订单的售后单，没有则 `null` |

`items[]`

| 字段 | 说明 |
| --- | --- |
| `id` | **订单明细 id**（不是商品 id）。前端提交评价用的是这个 |
| `product_id` | 商品 id |
| `sku_id` | 首版按商品维度下单，固定为 `null` |
| `product_name` | 下单时名称快照 |
| `product_cover_url` | 下单时封面快照，可空 |
| `unit_price_cent` | 下单时单价（分） |
| `quantity` | 数量 |
| `reviewed` | 布尔，该明细是否已评价 |

`after_sale`（无售后时为 `null`）

| 字段 | 说明 |
| --- | --- |
| `id` | 售后单 id |
| `order_id` | 订单 id |
| `status` | 售后状态，见 §2.4 |
| `reason` | 申请理由 |
| `refunded_amount_cent` | 实退金额，可空 |
| `created_at` | 申请时间 |
| `resolved_at` | 处理完成时间，可空 |

### 1.7 需要谢拍板的 3 个口径

请在 §8「待确认回填」里写结论，郭按结论对齐前端与文档：

| # | 待定 | 本文默认口径 | 若你改成别的 |
| --- | --- | --- | --- |
| 1 | 库存扣减在下单还是支付 | **下单即扣**，取消时回滚 | 若改为支付时扣，取消时不需要回滚，且要防超卖检查开销；请明确告知 |
| 2 | 订单号生成规则 | `EM + yyyyMMdd + 4 位序号` | 只影响展示，前端不解析 `order_no` |
| 3 | 售后是否支持部分金额 / 部分商品 | **一期整单**，`after_sale_request` 只关联 `order_id` | 若要按明细申请，需要加 `order_item_id` 列 + 迁移脚本，前端售后页要改 |

---

## 2. 谢：售后 3 个接口

| # | 方法 | 路径 | 说明 |
| --- | --- | --- | --- |
| A1 | POST | `/api/v1/after-sales` | 提交售后申请 |
| A2 | GET | `/api/v1/after-sales` | 我的售后列表（分页） |
| A3 | GET | `/api/v1/after-sales/{id}` | 售后详情（可选，前端暂未调用） |

> ⚠️ 路径是 **`after-sales`（复数、连字符）**，不是 `after-sale`。前端 `src/api/order.js` 已按此写死。

### A1 `POST /api/v1/after-sales`

**入参**

```json
{ "order_id": 3, "reason": "商品有破损" }
```

**规则**

1. `reason` 去空格后长度 1–500 → 否则 `40001`，文案「请填写售后理由」
2. 订单必须存在且属于当前用户 → 否则 `40401`
3. 订单状态限制：本文默认**仅 `COMPLETED` 可申请**（建议，理由：未收货不该售后）；若你要求 `PENDING_RECEIPT` 也可申请，请回填
4. 同一订单只能有一条售后单 → 已有则 `40003`，文案「该订单已有售后申请」
5. 出参为 §1.6 的 `after_sale` 对象，`status` 初始 `PENDING`

### A2 `GET /api/v1/after-sales?page=&page_size=`

- 只返回「本人订单」的售后单（按 `order_id` 关联 `orders.user_id` 过滤）
- **必须带 `order_no`**：售后列表页要显示订单号，`after_sale_request` 表里没有这个字段，需 JOIN `orders`
- 按 `created_at` 倒序
- 响应 `{ page, page_size, total, list }`

### 2.4 售后状态枚举（必须定稿）

前端 `src/config/api.js` 现在只有三个：

```js
AFTER_SALE_STATUS = { PENDING, REJECTED, REFUNDED }
// 待审核 / 已驳回 / 已退款
```

`schema.sql` 里 `after_sale_request.status` 是 `VARCHAR(24)` 且**没有 CHECK 约束**，所以：

- 若你沿用 `PENDING / REJECTED / REFUNDED` → 前端不用改
- 若你要加 `APPROVED`（已通过待退款）或 `CANCELLED`（用户撤销）→ **请在群里说一声**，郭要加文案映射，否则页面会显示原始英文
- 定稿后请同步写进 `docs/database/design.md`，并在 `schema.sql` 补 CHECK

---

## 3. 饶：站内消息 2 个接口（契约已有，缺实现）

契约见 [`docs/api/review-message-api.md`](../api/review-message-api.md) §4.3 / §4.4，已定稿。**仓库里目前零实现，远程也没有 `feat/message/read-status` 分支**（13 个分支全查过）。

表 `user_message` 已建好，字段够用：`recipient_user_id` / `order_id` / `title` / `content` / `created_at` / `read_at`。

### M1 `GET /api/v1/messages?read_state=&page=&page_size=`

| 项 | 要求 |
| --- | --- |
| `read_state` | `all`（默认）\| `unread` \| `read`；其他值 → `40001` |
| 过滤 | `recipient_user_id = 当前用户`；`unread` → `read_at IS NULL`；`read` → `read_at IS NOT NULL` |
| 排序 | `created_at` 倒序 |
| 响应 | `{ page, page_size, total, list }` |

`list[]` 字段（**必须**）：

| 字段 | 说明 |
| --- | --- |
| `message_id` | 消息 id（不是 `id`） |
| `title` | 标题 |
| `content` | 正文 |
| `order_id` | 关联订单，可空 |
| `read` | 布尔，等价于 `read_at != null` |
| `read_at` | 可空 |
| `created_at` | 创建时间 |

> **未读数不要另开接口**。契约 §4.3 已定：用 `GET /messages?read_state=unread&page=1&page_size=1` 的 `total`。前端 `fetchUnreadCount()` 就是这么调的。

### M2 `POST /api/v1/messages/{id}/read`

- 消息不存在或接收人不是当前用户 → `40401`（不要返回 403）
- **幂等**：已读再调不刷新 `read_at`，直接返回原值
- 出参：`{ "message_id": 1, "read": true, "read_at": "..." }`

### 3.3 消息在什么时机产生（契约里的【联调项】）

一期建议只做两种，且**由订单侧调用**（需要你和谢约定调用点，建议做成 `OrderMessageService`，在支付、发货两个动作后各写一条）：

| 触发 | 标题 | 正文建议 | 关联 |
| --- | --- | --- | --- |
| 支付成功 | 订单已支付 | 订单 `{order_no}` 支付成功，等待发货 | `order_id` |
| 发货 | 订单已发货 | 订单 `{order_no}` 已发货，承运方 `{carrier_name}`，运单号 `{tracking_no}` | `order_id` |
| 售后处理（可选） | 售后已处理 | 售后申请 `{status}` | `order_id` |

若一期不做自动产生，至少请把 `seed.sql` 里的 4 条消息保留，让列表页有数据可看。

---

## 4. 饶：种子数据与脚本（不补，真实环境演示不了）

### 4.1 `seed.sql` 补二级分类

现状：`product_category` 只有两条一级分类（`parent_id=0`），所以**分类页的两级标签行在真实环境永远不出现**（前端已实现两级树，Mock 里造了「笔类 / 本册」）。

请补：

```sql
-- 建议 id 用 11、12，parent_id 指向「文具用品」(1)
INSERT INTO product_category (id, name, parent_id, icon_url, sort, status) VALUES
  (11, '笔类', 1, NULL, 1, 1),
  (12, '本册', 1, NULL, 2, 1);
```

并把商品 1（中性笔）的 `category_id` 改为 11、商品 2（笔记本）改为 12。前端一级分类查询会把子分类商品一并返回（依赖后端按 `parent_id` 展开），这点请与朱确认取数逻辑。

### 4.2 `seed.sql` 补「已完成且未评价」订单

现状：`seed.sql` 只有 2 条订单，且没有「已完成」状态的，导致**评价功能在真实环境没有正例可提交**（前端只能用一条演示订单兜着）。

请补一条：用户 1、状态 `COMPLETED`、含 2 条 `sales_order_item`（不同商品）、`paid_at` / `shipped_at` / `received_at` 都有值、**且 `product_review` 里没有对应记录**。

### 4.3 `schema.sql` 加幂等

当前脚本重复导入必报「表已存在」。建议在文件开头统一加：

```sql
DROP TABLE IF EXISTS product_review, user_message, after_sale_request,
  stock_log, sales_order_item, orders, cart_item, product_image,
  product, product_category, user_address, user_account, sys_config;
```

（顺序按外键依赖倒序，`product` 须先于 `product_category` 删除；若开了 `FOREIGN_KEY_CHECKS`，也可先 `SET FOREIGN_KEY_CHECKS=0` 再建表后恢复。）

### 4.4 消息演示数据

`seed.sql` 目前有 4 条消息（2 条未读 / 2 条已读）。前端消息页三态（全部 / 未读 / 已读）都依赖它，**请保留**，不要清空。

---

## 5. 验收清单（郭按此逐项验）

**谢**

- [ ] `mvn -DskipTests package` 通过，`mysql,dev` profile 能起服务
- [ ] O1–O6 + A1–A3 全部 200 且 `code=0`
- [ ] 下单后：`cart_item` 对应行被删除、`product.stock_quantity` 正确减少、`stock_log` 有 `DEDUCT` 记录
- [ ] 取消订单后库存回滚、`stock_log` 有 `RELEASE`
- [ ] 两个用户交叉：订单列表互不可见；`GET/POST` 他人订单返回 `40401`
- [ ] 错误码：库存不足 `40003`、数量 0 `40001`、未登录 `40101`、状态不允许 `40003`
- [ ] 订单列表与详情都返回 `items`，`items[].reviewed` 与 `product_review` 一致
- [ ] 订单、售后契约文档已提交 `docs/api/`（新建 `user-web-order.md`、`user-web-aftersale.md` 或合并为一份）

**饶**

- [x] M1 三种 `read_state` 过滤正确，`total` 与列表长度一致
- [x] M2 幂等：连续两次调用 `read_at` 不变
- [x] 他人消息 M2 返回 `40401`
- [x] 未读数与 `read_state=unread` 的 `total` 一致
- [x] `seed.sql` 补完后：分类页出现二级标签、评价可用真实订单提交成功
- [x] `schema.sql` 可重复导入不报错
- [x] `review-message-api.md` 的状态行改为「已实现」

---

## 6. 完成后怎么交接

1. 在 §8 打勾，写上 PR 号与合并后的 `main` 提交号
2. 在群里说一声「订单 / 售后 / 消息已合 main」
3. 郭收到后执行：合并 main → 关掉对应模块的 Mock 降级（`VITE_USE_MOCK=false` 复验）→ 把 `api/order.js` 里临时移除的 `NOT_FOUND` 加回 `keepCodes` → 补自测记录 → 建 PR

---

## 7. 附：前端已实现的调用点（改接口前请先看这里）

| 前端位置 | 调用 | 依赖的关键字段 |
| --- | --- | --- |
| `src/views/CheckoutView.vue` | `createOrder({ cart_item_ids, address_id })` | 返回 `id`（用于跳详情） |
| `src/views/OrderListView.vue` | `fetchOrders({ status, page, page_size })` | `items[].product_cover_url` / `reviewed` |
| `src/views/OrderDetailView.vue` | `fetchOrderDetail(id)`、`cancelOrder`、`payOrder`、`confirmReceipt` | `items[].reviewed`、`after_sale`、`carrier_name`、`tracking_no` |
| `src/views/AfterSaleView.vue` | `createAfterSale({ order_id, reason })`、`fetchAfterSales()` | 列表项需 `order_no`、`status`、`refunded_amount_cent` |
| `src/views/MessageView.vue` | `listMessages({ read_state, page, page_size })`、`markMessageRead(id)` | `message_id`、`read`、`read_at` |
| 顶部未读角标 | `GET /messages?read_state=unread&page=1&page_size=1` 的 `total` | `total` |

---

## 8. 待确认回填

| # | 事项 | 负责人 | 结论 | 日期 |
| --- | --- | --- | --- | --- |
| 1 | 库存扣减在下单还是支付 | 谢 | 下单时扣；未支付取消或超时时释放。释放由后续接口实现。 | 2026-11-30 |
| 2 | 订单号生成规则 | 谢 | `EM` + `yyyyMMdd` + 16 位随机十六进制字符（订单号总长 26 字符），数据库唯一约束兜底。 | 2026-11-30 |
| 3 | 售后是否整单 / 是否支持部分退款 | 谢 | 待填 | |
| 4 | 售后状态枚举是否加 `APPROVED` | 谢 | 待填 | |
| 5 | 订单可申请售后的状态范围 | 谢 | 待填 | |
| 6 | 消息由谁在什么时机写入 | 饶 / 谢 | 已提供 `OrderMessageService`（`notifyOrderPaid` / `notifyOrderShipped` / `notifyAfterSaleResolved`，同订单同标题自动幂等去重），供谢在订单/售后动作中注入调用；同时保留 `seed.sql` 4 条演示消息 | 2026-11-30 |
| 7 | 一级分类查询是否包含子分类商品 | 朱 / 饶 | 包含：`CategoryService.descendantIds()` 已递归展开后代分类，`/categories` 返回两级树；已补二级分类 11/12 并经真库验证 | 2026-11-30 |

## 9. 完成记录

| 任务 | 负责人 | 状态 | PR / 提交 | 日期 |
| --- | --- | --- | --- | --- |
| 用户端购物车后端 | 谢 | 已合入 `main` | [PR #10](https://github.com/rinkit7/e-mall/pull/10) / `b1120bd` | 2026-11-30 |
| 协助用户端对齐购物车响应与错误码 | 谢 | 修复已随前端合入 `main` | [PR #11](https://github.com/rinkit7/e-mall/pull/11) / `648c809` | 2026-11-30 |
| O1 创建订单 | 谢 | 已合入 `main` | [PR #14](https://github.com/rinkit7/e-mall/pull/14) / `3911d1f` | 2026-11-30 |
| 复核运营后台前端 | 谢 | 已发布复核意见，待修复复验 | [PR #16 评论](https://github.com/rinkit7/e-mall/pull/16#issuecomment-7280470783) | 2026-11-30 |
| O2–O6 订单列表、详情、取消、支付、确认收货 | 谢 | 待实现 | | |
| 售后 3 个接口 | 谢 | 未开始 | | |
| 消息 2 个接口 | 饶 | 已合入 `main` | [PR #15](https://github.com/rinkit7/e-mall/pull/15) / `21ed936` | 2026-11-30 |
| seed 补二级分类 | 饶 | 已合入 `main` | [PR #15](https://github.com/rinkit7/e-mall/pull/15) / `21ed936` | 2026-11-30 |
| seed 补已完成未评价订单 | 饶 | 已合入 `main` | [PR #15](https://github.com/rinkit7/e-mall/pull/15) / `21ed936` | 2026-11-30 |
| schema 幂等 | 饶 | 已合入 `main` | [PR #15](https://github.com/rinkit7/e-mall/pull/15) / `21ed936` | 2026-11-30 |

### 2026-11-30 谢的任务日志

- **技术对齐**：梳理谢负责的交易与履约范围，整理朱确认的 JWT 身份获取、统一响应、库存扣减与错误码，更新本地团队对齐草稿。对照课程任务书整理个人报告和答辩所需的模块设计、实现与运行证据。
- **购物车**：交付列表、加购、改数量和删除四个接口及[契约](../api/user-web-cart.md)。在独立 MySQL 验证重复加购累加、库存不足回滚、下架商品拒绝和用户数据隔离。
- **协助前端联调**：统一读取购物车数组和 `cart_item_id`，改数量成功后更新对应条目，删除成功后移除对应条目，保留后端库存不足业务码 `40003` 及提示。Vite 构建和接口适配检查通过。
- **创建订单 O1**：实现 `POST /api/v1/orders`。按当前价格在后端算价，校验购物车和地址归属，保存商品与收货快照，在同一事务内扣库存、记库存流水并清理已结算条目。33 项 Maven 测试通过。独立 MySQL 验证正常下单、并发库存不足时全量回滚及重复提交不产生第二笔订单。按复核意见补齐 PR 正文和自测证据，注明订单时间保留 `+08:00`、首版 `sku_id` 为 `null`，订单号缩短为 26 字符。
- **后台前端复核**：验证 PR #16 依赖安装和 Vite 生产构建，发布商品编辑、库存、系统配置、看板四条意见。浏览器与真实后端的端到端验证待修复后进行。

下一步是 O2–O6 和售后接口。郭可先验证用户端结算页的 O1 请求和响应，真实下单后的订单详情、支付和确认收货仍依赖后续接口。

## 10. 变更记录

| 版本 | 日期 | 作者 | 说明 |
| --- | --- | --- | --- |
| v1.0 | 2026-11-30 | 郭 | 首版：按用户端已实现的字段口径反向编写，作为谢 / 饶的交付依据 |
| v1.1 | 2026-11-30 | 谢 | 更新谢的任务日志，并核对 PR #15 的团队交付状态。 |
