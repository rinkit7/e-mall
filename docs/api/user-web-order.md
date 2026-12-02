# 订单与售后

本模块用户端接口均需登录鉴权，按当前登录用户校验订单、购物车条目与售后记录归属。公共约定见 [API v1](README.md)。

## 创建订单（已实现）

`POST /api/v1/orders` 请求体示例如下：

```json
{"cart_item_ids":[1,2],"address_id":1}
```

`cart_item_ids` 为本人购物车条目正整数 ID 的非空数组（重复 ID 自动去重），`address_id` 为本人收货地址的正整数 ID。应付总额由服务端按商品当前单价与购买数量计算，忽略客户端金额。

服务端在同一事务内生成订单与明细快照、原子扣减可售库存并记录 `DEDUCT` 库存流水、移除已结算的购物车条目。订单号格式为 `EM` + `yyyyMMdd` + 16 位随机十六进制字符（共 26 字符）。

| HTTP / 业务码 | 触发场景 |
| --- | --- |
| `400 / 40001` | 缺少必填字段、条目数组为空、ID 格式非法，或收货地址不存在、不属于当前用户 |
| `400 / 40003` | 商品已下架、可售库存不足或订单总金额超出整数上限 |
| `404 / 40401` | 商品不存在，或购物车条目不存在、不属于当前用户（含重复提交已结算条目） |

成功响应返回下方订单对象。新建订单状态为 `PENDING_PAYMENT`，物流、支付、发货、收货时间及售后字段均为 `null`，明细 `reviewed` 为 `false`。

## 订单数据结构

| 字段 | 说明 |
| --- | --- |
| `id`、`order_no` | 订单主键与对外订单号 |
| `status` | 订单状态：`PENDING_PAYMENT`、`PENDING_SHIPMENT`、`PENDING_RECEIPT`、`COMPLETED`、`CANCELLED` |
| `total_amount_cent` | 服务端计算的应付金额（分） |
| `recipient_name`、`recipient_phone`、`address_line` | 下单时的收货信息快照 |
| `carrier_name`、`tracking_no` | 承运方与运单号，发货前为 `null` |
| `created_at` | 下单时间 |
| `payment_expires_at` | 支付截止时间，ISO 8601（`+08:00`）。新订单为 `created_at` 加 3 分钟。旧的已完结或已支付订单可能为 `null`。前端只在 `PENDING_PAYMENT` 时显示倒计时。 |
| `paid_at`、`shipped_at`、`received_at` | 支付、发货、确认收货时间，未发生时为 `null` |
| `items` | 订单明细数组，每项含明细 `id`（用于提交评价）、`product_id`、`sku_id`（首版为 `null`）、`product_name`、`product_cover_url`（可空）、`unit_price_cent`、`quantity`、`reviewed` |
| `after_sale` | 关联售后对象，无售后记录时为 `null` |

## 订单列表与详情（已实现）

| 方法与路径 | 参数与返回 |
| --- | --- |
| `GET /api/v1/orders` | 可省略 `status`、`page`、`page_size`。返回 `{list,total,page,page_size}`，每条均为完整订单对象。 |
| `GET /api/v1/orders/{id}` | `id` 为正整数。返回本人订单详情。 |

列表按 `created_at` 倒序，同一时间按订单 ID 倒序。状态省略或为空时不筛选。页码从 1 开始（默认 1），每页 1–50 条（默认 10）。超页时 `list` 为 `[]`，保留筛选后的 `total`。例如请求 `GET /api/v1/orders?status=COMPLETED&page=99&page_size=10`：

```json
{"code":0,"message":"ok","data":{"list":[],"total":1,"page":99,"page_size":10}}
```

