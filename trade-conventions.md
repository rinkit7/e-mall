# 交易模块后端对接约定（谢 ↔ 朱）

> 只定四件事：**登录用户怎么拿、返回体怎么写、数据库怎么访问、朱提供哪些服务接口**。
> 对外 HTTP 契约（路径、字段、错误码）见 [接口总约定](../api/README.md)，两边必须一致。
> 维护：朱　更新：2026-11-30

## 0. 速查

| 项 | 约定 |
| --- | --- |
| 当前用户 | `UserContext.getUserId()`（拦截器解析 JWT 后放入 ThreadLocal） |
| 管理端 | `AdminContext.getAdminId()`，仅 `/api/v1/admin/**` |
| 返回体 | `Result<T>` → `{ code, message, data }`，成功 `code = 0` |
| 业务异常 | `throw new BizException(code, "中文提示")`，全局处理器统一转 HTTP |
| ORM | MyBatis-Plus 单表 + XML 联表，不引 JPA |
| 主键 | 自增 BIGINT，`id-type: auto`，不用雪花 |
| 字段 | Java camelCase ↔ DB snake_case ↔ JSON snake_case（全局 Jackson） |
| 事务 | 加在 Service，`@Transactional(rollbackFor = Exception.class)` |
| 跨模块 | 商品、地址、库存表只能走朱的 Service，不直接注入 Mapper |

## 1. 登录用户上下文

JWT 由登录接口签发：`sub = userId`、`role = USER`、`exp = 7 天`。

请求进来后由认证拦截器统一处理：

1. 取 `Authorization: Bearer <token>`；
2. 校验签名与过期；
3. 把 `LoginUser` 放进 `UserContext`（ThreadLocal）；
4. 请求结束 `afterCompletion` 里 `clear()`，防止线程复用串号。

所以业务代码里只写：

```java
Long userId = UserContext.getUserId();
```

- **不要**从请求体、query、header 里取 `userId`，也不要自己解析 token。
- 未登录、token 非法、token 过期都由拦截器返回 `401 + 40101`，业务代码不用判。
- 管理端接口走 `/api/v1/admin/**`，另一个拦截器放 `AdminContext`，用户 token 调管理端直接 `403 + 40301`。
- 定时任务、支付回调、异步线程里没有登录态，`UserContext` 取不到；这类场景显式把 `userId` / `orderNo` 传进 Service，不要依赖 ThreadLocal。
- 默认所有 `/api/v1/**` 都要登录，白名单只有：`/auth/sms-code`、`/auth/register`、`/auth/login`、`GET /categories`、`GET /products`、`GET /products/{id}`。购物车、订单接口不配置就自动受保护。

## 2. 统一返回与异常

Controller 只做三件事：取用户、调 Service、包 `Result`。

```java
@RestController
@RequestMapping("/v1/cart")          // context-path 是 /api，这里不要再写 /api
public class CartController {

    @GetMapping
    public Result<CartVO> list() {
        return Result.ok(cartService.list(UserContext.getUserId()));
    }

    @PostMapping("/items")
    public Result<Void> add(@Valid @RequestBody CartAddDTO dto) {
        cartService.add(UserContext.getUserId(), dto);
        return Result.ok(null);
    }
}
```

约定：

- 成功：`Result.ok(data)`，`code = 0`，HTTP 200；没有返回数据传 `null`。
- 失败：`throw new BizException(40003, "库存不足：乐事薯片（剩余 2）")`，不要在 Controller 里 `try-catch`，也不要返回 `Map` 或 `ResponseEntity`。
- 全局异常处理器按 `code / 100` 映射 HTTP：40003 → 400、40101 → 401、40301 → 403、40401 → 404、40901 → 409、42901 → 429、50001 → 500。
- 参数校验用 `@Valid` + `@NotNull` / `@NotBlank` / `@Min` 等，校验失败统一 `40001`，`message` 取第一条字段错误的中文提示。
- 分页统一 `{ list, total, page, page_size }`，`page` 从 1 开始，`page_size` 默认 10、上限 50。
- 交易域常用错误码：`40001` 参数、`40003` 业务规则（下架/库存不足/地址不可用）、`40101` 未登录、`40401` 不存在或非本人、`40901` 重复提交/重复支付、`50001` 系统错误。
- `message` 必须能直接给用户看；内部异常细节写日志，不要塞进 `message`。

## 3. 数据库访问

技术栈：SpringBoot 整合 SSM，持久层用 **MyBatis-Plus**（MyBatis 的增强，不改变 SSM 结构）。

- 单表 CRUD：`BaseMapper<T>` + `LambdaQueryWrapper`，不手写简单 SQL。
- 联表、批量、统计：写 XML，放 `resources/mapper/`，不要用注解堆复杂 SQL。
- 如果你在饶的工程里没看到 MyBatis-Plus 依赖，告诉我，我加到公共 `pom.xml`；**不要**自己引 JPA / Hibernate。
- Spring Boot 2 用 `javax.validation`，Boot 3 用 `jakarta.validation`，跟着饶的 `pom.xml` 走，别混。

