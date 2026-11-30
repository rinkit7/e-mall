# 数据库设计与迁移

数据库由饶维护。以 [schema.sql](sql/schema.sql) 为当前结构，以 [seed.sql](sql/seed.sql) 为测试数据。使用 MySQL 8.0.16+、InnoDB 和 utf8mb4。主键为自增 `BIGINT`，金额用整数分，`DATETIME` 按 Asia/Shanghai 本地时间解释。

## 表关系

```mermaid
erDiagram
    user_account ||--o{ user_address : saves
    user_account ||--o{ cart_item : owns
    user_account ||--o{ orders : places
    user_account ||--o{ user_message : receives
    product_category }o..o| product_category : parent
    product_category ||--o{ product : groups
    product ||--o{ product_image : has
    product ||--o{ cart_item : added_to
    product ||--o{ sales_order_item : purchased_as
    product ||..o{ stock_log : has
    orders ||--|{ sales_order_item : contains
    orders ||--o{ after_sale_request : has
    orders |o--o{ user_message : referenced_by
    sales_order_item ||--o| product_review : receives
    sys_config {
        string config_key
    }
```

分类父子和库存流水的商品关联由应用维护。`sys_config` 独立存储系统配置。

## 数据字典

| 表 | 字段与关键约束 |
| --- | --- |
| `user_account` | `login_name` 内部唯一。学号 `student_no`、手机号 `phone` 各自唯一，旧账号可空。`password_hash` 存 BCrypt 哈希。用户和管理员共表，通过 `role` 区分。保存昵称 `display_name`、头像、性别、认证、积分、状态和时间。 |
| `user_address` | 归属用户。`recipient_name`、`recipient_phone` 和 `address_line` 保存收货人、电话与完整地址。`campus`、`building`、`room`、`detail` 支持结构化展示，可空的旧地址沿用完整地址。默认地址由应用事务维护。 |
| `product_category` | `parent_id=0` 为根分类，含分类名、图标、排序、启用状态和时间。 |
| `product` | 关联分类，含名称、封面、描述、售价、划线价、销量、上下架状态和可售库存。金额、销量与库存非负。 |
| `product_image` | 商品图片及顺序，删除商品时级联删除图片。 |
| `cart_item` | 用户和商品联合唯一，数量大于 0。勾选由前端按账号保存在本机，购物车数量不预占库存。 |
| `orders` | 订单号唯一。含所属用户、五种订单状态、应付金额、收货快照、承运方、运单号和流转时间。 |
| `sales_order_item` | 关联订单和商品，保存名称、封面地址、单价和数量快照。`sku_id` 预留且可空，历史封面也可空。数量大于 0。 |
| `after_sale_request` | 关联订单，保存理由、状态、退款金额及创建与处理时间。退款金额可空或非负，状态枚举随售后规则定稿。 |
| `product_review` | 订单明细唯一，评分 1–5，评价正文最多 500 字。商品和作者通过订单明细关联。 |
| `user_message` | 接收人为必填，可关联订单。保存标题、正文、创建时间和 `read_at`，已读时间为空表示未读。 |
| `stock_log` | 记录商品库存和销量变更，`(order_no,product_id,type)` 唯一。 |
| `sys_config` | 配置键 `config_key` 唯一，保存值、备注及时间。 |

业务状态及库存扣减规则见 [订单与售后](../api/user-web-order.md) 和 [交易后端约定](../backend/trade-conventions.md)。

## 空库初始化和本地重置

使用 [根 README 的建库命令](../../README.md#1-准备本地开发库)。`schema.sql` 会删除并重建项目的 13 张表。`seed.sql` 向空表插入固定 ID，保留数据时按下方迁移流程操作。

## 已有库升级

1. 备份并暂停写入。先查实际表结构，确认当前版本。空库初始化得到的最新结构已经包含两次迁移的结果。
2. 仍使用 `sales_order`，且明细还没有 `sku_id`、`product_cover_url` 时，执行 [001 订单迁移](sql/migrations/001_align_order_schema.sql)。两条 DDL 分别生效。如果加列成功、改名失败，核实列定义与新表名冲突后补执行改名。
3. 订单表已是 `orders`，且基础平台字段与三张新增表仍缺失时，执行 [002 基础平台迁移](sql/migrations/002_integrate_platform.sql)。遇到部分已执行的库，先对照各条 DDL 核对实际结构，再处理缺失部分。
4. 核对订单、明细、售后和消息的记录数、主键及订单外键。002 保留旧账号并允许学号、手机号为空。旧用户需要用当前接口登录时，先确认账号映射并补齐有效的学号或手机号。
5. 已在共享环境执行的迁移通过新增脚本修订。
