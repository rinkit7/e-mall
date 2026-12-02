# 数据库设计与迁移

数据库设计由饶维护，当前表结构定义见 [schema.sql](sql/schema.sql)，测试夹具见 [seed.sql](sql/seed.sql)。运行环境要求 MySQL 8.0.16+（强制执行 `CHECK` 约束），统一采用 InnoDB 引擎与 `utf8mb4` 字符集；主键使用自增 `BIGINT`，金额使用整数分（`*_cent`），`DATETIME` 字段按 `Asia/Shanghai` 时区解释。

## 实体关系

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
    orders ||--o| after_sale_request : has
    orders |o--o{ user_message : referenced_by
    sales_order_item ||--o| product_review : receives
    sys_config {
        string config_key
    }
```

分类层级父子关系与 `stock_log` 的商品关联由应用层维护，`sys_config` 独立存储键值配置。

## 数据字典

| 表名 | 核心字段与完整性约束 |
| --- | --- |
| `user_account` | `login_name`、`student_no`、`phone` 各自唯一（历史账号学号与手机号可空）；`password_hash` 存储 BCrypt 哈希；用户与管理员共表，通过 `role`（`USER` / `ADMIN`）区分，含 `display_name`、`avatar_url`、`gender`、`is_verified`、`points`、`status`（`ACTIVE` / `DISABLED`）及审计时间。 |
| `user_address` | 外键关联 `user_account`；包含 `recipient_name`、`recipient_phone`、`address_line` 及结构化字段 `campus`、`building`、`room`、`detail`（历史记录可空）；默认地址标记 `is_default` 由应用事务维护。 |
| `product_category` | `parent_id=0` 表示一级分类，含 `name`、`icon_url`、`sort`、`status` 及审计时间。 |
| `product` | 外键关联 `product_category`；包含 `name`、`description`、`cover_url`、`price_cent`、`original_price_cent`、`sales_count`、`stock_quantity`、`status`（`ON_SALE` / `OFF_SALE`），金额、销量与库存均受非负约束。 |
| `product_image` | 外键关联 `product` 并启用级联删除，记录图片 `url` 与展示顺序 `sort`。 |
| `cart_item` | 外键关联用户与商品，`(user_id,product_id)` 联合唯一，`quantity > 0`；仅存储加购数量，不存储前端勾选状态。 |
| `orders` | `order_no` 唯一，外键关联下单用户；保存金额、收货快照和物流信息。新增订单的 `payment_expires_at` 为下单时间加 3 分钟，`idx_order_payment_expiry` 支持按状态和截止时间扫描。 |
| `sales_order_item` | 外键关联 `orders` 与 `product`；保存下单时 `product_name`、`product_cover_url`（可空）、`unit_price_cent` 与 `quantity > 0` 快照，预留可空 `sku_id`。 |
| `after_sale_request` | `order_id` 外键关联 `orders` 且唯一。记录申请理由 `reason`、状态 `PENDING` / `REJECTED` / `REFUNDED`、`refunded_amount_cent`（可空或非负）及创建与完结时间。 |
| `product_review` | `order_item_id` 外键关联 `sales_order_item` 且唯一；`rating` 限定 `1`–`5`，`content` 最长 500 字符，作者与商品通过订单明细关联。 |
| `user_message` | `recipient_user_id` 外键关联接收用户，`order_id` 可空外键关联 `orders`；记录 `title`、`content`、`created_at` 与可空 `read_at`（空值表示未读）。 |
| `stock_log` | 记录商品库存与销量变更流水，`(order_no,product_id,type)` 联合唯一。 |
| `sys_config` | `config_key` 唯一，存储 `config_value`、`remark` 及审计时间。 |

订单流转、售后状态与库存扣减规则见 [订单与售后](../api/user-web-order.md) 及 [交易后端内部约定](../backend/trade-conventions.md)。

## 空库初始化与本地重置

按 [初始化本地开发库](../../README.md#1-初始化本地开发库) 执行。`schema.sql` 会删除并重建全部 13 张表，`seed.sql` 按固定主键写入测试夹具；需要保留已有数据的环境严禁执行 `schema.sql`，须按下方步骤升级。

## 已有库升级

1. **备份与前置核查**：升级前备份数据库并暂停应用写入，核对现有表结构与已执行的迁移记录。空库直接执行当前 `schema.sql` 后已包含全部迁移结果，无需再运行增量脚本。[001](sql/migrations/001_align_order_schema.sql) 与 [002](sql/migrations/002_integrate_platform.sql) 均以初版 10 表结构（提交 `769356f`，已含 `cart_item`、`after_sale_request`、`product_review`、`user_message`）为前提，不会新建 `cart_item` 或 `user_message`；若历史独立库缺少上述基础表，由数据库负责人核对实际表结构后补充增量迁移脚本。
2. **执行 001 订单迁移**：若订单主表仍为 `sales_order` 且 `sales_order_item` 尚未包含 `sku_id`、`product_cover_url`，执行 [001_align_order_schema.sql](sql/migrations/001_align_order_schema.sql)。MySQL 中两条 DDL 独立提交；若新增列已生效而表重命名失败，排查表名冲突后仅补执行 `RENAME TABLE` 语句。
3. **执行 002 基础平台迁移**：若订单表已为 `orders`，但用户、地址、分类、商品扩展列及 `product_image`、`stock_log`、`sys_config` 三张表尚未建立，执行 [002_integrate_platform.sql](sql/migrations/002_integrate_platform.sql)。对部分执行过的环境，先逐条比对 DDL 与实际表结构，再补齐缺失项。
4. **执行 003 售后约束迁移**。完成 `001`、`002` 后，执行下方两条查询核查现有数据。若有结果，保留原数据并由饶和谢核对重复记录及状态映射。两项为空时，执行 [003_enforce_after_sale_constraints.sql](sql/migrations/003_enforce_after_sale_constraints.sql)，在同一条 DDL 内用唯一键替换普通索引并加入状态检查。若迁移因数据冲突失败，原表结构及记录会保留。
5. **执行 004 支付截止时间迁移**。执行 [004_add_order_payment_expiry.sql](sql/migrations/004_add_order_payment_expiry.sql)，再启动包含关单任务的新后端。历史待支付订单使用原下单时间加 3 分钟，已经到期的订单由任务自动关闭。若 DDL 已成功且回填失败，只补执行脚本中的 `UPDATE`。
6. **迁移后校验**。核对订单、明细、售后与消息表的记录数、主键及指向 `orders.id` 的外键。用 `SHOW CREATE TABLE orders` 核对 `payment_expires_at` 和索引，检查待支付订单均有截止时间。用 `SHOW CREATE TABLE after_sale_request` 核对 `uk_aftersale_order` 和 `chk_aftersale_status`。`002` 允许历史账号的 `student_no`、`phone` 为空，有登录需求时先补齐唯一且合法的学号或手机号。
6. **后续变更原则**。新的表结构变更通过新增编号脚本交付。

```sql
SELECT order_id, COUNT(*) AS request_count
FROM after_sale_request
GROUP BY order_id
HAVING COUNT(*) > 1;

SELECT id, order_id, status
FROM after_sale_request
WHERE CAST(status AS BINARY) NOT IN ('PENDING', 'REJECTED', 'REFUNDED');
```