公共配置（我统一配，你不用重复）：

```yaml
mybatis-plus:
  configuration:
    map-underscore-to-camel-case: true
  global-config:
    db-config:
      id-type: auto          # 自增 BIGINT，禁用雪花
spring:
  jackson:
    property-naming-strategy: SNAKE_CASE
    time-zone: Asia/Shanghai
```

字段口径：

- Java 实体 / DTO 用 camelCase：`priceCent`、`stockQuantity`、`receiverName`；MP 自动映射 `price_cent`、`stock_quantity`、`receiver_name`。
- JSON 由全局 Jackson 输出 snake_case，**不要**在每个字段上写 `@JsonProperty`，也不要把 Java 字段起成 snake_case。
- 布尔字段别用 `isXxx` 命名（`Boolean isDefault` 会被序列化成 `default`）；用 `defaultFlag` 这类名字，或者显式加 `@JsonProperty("is_default")`。
- 时间用 `LocalDateTime`，`created_at` / `updated_at` 由公共自动填充，序列化成 `2026-11-30T14:49:07+08:00`；不要自己 `@JsonFormat`，也不要手写 `NOW()`。
- 金额一律整数分（`*_cent`），不要用 `double` / `BigDecimal` 存分；页面换算元是前端的事。
- 表名避开 MySQL 保留字：订单表用 `sales_order`、明细用 `sales_order_item`（跟饶的 SQL 草稿一致），不要用 `order` / `order_item`。
- 迁移：现在还是草稿，直接按 `sales_order` 定稿；如果谁本地已按 `orders` 建过，`RENAME TABLE orders TO sales_order, order_item TO sales_order_item;` 后核对 `SHOW CREATE TABLE` 的外键；共享库改完通知全员重拉 SQL，别各自改库。

事务：

- `@Transactional(rollbackFor = Exception.class)` 加在 Service 方法上，Controller 不加。
- 下单 = 写订单 + 写明细 + 扣库存，必须在同一个事务里；扣库存失败整单回滚。
- 不要自调用（同类方法内部调用）事务方法，事务不生效。

## 4. 朱提供给谢的服务接口

对外 HTTP 接口已经冻结在 [接口总约定](../api/README.md)：`/api/v1/categories`、`/api/v1/products`、`/api/v1/products/{id}`、`/api/v1/users/me/addresses`，郭在按它 Mock。

你在同一个进程里，**不要走 HTTP 调自己**（丢事务、多一次序列化），直接注入下面三个 Service：

```java
public interface ProductService {

    /** 下单用：商品不存在抛 40401；已下架抛 40003 */
    ProductSnapshot getForOrder(Long productId);

    /** 购物车/结算展示用：批量查，包含已下架商品（前端标失效）；查不到的 id 不在结果里 */
    List<ProductSnapshot> listForCart(Collection<Long> productIds);
}

public interface AddressService {

    /** 下单用：校验归属，不存在或非本人抛 40401；返回可直接落订单的快照 */
    AddressSnapshot getForOrder(Long userId, Long addressId);
}

public interface StockService {

    /** 提交订单时扣减；任一商品不足抛 40003，整单回滚。按 orderNo 幂等 */
    void deduct(String orderNo, List<StockItem> items);

    /** 取消/超时释放；重复调用无副作用。按 orderNo 幂等 */
    void release(String orderNo, List<StockItem> items);

    /** 支付成功累加销量；按 orderNo 幂等 */
    void increaseSales(String orderNo, List<StockItem> items);
}
```

快照字段（内部 DTO，不是 JSON）：

```java
class ProductSnapshot {
    Long productId;
    String name;
    String coverUrl;
    Integer priceCent;        // 分
    String status;            // ON_SALE / OFF_SALE
    Integer stockQuantity;
}

class AddressSnapshot {
    Long addressId;
    String receiverName;
    String receiverPhone;
    String campus;
    String building;
    String room;
    String detail;            // 可为 null
    String fullAddress;       // 拼好的完整地址，直接存订单
}

class StockItem {
    Long productId;
    Integer quantity;
}
```

行为约定：

| 场景 | 返回 / 异常 |
| --- | --- |
| 商品不存在 | `404 + 40401` |
| 商品已下架 | `400 + 40003`，message「商品已下架」 |
| 库存不足 | `400 + 40003`，message 带商品名和剩余数量 |
| 地址不存在或不是你的 | `404 + 40401`，不区分两种情况 |
| 重复扣减 / 重复释放 | 静默成功（幂等），不报错 |

边界：订单、购物车、支付、售后、配送表由你写 SQL；`product`、`product_sku`、`user_address`、库存相关表**只读也只能通过上面三个 Service**，不要直接注入 Mapper 或 JOIN 进来，后面字段调整会互相踩。

## 5. 库存规则

一期先按商品维度，不拆 SKU：

- 扣 `product.stock_quantity`，订单明细预留 `sku_id` 空列，二期上 SKU 再切。
- 扣减必须是一条原子 SQL，看影响行数，不允许「先查库存再更新」：

