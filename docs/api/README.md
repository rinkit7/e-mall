# API v1

## 公共约定

业务接口统一挂载于 `/api/v1`（需启用 `mysql` profile），成功响应统一使用 HTTP 200。健康检查独立使用 `GET /api/health`，启动任务未完成时返回 HTTP 503 与 `{"status":"NOT_READY"}`，就绪后返回 HTTP 200 与 `{"status":"UP"}`。前端请求封装与开发代理配置见 [http.js](../../user-web/src/api/http.js) 与 [vite.config.js](../../user-web/vite.config.js)。

| 项目 | 约定 |
| --- | --- |
| 响应结构 | `{"code":0,"message":"ok","data":{}}`。失败时 `data` 为 `null`，`message` 返回可直接展示的中文说明。 |
| 字段命名 | JSON 字段与查询参数统一采用 `snake_case`，具体字段名以各模块契约为准。 |
| 数据类型 | 主键与关联 ID 为 JSON 数字，金额为整数分（`*_cent`），布尔值使用 `true` / `false`。可空字段值为空时保留键并返回 `null`，空列表返回 `[]`。 |
| 时间格式 | 带 `+08:00` 偏移量的 ISO 8601 字符串，例如 `2026-11-30T14:49:07+08:00`。 |
| 分页结构 | 查询参数 `page` 从 1 开始（默认 1），`page_size` 默认 10、上限 50；响应结构为 `{list,total,page,page_size}`。越界参数处理规则见各模块契约。 |
| 认证鉴权 | 请求头 `Authorization: Bearer <token>`。用户端与管理端使用各自角色的 JWT（默认有效期 7 天，`604800` 秒），过期后重新登录。 |

| HTTP | 业务码 | 含义 |
| --- | --- | --- |
| 400 | `40001` | 请求参数或格式无效 |
| 400 | `40002` | 登录账号或密码错误 |
| 400 | `40003` | 业务规则拒绝（如库存不足、商品下架、状态不允许、重复提交） |
| 401 | `40101` | 缺少凭证、凭证无效或已过期 |
| 403 | `40301` | 权限不足（如角色不匹配） |
| 403 | `40302` | 账号已被禁用 |
| 404 | `40401` | 资源不存在，或当前用户无权访问该资源 |
| 409 | `40901` | 唯一约束冲突（如学号或手机号已注册） |
| 429 | `42901` | 请求频率超限（如验证码发送冷却中） |
| 500 | `50001` | 服务器内部错误 |

客户端收到 `40101` 时清理本地会话并跳转登录页；登录接口凭证错误返回 `40002`，由登录表单原地提示。各接口的参数约束与业务规则以对应模块契约为准。

## 用户端模块索引

| 模块 | 主线交付状态 |
| --- | --- |
| [认证、个人资料与收货地址](user-web-auth-user.md) | 已实现：验证码、注册、登录、个人资料读写、收货地址管理（认证接口公开）。 |
| [分类与商品](user-web-product.md) | 已实现：分类树、商品分页检索、商品详情（均公开只读）。 |
| [购物车](user-web-cart.md) | 已实现：列表查询、加购合并、修改数量、移除条目。 |
| [订单与售后](user-web-order.md) | 已实现：创建订单、订单列表和详情、取消、模拟支付、确认收货、售后申请及查询。管理端售后列表、审核及模拟退款接口已实现，待页面联调。 |
| [评价与站内消息](review-message-api.md) | 已实现：提交评价、公开查询商品评价、查询消息列表、标记已读、支付、发货与售后结果通知。 |
| [商品智能推荐](user-web-recommendation.md) | 已实现：支持游客冷启动热门推荐与登录用户五维混合个性化推荐。 |
| [AI 助手](user-web-assistant.md) | 已实现：登录用户对话、校园购物操作问答和站内导航。 |

## 管理端接口

