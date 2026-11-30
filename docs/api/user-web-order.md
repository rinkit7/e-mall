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
| `paid_at`、`shipped_at`、`received_at` | 支付、发货、确认收货时间，未发生时为 `null` |
| `items` | 订单明细数组，每项含明细 `id`（用于提交评价）、`product_id`、`sku_id`（首版为 `null`）、`product_name`、`product_cover_url`（可空）、`unit_price_cent`、`quantity`、`reviewed` |
| `after_sale` | 关联售后对象，无售后记录时为 `null` |

## 待实现的订单与履约接口

以下为用户端已对接调用的契约草案：

| 方法与路径 | 业务规则 |
| --- | --- |
| `GET /api/v1/orders` | 按 `created_at` 倒序分页查询本人订单，可选 `status` 按上述五种状态筛选（非法值返回 `40001`）；列表项须包含 `items`。 |
| `GET /api/v1/orders/{id}` | 返回本人完整订单对象；不存在或非本人订单返回 `40401`。 |
| `POST /api/v1/orders/{id}/cancel` | 仅 `PENDING_PAYMENT` 可转为 `CANCELLED`，同步回补库存并记录 `RELEASE` 流水；已取消订单重复调用幂等返回当前对象。 |
| `POST /api/v1/orders/{id}/pay` | 仅 `PENDING_PAYMENT` 可转为 `PENDING_SHIPMENT`，写入 `paid_at` 并累加销量；已处于 `PENDING_SHIPMENT` 时重复调用幂等返回当前对象。 |
| `POST /api/v1/orders/{id}/receive` | 仅 `PENDING_RECEIPT` 可转为 `COMPLETED`，写入 `received_at`；已完成订单重复调用幂等返回当前对象。 |

订单发货由管理端接口执行，将 `PENDING_SHIPMENT` 推进至 `PENDING_RECEIPT` 并记录 `carrier_name`、`tracking_no`、`shipped_at`，具体管理端路径随履约模块交付确认。前置状态不满足的写操作统一返回 `40003`，重试请求不得重复产生库存、销量或时间变更。查询接口中的 `items[].reviewed` 由该明细是否存在评价记录决定。

## 待实现的售后接口

| 方法与路径 | 契约草案 |
| --- | --- |
| `POST /api/v1/after-sales` | 请求 `{order_id,reason}`；`reason` 去除首尾空白后为 1–500 字符，校验本人订单归属后返回售后对象。 |
| `GET /api/v1/after-sales` | 按创建时间倒序分页返回本人订单关联的售后记录，列表项额外携带 `order_no`。 |
| `GET /api/v1/after-sales/{id}` | 售后详情预留路径，用户端当前未调用。 |

售后对象包含 `id`、`order_id`、`status`、`reason`、`refunded_amount_cent`（未退款时为 `null`）、`created_at`、`resolved_at`（未完结时为 `null`）。售后进度独立展示，不覆盖订单主状态。

用户端当前按已完成订单整单单次申请及 `PENDING`、`REJECTED`、`REFUNDED` 三种状态实现：初始状态为 `PENDING`，订单状态不符或重复申请返回 `40003`，参数非法返回 `40001`，非本人或不存在的订单返回 `40401`。可申请售后的订单状态范围、正式状态枚举、退款库存处理及未支付超时关单策略由交易模块定稿后同步更新。