明细以订单快照为准。存在对应评价时 `items[].reviewed` 为 `true`。首版每笔订单最多一条售后记录，无记录时 `after_sale` 为 `null`。迁移前的旧库如有多条申请，订单详情展示最近一条，升级时按[历史数据核查](../database/design.md#已有库升级)处理。

| HTTP / 业务码 | 触发场景 |
| --- | --- |
| `400 / 40001` | 状态不在白名单，或分页、订单 ID 无效 |
| `401 / 40101` | 缺少或无效的登录凭证 |
| `404 / 40401` | 订单不存在，或不属于当前用户（消息统一为「订单不存在」） |

详情响应示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": 2,
    "order_no": "EM202611210002",
    "status": "COMPLETED",
    "total_amount_cent": 899,
    "recipient_name": "小红",
    "recipient_phone": "13800000002",
    "address_line": "北区宿舍 3 栋 108",
    "carrier_name": "校园驿站",
    "tracking_no": "SD20261122000012",
    "created_at": "2026-11-21T12:00:00+08:00",
    "payment_expires_at": null,
    "paid_at": "2026-11-21T12:05:00+08:00",
    "shipped_at": "2026-11-22T09:30:00+08:00",
    "received_at": "2026-11-23T18:20:00+08:00",
    "items": [
      {
        "id": 3,
        "product_id": 2,
        "sku_id": null,
        "product_name": "B5 笔记本 3 本装",
        "product_cover_url": null,
        "unit_price_cent": 899,
        "quantity": 1,
        "reviewed": true
      }
    ],
    "after_sale": {
      "id": 1,
      "order_id": 2,
      "status": "PENDING",
      "reason": "笔记本有一本封面压痕,申请退款。",
      "refunded_amount_cent": null,
      "created_at": "2026-11-25T10:00:00+08:00",
      "resolved_at": null
    }
  }
}
```

## 取消订单、模拟支付与确认收货（已实现）

三个接口均无需请求体，`id` 为本人的订单 ID（正整数）。成功返回 HTTP 200、业务码 `0`，`data` 为与订单详情相同的完整订单对象。

| 方法与路径 | 业务规则 |
| --- | --- |
| `POST /api/v1/orders/{id}/cancel` | 仅 `PENDING_PAYMENT` 可转为 `CANCELLED`。已扣减的库存会回补并写 `RELEASE` 流水；已取消订单重试返回当前对象。 |
| `POST /api/v1/orders/{id}/pay` | 仅未到支付截止时间的 `PENDING_PAYMENT` 可转为 `PENDING_SHIPMENT`。到期返回 `40003`。成功后写入首次 `paid_at`、累加销量并写支付通知。已处于 `PENDING_SHIPMENT` 时重试返回当前对象。 |
| `POST /api/v1/orders/{id}/receive` | 仅 `PENDING_RECEIPT` 可转为 `COMPLETED`，同时写入 `received_at`。已完成订单重试返回当前对象，保留首次收货时间。 |

未登录返回 `40101`，非法 ID 返回 `40001`，订单不存在或属于其他用户均返回 `40401`。其余不允许操作的状态返回 `40003`。同一订单并发取消和支付时，只会有一种状态变更成功。各操作在事务内提交，包括相应的库存、销量和支付通知变更。

### 待支付订单三分钟自动关闭

创建、列表和详情响应都包含 `payment_expires_at`。前端以该时间渲染倒计时。到期后可停用支付按钮，并刷新原有列表或详情接口确认状态。服务器约每 5 秒扫描并关闭到期的待支付订单。到期与状态刷新的间隔内，支付接口仍会返回 `40003`。关闭后的状态为 `CANCELLED`，已扣库存只回补一次。

## 管理端订单查询与发货（已实现）

三个接口均要求 `ADMIN` 角色的 Bearer JWT。路径中的 `id` 为正整数订单主键，查询范围涵盖所有用户的订单。

| 方法与路径 | 参数与返回 |
| --- | --- |
| `GET /api/v1/admin/orders` | 可省略 `keyword`、`status`、`user_id`、`page`、`page_size`。返回 `{list,total,page,page_size}`，列表使用下方摘要字段。 |
| `GET /api/v1/admin/orders/{id}` | 返回[完整订单对象](#订单数据结构)及下单用户的 `user_id`，包含地址、联系方式、商品明细及物流快照。 |
| `POST /api/v1/admin/orders/{id}/ship` | 请求体包含 `carrier_name` 和 `tracking_no`。返回发货后的完整订单对象及 `user_id`。 |

列表的 `keyword` 去除首尾空白后模糊匹配订单号或收货人，空白时省略搜索。可选的 `user_id` 按下单用户的正整数 ID 精确筛选，和关键词、状态条件同时生效。状态、排序、分页和超页行为与[用户端订单列表](#订单列表与详情已实现)一致。示例为 `GET /api/v1/admin/orders?user_id=1&status=PENDING_RECEIPT&page=1&page_size=10`。

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "list": [
      {
        "id": 4,
        "user_id": 1,
        "order_no": "EM202612010123456789abcdef",
        "status": "PENDING_RECEIPT",
        "total_amount_cent": 1299,
        "recipient_name": "小明",
        "carrier_name": "校园驿站",
        "tracking_no": "000123",
        "created_at": "2026-12-01T10:00:00+08:00",
        "shipped_at": "2026-12-01T10:20:00+08:00"
      }
    ],
    "total": 1,
    "page": 1,
    "page_size": 10
  }
}
```

