# 评价与站内消息

公共约定见 [API v1](README.md)。

## 1. 接口清单

本模块接口如下。

| 方法与路径 | 访问权限 |
| --- | --- |
| `POST /api/v1/order-items/{order_item_id}/review` | 登录用户，仅限本人订单明细 |
| `GET /api/v1/products/{product_id}/reviews` | 公开只读 |
| `GET /api/v1/messages` | 登录用户，仅限本人接收的消息 |
| `POST /api/v1/messages/{message_id}/read` | 登录用户，仅限本人接收的消息 |
| `GET /api/v1/admin/messages` | 管理员，分页查询站内消息 |
| `POST /api/v1/admin/messages` | 管理员，向指定用户发送站内通知 |

## 2. 分页规则

评价列表、用户端消息列表和管理端消息列表均遵循公共分页结构。`page < 1` 或 `page_size` 不在 `1`–`50` 范围内时返回 `40001`；页码超出总页数时 `list` 返回 `[]`，`total` 统计当前筛选条件下的记录总数。

## 3. 联调与事件通知

集成验收基于 [集成测试夹具](../testing/integration-test-cases.md#数据基线) 与用户端 Bearer JWT。在 `mysql,dev` 或 `mysql,test` 环境下，可显式配置 `emall.auth.mock.enabled=true` 并通过请求头 `X-Mock-User-Id` 进行模块级自测。

[OrderMessageService](../../backend/src/main/java/com/emall/message/service/OrderMessageService.java) 按接收人、订单和标题对通知去重。首次支付调用 `notifyOrderPaid`，在状态与销量变更的同一事务内通知订单用户。首次后台发货调用 `notifyOrderShipped`，在状态与物流信息变更的同一事务内向订单用户发送「订单已发货」，正文包含订单号、承运方和运单号。两项操作均以订单行锁防止并发重复通知。

首次驳回或模拟退款时，`AfterSaleService.resolve` 调用 `notifyAfterSaleResolved`，向原下单用户发送「售后已处理」，正文显示「售后申请 已驳回」或「售后申请 已退款」。每个订单仅有一条售后申请。审核持有该申请的行锁，通知沿用接收人、订单与标题组合去重。通知写入与[售后审核](../backend/trade-conventions.md#售后审核与模拟退款)同事务提交。

## 4. 接口定义

### 4.1 提交评价

`POST /api/v1/order-items/{order_item_id}/review`，路径参数 `order_item_id` 为订单明细主键。请求示例为 `{"rating":5,"content":"包装完好，取货方便。"}`，其中 `rating` 为 `1`–`5` 的整数，`content` 为长度 `1`–`500` 字符的非空白字符串。

服务端按以下顺序依次校验，命中即返回对应错误码：

| 顺序 | 校验场景 | 业务码 |
| --- | --- | --- |
| 1 | 缺少有效登录凭证 | `40101` |
| 2 | 请求体缺失、格式错误，或 `rating`、`content` 不满足约束 | `40001` |
| 3 | 订单明细不存在，或所属订单不属于当前用户 | `40401` |
| 4 | 所属订单状态不为 `COMPLETED` | `40003` |
| 5 | 该订单明细已存在评价（并发重复提交由唯一索引 `uk_review_order_item` 拦截） | `40003` |

成功响应 `data` 包含 `review_id`、`order_item_id`、`order_id`、`order_no`、`product_id`、`product_name`、`author_user_id`、`author_display_name`、`rating`、`content`、`created_at`。订单与商品展示字段取自下单快照，提交评价不改变订单状态。

### 4.2 查询商品评价

`GET /api/v1/products/{product_id}/reviews` 支持可选参数 `rating`（`1`–`5` 的整数，仅作用于 `list` 与 `total`）。列表按创建时间与主键倒序排列，单条记录包含 `review_id`、`product_id`、`rating`、`content`、`author_display_name`、`created_at`。

`data.summary` 始终按该商品全部评价汇总，包含 `average_rating`（四舍五入保留一位小数）与 `review_count`；无评价时 `average_rating` 为 `null`、`review_count` 为 `0`。目标商品不存在返回 `40401`；已下架商品仍可正常查询评价。

### 4.3 查询站内消息

`GET /api/v1/messages` 支持可选参数 `read_state`（取值 `all`、`unread`、`read`，默认 `all`，非法值返回 `40001`）。列表按创建时间与主键倒序分页返回，单条元素示例如下：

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

`order_id` 可为 `null`，`read` 由 `read_at` 是否非空派生。未读消息角标直接读取 `GET /api/v1/messages?read_state=unread&page=1&page_size=1` 的 `total`，不单独设置统计接口。

### 4.4 标记消息已读

`POST /api/v1/messages/{message_id}/read` 允许空请求体或 `{}`。成功响应 `data` 包含 `message_id`、`read: true` 与 `read_at`。重复调用保持幂等，返回首次标记的 `read_at` 且不修改 `created_at`。消息不存在或接收人非当前用户统一返回 `40401`。

## 5. 管理端消息

两个接口均要求已启用的 `ADMIN` 角色 Bearer JWT。未登录或凭证无效返回 `401 / 40101`，角色不符返回 `403 / 40301`，管理员账号停用返回 `403 / 40302`。

### 5.1 查询站内消息

使用 `GET /api/v1/admin/messages` 查询定向通知与订单事件消息。支持组合使用以下筛选参数。

| 参数 | 说明 |
| --- | --- |
| `keyword` | 可选。去掉首尾空白后，按标题、接收人当前显示名或登录名做字面子串匹配，接收人 ID 支持精确匹配。上限 128 字符，空白等同未填。 |
| `read_state` | `all`（默认）、`unread`、`read`。 |
| `page`、`page_size` | 默认 1、10，页大小范围 1–50。 |

分页与已读状态非法、关键词过长均返回 `400 / 40001`。结果按 `created_at` 和 `message_id` 倒序排列。列表元素中的 `recipient` 是用户当前显示名。用户在收件箱标记后，后台按同一个 `read_at` 展示与筛选。

例如，按关键词「校园」查询未读通知，可调用 `GET /api/v1/admin/messages?keyword=%E6%A0%A1%E5%9B%AD&read_state=unread`。成功响应示例见下方。

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "page": 1,
    "page_size": 10,
    "total": 1,
    "list": [{
      "message_id": 5,
      "recipient_user_id": 1,
      "recipient": "小明",
      "title": "校园取货提醒",
      "content": "本周取货时间调整为 17:00。",
      "order_id": null,
      "read": false,
      "read_at": null,
      "created_at": "2026-12-02T17:00:00+08:00"
    }]
  }
}
```

### 5.2 向指定用户发送站内通知

使用 `POST /api/v1/admin/messages`，请求体为 `{"recipient_user_id":1,"title":"校园取货提醒","content":"本周取货时间调整为 17:00。"}`。

- `recipient_user_id` 为单个正整数，可用 [管理端用户列表](README.md#管理端接口)选择状态为 `ACTIVE` 的普通用户。
- `title`、`content` 必填，去掉首尾空白后分别为 1–128、1–500 字符。请求体仅接受这三个字段，缺失、类型非法或超限返回 `400 / 40001`。
- 接收人不存在、停用或角色不为 `USER` 时返回 `404 / 40401`。资格检查与写入由同一条 SQL 完成。
- 每个成功请求都写入一条独立的未读消息，接收者可从现有用户端消息接口读到。`order_id` 为 `null`，同名订单通知仍按交易事件规则去重。站内通知使用现有 `user_message` 表，记录接收人和发送时间。

成功返回 HTTP 200，响应如下。

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "message_id": 5,
    "recipient_user_id": 1,
    "created_at": "2026-12-02T17:00:00+08:00"
  }
}
```

后台页面按此契约接入列表和定向发送。群发、按订单发送、发送人审计和代用户标记已读留待后续定范围。