以下子路径均相对于 `/api/v1/admin`。登录接口公开，其余接口要求 `ADMIN` 角色凭证。初始管理员配置见 [后端启动说明](../../README.md#2-构建与启动后端)。

| 模块 | 已实现方法与子路径 | 控制器 |
| --- | --- | --- |
| 认证 | `POST /auth/login`，请求 `{username,password}`，返回 `{token,token_type,expires_in,admin}` | [AuthController](../../backend/src/main/java/com/campus/shop/controller/AuthController.java) |
| 用户 | `GET /users`（支持 `keyword`、`status`、分页）、`PUT /users/{id}/status` | [AdminUserController](../../backend/src/main/java/com/campus/shop/controller/AdminUserController.java) |
| 分类 | `GET /categories`、`POST /categories`、`PUT /categories/{id}`、`DELETE /categories/{id}` | [AdminCategoryController](../../backend/src/main/java/com/campus/shop/controller/AdminCategoryController.java) |
| 商品与库存 | `GET /products`、`POST /products`、`GET /products/{id}`、`PUT /products/{id}`、`DELETE /products/{id}`、`GET /products/low-stock`、`PUT /products/{id}/status`、`PUT /products/{id}/stock`、[库存流水](#商品库存流水) | [AdminProductController](../../backend/src/main/java/com/campus/shop/controller/AdminProductController.java) |
| [订单与发货](user-web-order.md#管理端订单查询与发货已实现) | `GET /orders`（支持 `keyword`、`status`、`user_id`、分页）、`GET /orders/{id}`、`POST /orders/{id}/ship` | [AdminOrderController](../../backend/src/main/java/com/campus/shop/controller/AdminOrderController.java) |
| [售后审核](user-web-order.md#管理端售后列表与审核) | `GET /after-sales`（支持 `status`、分页）、`POST /after-sales/{id}/resolve`（按 `status` 驳回或模拟退款） | [AdminAfterSaleController](../../backend/src/main/java/com/campus/shop/controller/AdminAfterSaleController.java) |
| [站内消息](review-message-api.md#5-管理端消息) | `GET /messages`（支持关键词、已读状态、分页）、`POST /messages`（按 `recipient_user_id` 定向发送） | [AdminMessageController](../../backend/src/main/java/com/emall/message/web/AdminMessageController.java) |
| 统计 | [`GET /stats/overview`](#看板交易统计)、`GET /stats/categories` | [AdminStatsController](../../backend/src/main/java/com/campus/shop/controller/AdminStatsController.java) |
| 系统配置 | `GET /configs`、`PUT /configs/{key}`（请求 `{"value":"..."}`） | [AdminConfigController](../../backend/src/main/java/com/campus/shop/controller/AdminConfigController.java) |

管理端基础接口数据结构见 [Dtos.java](../../backend/src/main/java/com/campus/shop/dto/Dtos.java)。前后端交付顺序见[项目进度与下一步](../project-status.md)。

新增或编辑顶级分类时传 `parent_id: 0`，分类状态使用数字 `1`（启用）和 `0`（停用）。商品列表的 `page_size` 上限为 50。运营后台编辑普通商品字段时省略未修改的 `stock_quantity`、`status` 和 `cover_url`（保留原封面与图库），清空封面时显式传 `cover_url: ""`（未改动时须省略该字段，不能传空串）；上下架和日常调库分别走对应的专用接口。

删除商品前须下架。若仍被购物车或订单引用，接口返回 `400 / 40003` 并保留商品和图片。

### 看板交易统计

`GET /api/v1/admin/stats/overview` 的 `data` 在现有字段之外返回以下两项。采用北京时间当天零点至次日零点前的范围。

| 字段 | 统计口径 |
| --- | --- |
| `today_sales_amount_cent` | 按 `orders.paid_at` 汇总支付金额 `total_amount_cent`，单位为分。已退款订单也计入原支付日的支付总额。 |
| `today_order_count` | 按 `orders.created_at` 统计订单笔数，包含待支付与已取消。 |

两项均返回非负整数，无记录时为 `0`。例如，昨天创建且今天支付 2198 分的订单计入今天销售额。今天创建且超时关闭的订单计入今天订单数。待处理售后继续取 `GET /after-sales?status=PENDING&page_size=1` 的 `total`。

### 商品库存流水

`GET /api/v1/admin/products/{id}/stock-logs` 按商品 ID 查询，支持可选的 `type`（`DEDUCT`、`RELEASE`、`SALES`、`ADJUST`）及 `page`、`page_size`。记录按流水 ID 倒序，超页保留总数并返回空列表。一个合法 ID 没有记录时返回空页。

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "list": [
      {
        "id": 2,
        "product_id": 7,
        "order_no": "EM202612020001",
        "type": "DEDUCT",
        "quantity": 2,
        "stock_delta": -2,
        "created_at": "2026-12-02T13:15:30+08:00"
      }
    ],
    "total": 1,
    "page": 1,
    "page_size": 10
  }
}
```

`quantity` 是库存流水的原始业务数量。下单扣减的 `stock_delta` 为负数，取消或超时回补为正数，手工调库为新库存减旧库存，支付销量流水为 `0`。手工调库的 `order_no` 字段为调整单号。非法 ID、分页或类型返回 `40001`，未登录、角色不符、管理员停用分别返回 `40101`、`40301`、`40302`。