发货请求示例见下方。两个字段均为字符串，去除首尾空白后为 1–64 字符。运单号使用字符串保留前导零。

```json
{"carrier_name":"校园驿站","tracking_no":"000123"}
```

首次发货将 `PENDING_SHIPMENT` 推进至 `PENDING_RECEIPT`，写入两个物流字段及 `shipped_at`，并发送一条「订单已发货」站内通知。已发货后，包括已确认收货时，相同物流信息重试返回当前订单并保留首次发货时间。物流信息不同的重试返回 `40003`。发货不修改库存与销量。用户可以从自己的订单详情读取发货后的物流信息。

| HTTP / 业务码 | 触发场景 |
| --- | --- |
| `400 / 40001` | 订单 ID、用户 ID、分页、状态或发货请求字段不合法 |
| `400 / 40003` | 订单状态不可发货，或与已保存的物流信息冲突 |
| `401 / 40101` | 缺少或无效的登录凭证 |
| `403 / 40301` | 使用普通用户凭证访问管理端 |
| `403 / 40302` | 管理员账号已禁用 |
| `404 / 40401` | 订单不存在 |

## 售后接口

以下为首版整单售后规则。用户端接口需登录，管理端审核需使用 `ADMIN` 角色凭证。 [Issue #29 确认记录](https://github.com/rinkit7/e-mall/issues/29#issuecomment-7312054487)

用户端支持申请、列表和详情。管理端支持分页查阅、审核驳回和全额模拟退款。

| 方法与路径 | 参数与返回 |
| --- | --- |
| `POST /api/v1/after-sales` | 请求 `{order_id,reason}`；`reason` 去除首尾空白后为 1–500 字符，校验本人订单归属后返回售后对象。 |
| `GET /api/v1/after-sales` | 可省略 `page` 和 `page_size`。返回本人记录的 `{list,total,page,page_size}`，按创建时间、售后 ID 倒序，默认第 1 页、每页 10 条，上限 50 条。超页保留 `total` 并返回空列表。 |
| `GET /api/v1/after-sales/{id}` | `id` 为正整数售后记录 ID。返回本人订单关联的售后对象。 |

订单详情内嵌的售后对象包含相同业务字段。独立售后接口额外返回 `order_no`。申请或查询详情成功的响应示例如下，列表的 `list` 使用同样的对象。售后进度独立展示，订单主状态保持 `COMPLETED`。

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": 2,
    "order_id": 3,
    "order_no": "EM202611240003",
    "status": "PENDING",
    "reason": "商品有破损",
    "refunded_amount_cent": null,
    "created_at": "2026-12-01T19:20:00+08:00",
    "resolved_at": null
  }
}
```

### 管理端售后列表与审核

| 方法与路径 | 参数与返回 |
| --- | --- |
| `GET /api/v1/admin/after-sales` | 可选 `status`、`page`、`page_size`。状态可传 `PENDING`、`REJECTED` 或 `REFUNDED`，去除首尾空白后为空则查全部。按创建时间、售后 ID 倒序，默认第 1 页、每页 10 条，上限 50 条。返回 `{list,total,page,page_size}`，超页时保留 `total`、`list` 为空。 |
| `POST /api/v1/admin/after-sales/{id}/resolve` | `id` 为正整数售后记录 ID。请求体为 `{"status":"REJECTED"}`（驳回）或 `{"status":"REFUNDED"}`（批准并模拟全额退款）。金额由后端根据原订单实付金额计算。返回审核后的售后对象。 |

以下是 `GET /api/v1/admin/after-sales?status=PENDING&page=1&page_size=10` 的响应示例。

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "list": [
      {
        "id": 2,
        "order_id": 3,
        "order_no": "EM202611240003",
        "status": "PENDING",
        "reason": "商品有破损",
        "refunded_amount_cent": null,
        "created_at": "2026-12-01T19:20:00+08:00",
        "resolved_at": null
      }
    ],
    "total": 1,
    "page": 1,
    "page_size": 10
  }
}
```

