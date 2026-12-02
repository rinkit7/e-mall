# 评价与站内消息

公共约定见 [API v1](README.md)。

## 1. 接口清单

本模块四个接口均已实现：

| 方法与路径 | 访问权限 |
| --- | --- |
| `POST /api/v1/order-items/{order_item_id}/review` | 登录用户，仅限本人订单明细 |
| `GET /api/v1/products/{product_id}/reviews` | 公开只读 |
| `GET /api/v1/messages` | 登录用户，仅限本人接收的消息 |
| `POST /api/v1/messages/{message_id}/read` | 登录用户，仅限本人接收的消息 |

## 2. 分页规则

两个列表接口均遵循公共分页结构。`page < 1` 或 `page_size` 不在 `1`–`50` 范围内时返回 `40001`；页码超出总页数时 `list` 返回 `[]`，`total` 统计当前筛选条件下的记录总数。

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

## 5. 管理端消息能力（需求待确认，不是契约）

运营后台的「消息管理」页（`/message`）当前是占位页：提示可见、查询与「发送通知」按钮禁用，页面不发起请求。按[协作指南](../../AGENTS.md#模块边界与接口)「评价与消息：饶负责后端，郭、张确认各自页面需要的数据及操作」，本节记录后台侧需要的数据与操作，供后端排期。

**方法、路径与返回结构均未确定**。确认后由本模块的接口维护人补入第 1、4 节，本节删除或改为指向契约的链接；在此之前前端不得按本节猜测的字段发请求。

### 5.1 列表需要的数据

| 字段 | 说明 |
| --- | --- |
| `message_id`、`title`、`content` | 与 4.3 同名；长度上限按 `user_message` 表为标题 128、正文 500 字符 |
| `recipient` | 页面按「标题 / 接收人」搜索，展示需要用户名或显示名之一。`student_no` 允许为空，不宜作为唯一标识 |
| `order_id` | 可为 `null`，与 4.3 一致 |
| `read`、`read_at`、`created_at` | `read` 由 `read_at` 是否非空派生，与 4.3 一致 |

筛选：关键词（标题或接收人）、已读状态（沿用 `all`、`unread`、`read`，非法值返回 `40001`）。按时间区间筛查是后台的期望项，是否纳入首版待定。

分页沿用[第 2 节](#2-分页规则)，按创建时间与主键倒序。首版后台列表计入后，第 2 节「两个列表接口」的表述需同步改为三处。

鉴权：要求 `ADMIN` 角色。未登录 `40101`，角色不符 `40301`，分页或已读状态非法 `40001`。

### 5.2 发送通知：实现前必须先定的三个口径

页面已预留「发送通知」入口，但后端**没有管理端发送接口**：`user_message` 的写入只发生在订单与售后流程内部（`OrderMessageService` 的支付、发货、售后结果三类通知）。以下三条不确认就无法实现：

1. **接收范围**：全体用户、指定用户（按 `user_id` 还是学号）、还是指定订单的用户。
2. **与订单通知去重的关系**：支付与发货通知按「接收人 + 订单 + 标题」去重（第 3 节）。后台消息若复用相同标题并带上 `order_id`，会被当成重复通知吞掉；需明确后台消息不进入该去重键，或约定后台消息的 `order_id` 恒为空。
3. **落库与审计**：是否只写 `user_message`。当前表没有发送人与发送批次字段，若需要追溯，要先补字段与迁移。

### 5.3 已读标记

后台是否需要代客标记已读，首版未提出。若需要，幂等口径应与 4.4 一致：重复调用保留首次 `read_at`，消息不存在返回 `40401`。
