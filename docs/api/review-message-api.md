# 评价与站内消息

公共约定见 [API v1](README.md)。

## 1. 接口

四个接口均已实现。

| 方法与路径 | 权限 |
| --- | --- |
| `POST /api/v1/order-items/{order_item_id}/review` | 登录，仅本人订单明细 |
| `GET /api/v1/products/{product_id}/reviews` | 公开只读 |
| `GET /api/v1/messages` | 登录，仅本人收到的消息 |
| `POST /api/v1/messages/{message_id}/read` | 登录，仅本人收到的消息 |

## 2. 分页

两个列表接口均采用公共分页字段。`page < 1` 或 `page_size` 不在 1–50 时返回 `40001`，超页时返回空列表。`total` 统计筛选后的记录。

## 3. 联调

验收使用 [集成测试夹具](../testing/integration-test-cases.md#数据基线) 和用户 JWT。本地开发或测试环境可显式开启 `emall.auth.mock.enabled=true`，用 `X-Mock-User-Id` 测试评价与消息接口。应用需同时启用 `mysql` 和 `dev` 或 `test` profile。

[OrderMessageService](../../backend/src/main/java/com/emall/message/service/OrderMessageService.java) 提供支付、发货和售后处理的通知写入方法，调用点随交易动作交付。并发场景下的事件去重需在接入时验证。

## 4. 接口定义

### 4.1 提交评价

请求示例为 `{"rating":5,"content":"包装完好，取货方便。"}`。评分为 1–5 的整数，正文须为非空白文本，长度 1–500 字符，非法值返回 `40001`。

`order_item_id` 为订单明细 ID。按下列顺序检查，命中即返回。

| 场景 | 业务码 |
| --- | --- |
| 1. 缺少有效凭证 | `40101` |
| 2. 评分、正文或请求格式无效 | `40001` |
| 3. 明细不存在或不属于当前用户 | `40401` |
| 4. 订单状态不为 `COMPLETED` | `40003` |
| 5. 明细已有评价 | `40003` |

并发重复提交由评价唯一键兜底。

成功 `data` 包含 `review_id`、`order_item_id`、`order_id`、`order_no`、`product_id`、`product_name`、`author_user_id`、`author_display_name`、`rating`、`content`、`created_at`。订单与商品展示字段来自下单快照，提交评价后订单状态保持原值。

### 4.2 查询商品评价

可选参数 `rating` 为 1–5 的整数，只影响 `list` 和 `total`。列表按创建时间、ID 倒序。每条包含 `review_id`、`product_id`、`rating`、`content`、`author_display_name`、`created_at`。

`data.summary` 统计该商品全部评价，包含 `average_rating`（四舍五入到一位小数）和 `review_count`。无评价时均分为 `null`、评价数为 `0`。商品不存在时返回 `40401`，下架商品仍可查询评价。

### 4.3 查询站内消息

`read_state` 可选 `all`、`unread`、`read`，默认 `all`，非法值返回 `40001`。按创建时间、ID 倒序分页，`list` 元素示例如下。

```json
{
  "message_id": 1,
  "title": "订单已创建",
  "content": "订单已提交，请尽快完成支付。",
  "order_id": 1,
  "read": false,
  "read_at": null,
  "created_at": "2026-11-20T10:00:00+08:00"
}
```

`order_id` 可空，`read` 由 `read_at` 是否为空派生。未读总数取 `GET /api/v1/messages?read_state=unread&page=1&page_size=1` 返回的 `total`。

### 4.4 标记消息已读

请求体可以为空或为 `{}`。成功 `data` 包含 `message_id`、`read: true` 和 `read_at`。重复调用返回同一首次已读时间，保留消息创建时间。消息不存在或不属于当前用户时返回 `40401`。
