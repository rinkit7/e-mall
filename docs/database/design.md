# 数据库设计初稿

饶维护本设计。首版覆盖登录、浏览商品、加购、下单、模拟支付、发货、收货、评价、站内消息和简单售后。表名、字段和状态是用于联调讨论的草案，下面的待确认项由对应模块负责人确定。

## ER 图

```mermaid
erDiagram
    user_account ||..o{ user_address : saves
    user_account ||..o{ cart_item : owns
    product_category ||..o{ product : groups
    product ||..o{ cart_item : added_to
    user_account ||..o{ orders : places
    orders ||..|{ sales_order_item : contains
    product ||..o{ sales_order_item : purchased_as
    sales_order_item ||..o| product_review : receives
    user_account ||..o{ user_message : receives
    orders |o..o{ user_message : referenced_by
    orders ||..o{ after_sale_request : has
```

商品表直接记录可售库存。订单保存模拟支付时间、手填物流和收货信息快照。每笔订单提交时至少有一条明细，每条明细最多对应一条评价。站内消息必须有接收用户，可选关联订单。

## 数据字典

以下为 MySQL 字段建议。主键和相应外键使用同一类型。金额用整数分记录，数量和金额均校验为非负，订单和购物车明细的购买数量必须大于 0。除显式标注可空的字段外，其余为必填。时间字段统一使用 `DATETIME`，保存与展示的时区约定由团队确认。

### 用户和收货地址

| 表 | 主键和关联约束 | 其他字段 |
| --- | --- | --- |
| `user_account` | `id BIGINT` 主键。示例登录名 `login_name VARCHAR(64)` 唯一。 | `password_hash VARCHAR(255)` 保存密码哈希，`display_name VARCHAR(64)` 显示名，`role VARCHAR(16)` 角色，`created_at DATETIME` 注册时间。 |
| `user_address` | `id BIGINT` 主键，`user_id BIGINT` 外键指向 `user_account.id`。 | `recipient_name VARCHAR(64)` 收货人，`recipient_phone VARCHAR(32)` 联系号码，`address_line VARCHAR(255)` 校区、宿舍或其他详细地址。 |

### 商品和购物车

| 表 | 主键和关联约束 | 其他字段 |
| --- | --- | --- |
| `product_category` | `id BIGINT` 主键。 | `name VARCHAR(64)` 分类名称。 |
| `product` | `id BIGINT` 主键，`category_id BIGINT` 外键指向 `product_category.id`。 | `name VARCHAR(128)` 商品名称，`description TEXT` 商品描述（可空），`cover_url VARCHAR(255)` 封面图地址（可空），`price_cent INT` 当前售价，`stock_quantity INT` 可售库存，`status VARCHAR(16)` 上下架状态。 |
| `cart_item` | `id BIGINT` 主键，`user_id BIGINT` 和 `product_id BIGINT` 分别关联用户和商品。组合唯一键 `(user_id, product_id)`。 | `quantity INT` 购买数量，`updated_at DATETIME` 最近修改时间。 |

首版按每个商品一个库存数建模。购物车明细保存商品及购买数量。勾选状态由前端按设备和登录账号保存，结算时提交勾选的购物车条目 ID。后端校验条目归属并重新读取价格和库存。

### 订单和履约

| 表 | 主键和关联约束 | 其他字段 |
| --- | --- | --- |
| `orders` | `id BIGINT` 主键，`order_no VARCHAR(32)` 订单号唯一，`user_id BIGINT` 外键指向 `user_account.id`。 | `status VARCHAR(24)` 订单状态，`total_amount_cent INT` 下单时应付金额，`recipient_name VARCHAR(64)`、`recipient_phone VARCHAR(32)` 和 `address_line VARCHAR(255)` 收货信息快照，`carrier_name VARCHAR(64)` 承运方（可空），`tracking_no VARCHAR(64)` 运单号（可空），`created_at DATETIME`，以及 `paid_at`、`shipped_at`、`received_at` 三个可空的 `DATETIME`。 |
| `sales_order_item` | `id BIGINT` 主键，`order_id BIGINT` 指向 `orders.id`，`product_id BIGINT` 指向 `product.id`。 | `sku_id BIGINT` 为可空的 SKU 标识，待 SKU 表确定后再加外键。`product_name VARCHAR(128)`、`product_cover_url VARCHAR(255)`（可空）和 `unit_price_cent INT` 为下单时的名称、封面地址和单价快照，`quantity INT` 为购买数量。 |
| `after_sale_request` | `id BIGINT` 主键，`order_id BIGINT` 外键指向 `orders.id`。 | `reason VARCHAR(500)` 申请理由，`status VARCHAR(24)` 处理状态，`refunded_amount_cent INT` 实退金额（可空），`created_at DATETIME` 申请时间，`resolved_at DATETIME` 处理完成时间（可空）。 |

