# 交易后端内部约定

对外 HTTP 接口契约见 [购物车](../api/user-web-cart.md)、[订单与售后](../api/user-web-order.md) 与 [API v1](../api/README.md)。本文约定单体后端内跨模块调用方式与事务边界。

## 模块调用边界

- 用户端控制器通过 `UserContext.getUserId()` 获取已认证用户 ID，管理端控制器使用 `AdminContext.getAdminId()`；定时任务、回调或异步线程须显式传递业务主键，不依赖线程上下文。
- 控制器负责参数校验并以 `Result.ok(data)` 封装返回；业务异常统一抛出 `BizException`（继承 `ApiException`），由全局异常处理器转换为标准响应。
- 交易模块直接维护购物车、订单及售后表；商品、收货地址与库存表统一通过进程内 Service 访问，不跨模块直接注入对应 Mapper。

| 内部服务 | 方法与职责 |
| --- | --- |
| [ProductService](../../backend/src/main/java/com/campus/shop/service/ProductService.java) | `getForOrder(productId)` 校验上架状态并返回下单商品快照；`listForCart(productIds)` 批量查询商品快照（含已下架商品）。 |
| [AddressService](../../backend/src/main/java/com/campus/shop/service/AddressService.java) | `getForOrder(userId,addressId)` 校验地址归属并返回完整收货快照。 |
| [StockService](../../backend/src/main/java/com/campus/shop/service/StockService.java) | `deduct(orderNo,items)` 扣减可售库存，`release(orderNo,items)` 回补库存，`increaseSales(orderNo,items)` 累加销量，`adjust(productId,stockQuantity)` 执行后台库存调整。 |

`ProductSnapshot` 包含商品 ID、名称、封面、单价、状态与可售库存；`AddressSnapshot` 包含地址 ID、收货人、电话、结构化字段及拼接后的完整地址；`StockItem` 包含商品 ID 与变更数量。

## 事务与库存一致性

- 下单事务对当前用户选中的购物车记录加行锁，读取商品与地址快照后依次写入订单主表、按商品 ID 升序扣减库存、写入订单明细并删除已结算购物车记录；任一商品库存不足或已下架则整单回滚。
- [ProductMapper](../../backend/src/main/java/com/campus/shop/mapper/ProductMapper.java) 中的原子扣减语句同时校验 `ON_SALE` 状态与剩余库存；`stock_log` 通过唯一键 `(order_no,product_id,type)` 保障幂等，流水类型包括 `DEDUCT`、`RELEASE`、`SALES`、`ADJUST`。
- `release` 仅在同笔订单对应商品存在 `DEDUCT` 流水时执行回补；订单取消或超时关闭须在同一事务内更新订单状态并调用 `release`，防止重复回补。
- 手工调库锁定商品行后读取当前库存，再在同一事务内写入目标库存和实际差值流水。同值请求没有库存变化或流水。查询接口按类型解释原始业务数量，`SALES` 流水只表示销量增加。
- 创建订单时持久化 `payment_expires_at` 为下单时间加 3 分钟。调度约每 5 秒取一批到期待支付订单 ID，逐笔加行锁重新检查状态和截止时间，再在单笔事务内关闭与回补。支付按相同行锁在写入前核验截止时间，已支付订单不会被关单。
- 支付流程须在同一事务内完成订单状态流转、`paid_at` 记录与 `increaseSales` 调用。支付、发货与售后处理的站内通知接入方式见 [评价与站内消息](../api/review-message-api.md#3-联调与事件通知)。
- 管理端发货与用户端支付、取消和收货使用同一订单行锁。首次发货在同一事务内更新状态、物流字段和发货时间，并调用 `notifyOrderShipped`。匹配首次物流信息的重试读回当前订单。发货流程不调用库存服务。
- 事务注解统一声明在 Service 层，库存服务默认沿用外层事务传播；共享数据库结构变更遵循 [已有库升级](../database/design.md#已有库升级)。

## 售后审核与模拟退款

- 每笔订单只允许一条售后申请。提交申请在同一事务内锁定本人的订单行，验证状态和历史申请后写入记录。数据迁移补充 `after_sale_request.order_id` 唯一约束及 `PENDING`、`REJECTED`、`REFUNDED` 状态约束。 [Issue #29 确认记录](https://github.com/rinkit7/e-mall/issues/29#issuecomment-7312054487)
- `AfterSaleService.resolve` 在 Service 事务内按售后 ID 获取行锁，读取原订单金额与下单用户。首次审核写入终态、处理时间和对应退款金额，再调用 `OrderMessageService.notifyAfterSaleResolved`。通知写入失败则整笔审核回滚。相同结论的并发请求或重试读回首次结果，冲突结论返回 `40003`。 [审核状态与错误码](../api/user-web-order.md#申请与审核规则)
- 首版没有退货验收入库。模拟退款保留原库存与累计支付件数，不写 `stock_log`。退款金额和处理时间记录在售后记录中。
