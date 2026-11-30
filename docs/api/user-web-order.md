# 订单与售后

公共约定见 [API v1](README.md)。用户操作均需登录，订单、购物车条目和售后记录按当前用户校验归属。

## 创建订单

`POST /api/v1/orders` 已实现。请求示例如下。

```json
{"cart_item_ids":[1,2],"address_id":1}
```

`cart_item_ids` 为本人购物车条目 ID 的非空数组，重复 ID 按一条处理。`address_id` 为本人的地址 ID。两类 ID 都是正整数，金额由后端按当前商品单价和数量计算。

服务在同一事务写订单及明细、扣可售库存并写 `DEDUCT` 流水、清除已结算的购物车条目。地址和商品字段保存下单时的快照。订单号格式为 `EM` + `yyyyMMdd` + 16 位随机十六进制字符，前端直接展示。

| HTTP / 业务码 | 场景 |
| --- | --- |
| `400 / 40001` | 缺少字段、空条目数组或 ID 格式不合法。地址不存在或不属于当前用户时也返回此码，提示选择收货地址。 |
| `400 / 40003` | 商品下架、库存不足或金额超出范围 |
| `404 / 40401` | 商品或购物车条目不存在，或条目不属于当前用户。重复提交已结算条目也返回此码。 |

成功返回下列订单对象。新订单为 `PENDING_PAYMENT`。物流、支付、发货、收货和售后字段为空，明细的 `reviewed` 为 `false`。

## 订单对象

| 字段 | 说明 |
| --- | --- |
| `id`、`order_no` | 订单 ID 和展示用订单号 |
| `status` | 订单状态 |
| `total_amount_cent` | 后端计算的应付金额 |
| `recipient_name`、`recipient_phone`、`address_line` | 收货信息快照 |
| `carrier_name`、`tracking_no` | 承运方与运单号，发货前可空 |
| `created_at` | 下单时间 |
| `paid_at`、`shipped_at`、`received_at` | 支付、发货、收货时间，未发生时可空 |
| `items` | 明细数组 |
| `after_sale` | 售后对象，暂无时为 `null` |

每条明细包含 `id`（订单明细 ID，用于提交评价）、`product_id`、`sku_id`（首版为空）、`product_name`、`product_cover_url`（可空）、`unit_price_cent`、`quantity` 和 `reviewed`。

## 待实现的订单操作

以下为用户端现有调用的对接草案。

| 方法与路径 | 规则 |
| --- | --- |
| `GET /api/v1/orders` | 按 `created_at` 倒序分页，可选 `status`。仅返回本人订单，列表项包含 `items`。 |
| `GET /api/v1/orders/{id}` | 返回完整订单对象，非本人或不存在返回 `40401`。 |
| `POST /api/v1/orders/{id}/cancel` | `PENDING_PAYMENT` → `CANCELLED`，回补先前扣减的库存。已取消的订单重复调用返回当前对象。 |
| `POST /api/v1/orders/{id}/pay` | `PENDING_PAYMENT` → `PENDING_SHIPMENT`，记录 `paid_at` 并增加销量。仍处于待发货时重复调用返回当前对象。 |
| `POST /api/v1/orders/{id}/receive` | `PENDING_RECEIPT` → `COMPLETED`，记录 `received_at`。已完成的订单重复调用返回当前对象。 |

发货由运营后台操作，`PENDING_SHIPMENT` 进入 `PENDING_RECEIPT`，记录 `carrier_name`、`tracking_no`、`shipped_at`。管理端路径随履约交付确认。以上五个订单状态也是 `status` 的筛选白名单。状态不允许的写操作返回 `40003`。取消后重试、支付后重试、收货后重试均需核对时间和库存等副作用只产生一次。

订单查询需返回 `items[].reviewed`，值取决于对应明细是否存在评价记录。用户端列表用明细展示缩略图，详情用明细状态决定评价入口。

## 待实现的售后操作

| 方法与路径 | 对接草案 |
| --- | --- |
| `POST /api/v1/after-sales` | 请求 `{order_id,reason}`。理由去除首尾空白后长 1–500 字，订单须属于本人。返回售后对象。 |
| `GET /api/v1/after-sales` | 按创建时间倒序分页，只列本人订单的申请，列表项需额外返回 `order_no`。 |
| `GET /api/v1/after-sales/{id}` | 售后详情预留，用户端暂未调用。 |

售后对象包含 `id`、`order_id`、`status`、`reason`、`refunded_amount_cent`、`created_at`、`resolved_at`。未处理时退款金额和完成时间可空。订单原状态保留，售后状态单独展示。

当前页面以已完成订单、整单单次申请以及 `PENDING`、`REJECTED`、`REFUNDED` 三种状态作演示。草案以 `PENDING` 为初始状态，订单状态不符或重复申请返回 `40003`，非法参数返回 `40001`，非本人订单返回 `40401`。

适用的订单状态、是否支持部分退款、正式状态枚举、退款回补和取消超时规则由交易负责人确认后更新契约和测试。
