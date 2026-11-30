# 用户端页面说明（user-web）

| 项 | 内容 |
| --- | --- |
| 版本 | v1.0（2026-11-30） |
| 负责人 | 郭（用户端前端） |
| 对应代码 | `user-web/src/` |
| 口径依据 | `docs/api/review-message-api.md` v0.3、`docs/api/README.md`、`docs/api/user-web-cart.md`、`docs/database/design.md` |

本文件是 README 要求的「接口或页面说明」交付物：每个页面对应哪些接口、有哪些状态、错误码怎么处理、数据来自哪里。

> 当前主线已有认证、地址、分类、商品、购物车和评价接口。订单、售后、消息等接口仍需交付，页面可降级到 `src/mock/service.js`，降级时顶部显示「演示数据」。

## 一、页面清单

| 路由 | 页面 | 主要接口 | 是否需登录 | 数据来源 |
| --- | --- | --- | --- | --- |
| `/` | 首页 | `GET /categories`、`GET /products` | 否 | 真实接口优先 |
| `/category` | 分类 | `GET /categories`、`GET /products?category_id=` | 否 | 真实接口优先 |
| `/search` | 搜索 | `GET /products?keyword=` | 否 | 真实接口优先 |
| `/product/:id` | 商品详情 + 评价列表 | `GET /products/{id}`、`GET /products/{id}/reviews`、`POST /cart/items` | 否（加购需登录） | 评价：**真实接口优先** |
| `/cart` | 购物车 | `GET/PUT/DELETE /cart/items` | 是 | 真实接口优先 |
| `/checkout` | 结算 | `GET /users/me/addresses`、`POST /orders` | 是 | Mock |
| `/orders` | 订单列表 | `GET /orders?status=` | 是 | Mock |
| `/orders/:id` | 订单详情 + 评价入口 | `GET /orders/{id}`、取消/支付/收货、`POST /order-items/{id}/review` | 是 | 订单 Mock；**评价真实接口优先** |
| `/aftersale` | 售后申请与记录 | `POST /after-sales`、`GET /after-sales`、`GET /orders` | 是 | Mock |
| `/messages` | 消息中心 | `GET /messages?read_state=`、`POST /messages/{id}/read` | 是 | Mock |
| `/profile` | 个人中心 | `GET /users/me` | 是 | 真实接口优先 |
| `/address` | 收货地址 | `/users/me/addresses` 五个接口 | 是 | 真实接口优先 |
| `/login` | 登录 | `POST /auth/login` | 否（已登录跳首页） | 真实接口优先 |
| `/register` | 注册 | `POST /auth/sms-code`、`POST /auth/register` | 否 | 真实接口优先 |

## 二、页面状态与错误码处理

| 页面 | 状态 / 分支 | 处理方式 |
| --- | --- | --- |
| 商品卡片 | `ON_SALE` / `OFF_SALE` / 售罄 | 售罄由 `stock_quantity === 0` 判断，**没有 SOLD_OUT 状态**（朱的口径）；下架与售罄都禁用加购 |
| 商品详情 | 评价汇总 | `summary.average_rating` 保留一位小数、`review_count` 为全量；`rating` 过滤只影响 `total` 与列表，不影响 summary |
| 购物车 | 勾选 | 勾选状态存 `localStorage`，键 `emall_cart_checked_<userId>`，不入库；结算只提交勾选的条目 id |
| 结算 | 金额 | 展示值仅供预览，提交只传 `cart_item_ids` + `address_id`，应付金额以后端返回为准 |
| 订单详情 | 五种状态 | `PENDING_PAYMENT` 可取消/支付；`PENDING_SHIPMENT` 仅演示模式显示「模拟发货（演示）」；`PENDING_RECEIPT` 可确认收货；`COMPLETED` 可评价、可申请售后；售后状态以标签附加展示，不改变订单状态 |
| 订单详情 | 评价入口 | 仅 `COMPLETED` 且该明细 `reviewed === false` 时显示「评价」按钮 |
| 消息中心 | `read_state` | `all` / `unread` / `read` 三态；未读数用 `read_state=unread` 的 `total`，不调用独立接口（契约第 8 节首版不提供） |
| 消息中心 | 已读 | 点击标记已读，幂等，重复点击不刷新 `read_at`；`order_id` 非空才显示「关联订单」并跳订单详情 |

**错误码统一处理**（`src/api/http.js` + 各页面 toast）：

| 业务码 | HTTP | 处理 |
| --- | --- | --- |
| `40002` | 400 | 登录页提示「账号或密码错误」，**不触发全局登出**（朱强调的坑） |
| `40101` | 401 | 清 token → 跳 `/login?redirect=`，页面不做二次处理 |
| `40003` | 400 | 直接展示后端 message（如「订单确认收货后才能评价」「该商品已评价」），前端不写死文案 |
| `40401` | 404 | 展示后端 message；评价明细/他人订单统一按「不存在」提示 |
| `40003` | 400 | 购物车库存不足或商品下架，展示后端 message |

## 三、评价模块的字段口径（对应用户端展示联调项 4）

| 事项 | 采用方案 | 说明 |
| --- | --- | --- |
| 昵称脱敏 | 不脱敏，直接展示 `author_display_name` | 首版无手机号等敏感字段 |
| 头像 | 不做 | `user_account` 无头像字段，契约也未提供 |
| 分页上限 | 50 | 与饶确认 |
| 消息列表补充字段 | 不补 `order_no`、不补消息类型 | `order_id` 足够跳转订单详情 |
| 未读数获取 | `GET /messages?read_state=unread` 的 `total` | 不新增接口 |

## 四、已知限制

1. 评价模块可用真实接口，但**种子数据缺少「已完成且未评价」的订单**（`integration-test-cases.md` 第 3 节数据缺口 1）。Mock 里补了订单 3（订单号 `EM202611240003`）及其明细 4 仅用于演示，`seed.sql` 补齐后可删除。
2. **「模拟发货（演示）」是临时入口**：发货属于运营后台（张）的动作，用户端没有对应接口；缺了它，用户端下单后永远到不了「已完成」，评价功能无法演示。仅在 `VITE_USE_MOCK=true` 时出现，`shipOrderDemo()` 在 `MOCK_FALLBACK=false` 时直接拒绝，不会污染真实链路。
3. 订单、售后、消息接口尚未合入主线。Mock 数据与真实数据混用时需留意页面上的演示提示，详见[已知问题](../testing/user-web-mvp-known-issues.md)。
4. 推荐位与优惠券没有契约，首页只留占位，不造假数据。

## 五、自测入口

`npm run test:smoke`（脚本 `scripts/smoke.mjs`，CDP 驱动无头 Chrome，32 项断言，覆盖路由渲染、登录拦截、下单到评价的完整链路、售后与消息）。运行前置见 `user-web-selftest.md` 第三节。