- 首版草案按无运费、无优惠的结算口径计算，应付金额为各明细快照单价乘数量之和。优惠券接入前再一起确认折扣字段。
- 下单时保存地址和商品快照，`product_cover_url` 写入当时的封面地址。老库的订单明细新增字段默认空，历史封面缺失时保留 `NULL`。
- 订单状态使用 `PENDING_PAYMENT`（待支付）、`PENDING_SHIPMENT`（待发货）、`PENDING_RECEIPT`（待收货）、`COMPLETED`（已完成）和 `CANCELLED`（已取消）。模拟支付成功后进入待发货，发货后等待用户确认收货。
- 售后进度由 `after_sale_request.status` 单独展示。Mock 暂用 `PENDING`（待审核，可在订单侧展示“售后中”）、`REJECTED`（已驳回）、`REFUNDED`（已退款）。正式枚举和退款完成的判定由谢、饶对齐。
- 建议下单时由交易模块调用库存接口扣减可售库存，未支付取消后回补。具体时点、重复操作和退款回补规则由谢、朱确认。

### 评价和站内消息

| 表 | 主键和关联约束 | 其他字段 |
| --- | --- | --- |
| `product_review` | `id BIGINT` 主键，`order_item_id BIGINT` 外键指向 `sales_order_item.id` 且唯一。作者和商品通过订单明细关联。 | `rating TINYINT` 评分，建议为 1–5，`content VARCHAR(500)` 评价正文，`created_at DATETIME` 发表时间。 |
| `user_message` | `id BIGINT` 主键，`recipient_user_id BIGINT` 指向 `user_account.id`，`order_id BIGINT` 可空并指向 `orders.id`。 | `title VARCHAR(128)` 标题，`content VARCHAR(500)` 正文，`created_at DATETIME` 创建时间，`read_at DATETIME` 已读时间（可空，空值表示未读）。 |

建议评价接口校验订单归属和收货状态，并使用订单明细唯一键限制重复评价。读取和标记已读时按登录用户匹配消息的接收人。

## 数据库初始化与迁移

- 空库初始化或本地重置时依次执行 [schema.sql](sql/schema.sql) 和 [seed.sql](sql/seed.sql)（**注意：`schema.sql` 顶部无条件执行逆序 `DROP TABLE IF EXISTS` 清空全部 13 张表，仅用于空库初始化或本地开发库重置；已有数据的共享联调库或演示库严禁执行**）。订单主表直接创建为 `orders`。
- 已使用旧 `sales_order` 表的库先备份并暂停写入，确认目标库还没有 `orders` 和两个新增列，再执行 [001_align_order_schema.sql](sql/migrations/001_align_order_schema.sql)。脚本先增加可空字段，最后重命名主表，保留订单主键、数据及关联。
- 迁移后核对订单与明细的数量、主键和历史数据。用 `SHOW CREATE TABLE` 核对 `sales_order_item`、`after_sale_request`、`user_message` 的订单外键指向 `orders.id`，随后部署使用新表名的代码。
- MySQL 的两条 DDL 分别生效。若新增列已成功、重命名失败，确认新增列的结构正确，排除重命名冲突后仅补执行剩余的 `RENAME TABLE` 语句。

## 待确认清单

| 对接人 | 需要确认 | 影响 |
| --- | --- | --- |
| 朱 | MySQL 版本、初始化脚本放置位置、主键生成方式、登录标识与角色、时区约定。 | 字段类型、基础表和初始化脚本。 |
| 谢、朱 | 商品按单一库存记录是否足够，何时扣减库存，取消和退款在哪些情况下回补。 | 商品库存字段、交易接口和测试用例。 |
| 谢 | 订单各状态的允许操作，正式售后状态及流程，是否按整单申请售后，退款金额口径。 | 订单、售后与前端状态展示。 |
| 谢、饶 | 确认收货后是否可立即评价，发货、收货、售后哪些操作产生消息，以及重复操作怎么避免重复通知。 | 评价校验和消息触发规则。 |
| 郭、张 | 用户端和后台需要展示的订单、商品、评价和消息字段。 | 字段补充和接口响应示例。 |

首版按单一商品规格、单包裹和模拟支付设计。优惠券、浏览行为采集和其他扩展表随对应功能讨论。待字段与业务规则核对后，用本稿准备 MySQL 初始化 SQL 和虚构测试数据。

## 基础平台增量

- `user_account` 继续承载用户和管理员，角色为 `USER`、`ADMIN`。学号和手机号各自唯一，历史账号的新增列允许为空。
- `user_address` 保留 `recipient_name`、`recipient_phone`、`address_line`，新增校区、楼栋、房间和默认地址标识。旧地址沿用原地址文本。
- `product_category` 新增父分类、排序和启停标识。`product` 新增划线价、销量和时间字段。商品图片、库存流水和系统配置各有独立表。
- 空库初始化或本地重置使用更新后的 [schema.sql](sql/schema.sql)（会清空全部表重建）。已有数据的数据库切勿重跑 `schema.sql`，须在订单迁移后执行 [002_integrate_platform.sql](sql/migrations/002_integrate_platform.sql)。
