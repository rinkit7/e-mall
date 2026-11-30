# 交易后端内部约定

对外方法、路径、错误码和状态见 [购物车](../api/user-web-cart.md)、[订单与售后](../api/user-web-order.md) 和 [API v1](../api/README.md)。本文维护单体后端内部的依赖和事务边界。

## 调用边界

- 用户端 Controller 从 `UserContext.getUserId()` 取得 JWT 认证的用户 ID。管理端使用 `AdminContext`。定时任务、回调和异步调用显式传业务标识。
- Controller 做参数校验，调用 Service 后使用 `Result.ok(data)`。业务拒绝使用 `BizException`，由全局处理器转换。
- 交易模块管理购物车、订单及履约数据。商品、地址和库存通过同应用内的 Service 获取，沿用现有 MyBatis-Plus Mapper 和事务。

| 接口 | 方法和用途 |
| --- | --- |
| [ProductService](../../backend/src/main/java/com/campus/shop/service/ProductService.java) | `getForOrder(productId)` 取可售商品快照。`listForCart(productIds)` 批量读取商品，包含已下架商品。 |
| [AddressService](../../backend/src/main/java/com/campus/shop/service/AddressService.java) | `getForOrder(userId,addressId)` 校验归属，返回可写入订单的完整地址快照。 |
| [StockService](../../backend/src/main/java/com/campus/shop/service/StockService.java) | `deduct(orderNo,items)` 扣可售库存，`release(orderNo,items)` 回补，`increaseSales(orderNo,items)` 增销量，`adjust(productId,stockQuantity)` 管理端调整。 |

商品快照含商品 ID、名称、封面、单价、状态和库存。地址快照含地址 ID、收货人、电话、结构化地址及完整地址。库存明细使用商品 ID 和数量。

## 事务与库存

- 当前下单事务锁定本人选中的购物车记录，获取价格和收货快照，写订单、扣库存、写明细、移除已结算条目。库存按商品 ID 顺序处理，扣减失败时整个事务回滚。
- [扣库存 SQL](../../backend/src/main/java/com/campus/shop/mapper/ProductMapper.java) 同时检查上架状态和剩余数量。`stock_log` 以 `(order_no,product_id,type)` 去重，类型包含 `DEDUCT`、`RELEASE`、`SALES`、`ADJUST`。表结构见 [数据库设计](../database/design.md)。
- `release` 只释放存在 `DEDUCT` 流水的同笔订单商品。取消或超时关闭应将订单状态变更和释放纳入同一事务，重复取消不得二次回补。
- 支付应将状态变更、付款时间和销量增加纳入同一事务。支付、发货与售后处理的通知入口见 [评价与消息](../api/review-message-api.md#3-联调)。
- 下单、取消、支付等写操作的事务放在 Service。库存方法默认加入外层事务。共享库结构变更按 [迁移说明](../database/design.md#已有库升级) 执行。
