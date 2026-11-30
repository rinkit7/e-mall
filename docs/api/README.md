# API v1

## 公共约定

业务接口统一使用 `/api/v1`，成功为 HTTP 200。健康检查独立使用 `GET /api/health`。前端请求封装和代理见 [http.js](../../user-web/src/api/http.js) 与 [vite.config.js](../../user-web/vite.config.js)。

| 项目 | 约定 |
| --- | --- |
| 响应 | `{"code":0,"message":"ok","data":{}}`。失败时 `data` 为 `null`，`message` 可用于用户提示。 |
| 字段 | JSON 和查询参数用 snake_case。接口字段名由各模块契约定义。 |
| 类型 | ID 为 JSON 数字，金额为整数分，布尔用 `true` / `false`。可空字段保留键，空数组为 `[]`。 |
| 时间 | ISO 8601 带 `+08:00`，例如 `2026-11-30T14:49:07+08:00`。 |
| 分页 | `page` 从 1 开始，默认 1，`page_size` 默认 10、上限 50。返回 `{list,total,page,page_size}`。越界参数的处理见模块契约。 |
| 鉴权 | `Authorization: Bearer <token>`。用户和管理员使用各自角色的 JWT，当前默认有效期为 7 天，过期后重新登录。 |

| HTTP | 业务码 | 含义 |
| --- | --- | --- |
| 400 | `40001` | 请求参数无效 |
| 400 | `40002` | 登录账号或密码错误 |
| 400 | `40003` | 业务规则拒绝 |
| 401 | `40101` | 缺少凭证、凭证无效或已过期 |
| 403 | `40301` | 角色不符等权限限制 |
| 403 | `40302` | 账号禁用 |
| 404 | `40401` | 资源不存在，或当前用户无权访问该资源 |
| 409 | `40901` | 学号或手机号已注册 |
| 429 | `42901` | 验证码发送过于频繁 |
| 500 | `50001` | 服务端错误 |

库存不足走 `400 / 40003`。客户端对 `40101` 执行会话过期处理，登录表单对 `40002` 展示错误。各接口的参数、业务规则和例外以模块契约为准。

## 模块索引

| 模块 | 主线实现 |
| --- | --- |
| [认证、个人资料与地址](user-web-auth-user.md) | 注册、登录、资料读写和地址管理。认证入口公开。 |
| [分类与商品](user-web-product.md) | 分类树、商品列表、商品详情，均公开。 |
| [购物车](user-web-cart.md) | 查询、添加、更新数量、移除。 |
| [订单与售后](user-web-order.md) | 创建订单已实现。订单查询、后续动作、履约和售后待实现。 |
| [评价与站内消息](review-message-api.md) | 提交评价、公开查询商品评价、查询消息、标记已读。交易动作触发消息待接入。 |

## 管理端

表中路径相对于 `/api/v1/admin`。登录入口公开，其余接口要求 ADMIN 凭证。首位管理员配置见 [启动说明](../../README.md#2-启动后端)。

| 模块 | 方法和子路径 | 实现 |
| --- | --- | --- |
| 登录 | `POST /auth/login`，请求 `{username,password}` | [AuthController](../../backend/src/main/java/com/campus/shop/controller/AuthController.java) |
| 用户 | `GET /users`，支持 `keyword`、`status` 和分页。`PUT /users/{id}/status` 更新状态。 | [AdminUserController](../../backend/src/main/java/com/campus/shop/controller/AdminUserController.java) |
| 分类 | `GET /categories`、`POST /categories`、`PUT /categories/{id}`、`DELETE /categories/{id}` | [AdminCategoryController](../../backend/src/main/java/com/campus/shop/controller/AdminCategoryController.java) |
| 商品 | `GET /products`、`POST /products`、`GET/PUT/DELETE /products/{id}`。另有 `GET /products/low-stock`、`PUT /products/{id}/status` 和 `PUT /products/{id}/stock`。 | [AdminProductController](../../backend/src/main/java/com/campus/shop/controller/AdminProductController.java) |
| 统计 | `GET /stats/overview`、`GET /stats/categories` | [AdminStatsController](../../backend/src/main/java/com/campus/shop/controller/AdminStatsController.java) |
| 配置 | `GET /configs`、`PUT /configs/{key}`，更新请求为 `{"value":"..."}` | [AdminConfigController](../../backend/src/main/java/com/campus/shop/controller/AdminConfigController.java) |

管理端请求和响应字段见 [DTO 定义](../../backend/src/main/java/com/campus/shop/dto/Dtos.java)。