```sql
UPDATE product
SET stock_quantity = stock_quantity - #{quantity}
WHERE id = #{productId}
  AND status = 'ON_SALE'
  AND stock_quantity >= #{quantity}
```

影响行数为 0 → 库存不足或已下架，抛 `40003`。

- 时机：**提交订单时扣**；未支付取消、超时关闭时释放；支付成功不释放。
- 幂等：我建 `stock_log`，唯一键 `(order_no, product_id, type)`；`deduct` / `release` 前先判重，重复调用直接返回成功。`orderNo` 由你生成，全局唯一，作为幂等键。
- `deduct` / `release` 自身带 `@Transactional(propagation = REQUIRED)`；你在订单事务里调用会合并成一个事务，不要加 `REQUIRES_NEW`。
- 销量 `sales_count` 在支付成功后调 `increaseSales` 累加，提交订单时不要动它。
- 管理端以后改库存也走 `StockService`，并写 `stock_log`，保证有流水。

`stock_log` 建议 DDL（我发给饶合并）：

```sql
CREATE TABLE stock_log (
  id          BIGINT       NOT NULL AUTO_INCREMENT,
  order_no    VARCHAR(32)  NOT NULL,
  product_id  BIGINT       NOT NULL,
  type        VARCHAR(16)  NOT NULL COMMENT 'DEDUCT/RELEASE/SALES',
  quantity    INT          NOT NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_order_product_type (order_no, product_id, type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

## 6. 订单快照与幂等

- 下单金额由服务端算：单价、数量、优惠、运费都以后端为准，不信任前端传的总价。
- `sales_order_item` 存快照：`product_id`、`sku_id`（可空，二期启用）、`product_name`、`product_cover_url`（可空）、`price_cent`、`quantity`、`spec_name`（可空）。商品以后改价改名/换图，历史订单不变。
- 订单存地址快照：`receiver_name`、`receiver_phone`、`full_address`；地址表后续被改/删，订单不受影响。
- `order_no` 唯一索引，重复提交（同用户短时间重复点）返回 `409 + 40901`，不要生成两笔订单。
- 取消 / 超时：先改订单状态，再调 `release`，同一事务；重复取消只生效一次。
- 支付回调：按 `order_no` 幂等，重复通知不重复改状态、不重复加销量。

明细补列（新建表直接写进 `CREATE TABLE`，已建表用下面的 ALTER）：

```sql
ALTER TABLE sales_order_item
  ADD COLUMN sku_id BIGINT NULL COMMENT 'SKU id，一期为空，二期启用' AFTER product_id,
  ADD COLUMN product_cover_url VARCHAR(255) NULL COMMENT '下单时商品封面快照' AFTER product_name;
```

### 购物车勾选（待郭确认）

- 一期建议放前端：Pinia + localStorage 存勾选，不落 `cart` 表；结算时把选中的 `cart_item_id` 列表传给确认订单/提交接口，后端只校验归属、状态、库存、价格。
- 代价是换设备 / 清缓存后勾选不保留。如果郭确认演示需要跨设备，二期给 `cart` 加 `selected TINYINT(1) NOT NULL DEFAULT 1`，列表多返回 `selected`，加 `PUT /v1/cart/selected`；属于加列 / 加接口，不破坏现有契约。
- 不管勾选存哪，**下单金额只按提交的 item_ids 重算**，不信任勾选状态。

## 7. 你的接口规范

- 路径自己定，但挂在 `/api/v1` 下，例如 `/v1/cart`、`/v1/orders`、`/v1/payments`（接口路径和表名不用强行一致，表叫 `sales_order`、路径叫 `/orders` 没问题）；管理端挂在 `/v1/admin/orders`。
- 返回体、错误码、鉴权、分页、字段命名按本文和 [接口总约定](../api/README.md)，不要另起一套。
- 定完把接口清单（方法 + 路径 + 入参 + 响应示例）发我，我登记到 `docs/api/`；改字段/路径先群里说。
- Knife4j 注解统一 `@Tag` / `@Operation`，示例值写真实一点，张和郭要照着联调。
- 分支 `feature/trade-xie`，完成一个可验证功能就提交；动公共层（Result、异常、拦截器、pom）先跟我说。

## 8. 待确认 / 交付

本次对齐（待饶确认表名与 DDL、待郭确认勾选）：订单表 `sales_order`、明细 `sales_order_item`；明细补 `sku_id`（可空）与 `product_cover_url`（可空）；购物车勾选一期放前端。

我这边今天补齐：

- `UserContext` / `AdminContext`、`Result` / `BizException` / 全局异常处理；
- MyBatis-Plus 公共配置、Jackson snake_case 与时间序列化；
- `ProductService` / `AddressService` / `StockService` 实现；
- `stock_log` DDL 发给饶。

你这边先定：

- 订单、支付、售后状态枚举与允许的操作（发我一份，统计口径要用）；
- 购物车/订单表结构需求，提给饶合并；
- 取消/超时释放的触发方式（定时任务还是延迟队列），一期建议定时任务扫未支付超时订单；
- 售后回补库存、优惠券是否退回的规则，先按「仅退款不自动回补库存」实现，后面再细化。