以下是向 `POST /api/v1/admin/after-sales/2/resolve` 提交 `{"status":"REFUNDED"}` 的响应示例。

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": 2,
    "order_id": 3,
    "order_no": "EM202611240003",
    "status": "REFUNDED",
    "reason": "商品有破损",
    "refunded_amount_cent": 2198,
    "created_at": "2026-12-01T19:20:00+08:00",
    "resolved_at": "2026-12-02T13:20:00+08:00"
  }
}
```

### 申请与审核规则

- 本人仅可对已完成订单整单申请一次。申请成功置为 `PENDING`，驳回后仍计为已申请。重复或并发申请只生成一条记录，未成功的重复请求返回 `40003`。
- 管理员可将 `PENDING` 申请驳回为 `REJECTED`，或批准并执行全额模拟退款，直接转为 `REFUNDED`。两种结果均写入 `resolved_at`。驳回时退款金额为 `null`。批准时校验订单已支付且已完成，并以 `orders.total_amount_cent` 作为首版实付金额写入 `refunded_amount_cent`。首次驳回或退款会向买家发送一条「售后已处理」通知。
- 审核已完结的申请时，提交相同结论返回当前记录，保留首次处理时间和退款金额。尝试改为另一结论返回 `40003`。

| HTTP / 业务码 | 触发场景 |
| --- | --- |
| `400 / 40001` | 申请参数、售后 ID、筛选状态、审核结论或分页非法 |
| `400 / 40003` | 订单状态不符、重复申请或已完结申请的审核结论冲突 |
| `401 / 40101` | 缺少或无效的登录凭证 |
| `403 / 40301` | 登录凭证的角色与目标接口不符 |
| `403 / 40302` | 管理员账号已禁用 |
| `404 / 40401` | 订单或申请不存在，或用户访问非本人记录 |
| `500 / 50001` | 系统错误，例如写入结果通知失败，审核随事务回滚 |

`POST /api/v1/after-sales` 对不存在或非本人的订单统一返回 `40401`，消息为「订单不存在」。未部署该路由的后端会返回通用的 `40401`「资源不存在」。用户端混合模式下，从「我的」直接进入售后中心时会显示订单错误，并对通用缺路由响应执行演示降级。从订单详情进入时，售后申请使用已校验订单的数据源，真实请求失败时直接显示错误。

审核事务与库存口径见[交易后端内部约定](../backend/trade-conventions.md#售后审核与模拟退款)，验收场景见[售后与模拟退款用例](../testing/integration-test-cases.md#售后与模拟退款)。
