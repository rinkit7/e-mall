> 当前进度核对至 `main` 的 `f560d17`。下方 v1.2 是 `a1d929c` 时的历史快照。联调以本节及各模块契约为准。

## 当前进度（2026-11-30）

- **基础平台和购物车**：`main` 已包含认证、地址、商品、评价和用户端前端。购物车后端和前端适配分别随 [PR #10](https://github.com/rinkit7/e-mall/pull/10)、[PR #11](https://github.com/rinkit7/e-mall/pull/11) 合入。[购物车契约](../api/user-web-cart.md)中，库存不足返回 HTTP `400`、业务码 `40003`。勾选存用户端本地，加购只校验库存。
- **谢：创建订单已交付**。[PR #14](https://github.com/rinkit7/e-mall/pull/14) 已合入 `main`。用户端通过 `POST /api/v1/orders` 提交 `cart_item_ids` 和 `address_id`。后端计算 `total_amount_cent`，在同一事务内写订单与明细快照、扣减库存并移除已结算条目。订单表为 `orders`，明细为 `sales_order_item`，沿用五个订单状态。订单列表、详情、取消、模拟支付、发货、确认收货和售后仍待交付，相关用户端页面可能使用 Mock。售后状态单独展示，枚举待确认。
- **饶：站内消息已交付**。[PR #15](https://github.com/rinkit7/e-mall/pull/15) 已合入 `main`，实现 `GET /api/v1/messages` 和 `POST /api/v1/messages/{message_id}/read`，并补了二级分类和已完成未评价的订单明细。订单通知服务已提供，支付、发货和售后动作接入通知仍待联调。[评价与消息契约](../api/review-message-api.md)
- **张：运营后台在复核**。[PR #16](https://github.com/rinkit7/e-mall/pull/16) 已提交 `admin-web/`，尚未合入 `main`。[首轮复核留言](https://github.com/rinkit7/e-mall/pull/16#issuecomment-7280470783)聚焦商品编辑、库存、系统配置和看板。新版尚待复验。全后台的真实接口联调也待完成，包括订单、售后、用户、优惠券及消息页面。
- **数据库联调**：当前 `schema.sql` 会清表并重建，仅用于空库初始化或本地开发库重置。已有数据的共享库应先备份、核对现有表结构和已应用的迁移，再依[数据库设计](../database/design.md)选择适用脚本。`001` 处理订单表名及明细结构，`002` 处理基础平台整合，两者都不创建 `cart_item` 或 `user_message`。按[初版建表脚本](https://github.com/rinkit7/e-mall/blob/769356f/docs/database/sql/schema.sql)建立的库已包含两张表；实际缺表的历史库由数据库负责人核对后补充增量迁移。
- 公共接口格式见[接口总约定](../api/README.md)，剩余工作和交付状态见[待交付后端任务](pending-backend-tasks.md)。

## 历史快照（`a1d929c`）

> 本节记录 `a1d929c` 当时的状态。下文的「当前」和「待合入」只适用于该时点。购物车、创建订单、站内消息、评价测试数据及建表脚本的后续变化见上方「当前进度」。

# 团队技术对齐文档

| 项 | 内容 |
| --- | --- |
| 版本 | v1.2（2026-11-30，饶对照 main `a1d929c` 与 `fix/user-web/cart-contract` 复核） |
| 维护 | 郭（用户端前端），接口口径部分由朱复核 |
| 依据 | `README.md`、`AGENTS.md`、`docs/database/design.md`、`docs/database/sql/schema.sql`、`docs/database/sql/migrations/`、`docs/api/review-message-api.md` v0.3、`docs/testing/integration-test-cases.md` |
| 用途 | 开工前对齐一次口径，避免字段名和返回结构返工。争议以本文「已确认」栏为准，未确认项标了负责人 |

---

## 0. 怎么用这份文档

- **接口口径（第 3 节）**：所有人照抄，不要各自解释。前端写进常量文件，后端写进统一返回包装。
- **字段缺口（第 5 节）**：v1.1 列出的 4 个缺口已在 main 补齐，本节留档并记录尚待确认的事项。
- **依赖关系（第 7 节）**：判断自己现在能不能开工、被谁卡住。
- **待确认（第 8 节）**：按负责人认领，确认后把结论回填本文并升版本号。

---

## 1. 现状快照

| 维度 | 实际数字（对照 main `a1d929c`） |
| --- | --- |
| `main` 提交 | 17 次（HEAD `a1d929c`） |
| 分支 | 13 条（`main` + 12 条功能分支） |
| 后端代码 | `backend/` 79 个 Java 文件：朱的 `com.campus.shop`（认证、用户、地址、商品、管理端共 8 个 Controller）已合入 main；饶的 `com.emall.review`（评价 2 个接口）已合入 main；**消息 2 个接口在 `feat/message/read-status`，尚未合并**；谢的交易模块在 `feat/order/trade`，尚未合并 |
| 前端代码 | `user-web/` 41 个文件，约 5400 行，14 个页面已实现，PR `fix/user-web/cart-contract` 待合并；`admin-web/` 尚未创建 |
| 数据库 | `schema.sql` 10 张表 + `migrations/` 1 个迁移脚本，`seed.sql` 全部表有种子数据；`user_account.student_no / phone`、`user_address.is_default / campus / building / room`、`product.original_price_cent` 均已在 main |
| 接口契约 | 评价与消息 4 个接口有契约（`review-message-api.md` v0.3 草案），朱的 12 个接口有 `user-web-auth-user.md` / `user-web-product.md`，谢的 15 个接口待补 |

**一句话**：认证、商品、地址、评价四块已能在 main 上真实联调；购物车、订单、售后、消息四块后端尚未合并，用户端靠 Mock 降级保证可点。当前瓶颈是**谢的接口契约与合并时序**。

### 已合并的提交

| 提交 | 内容 |
| --- | --- |
| `feat(db): add initial schema and integration drafts` | 10 张表 + 种子数据 + 评价消息契约 + 集成测试用例 |
| `feat(platform): bootstrap Spring Boot backend` | 后端骨架 + 健康检查 |
| `docs(team): align API v1 contract and integration cases` | 契约对齐 /api/v1，错误码统一 |

---

## 2. 目录归属与责任人

| 目录 / 文件 | 责任人 | 说明 |
| --- | --- | --- |
| `backend/` 整体框架、认证、用户、地址、商品 | 朱 | 工程结构、`pom.xml`、过滤器、统一响应包装 |
| `backend/` 交易、订单、售后、物流 | 谢 | 购物车、订单状态机、支付、退款 |
| `backend/` 评价、消息、智能推荐 | 饶 | 已有契约；评价已合入 main，消息在 `feat/message/read-status` 待合并 |
| `user-web/` | 郭 | 用户端，14 个页面 |
| `admin-web/` | 张 | 运营后台，**目录尚未创建** |
| `docs/database/` | 饶 | 表结构、种子数据，**任何 DDL 变更由饶落笔** |
| `docs/api/` | 各契约提供方 | 新增契约请在此目录建文件 |
| `docs/testing/` | 饶 | 集成测试用例与报告 |

> **规则**：`schema.sql` 只由饶修改。任何人发现字段缺失，提给饶，不要自己改。

---

## 3. 全局接口口径（已统一，照抄即可）

以下口径已在 `review-message-api.md` v0.3 中定稿，朱与饶已对齐，**不再是草案**。

### 3.1 路径与代理

| 项 | 值 |
| --- | --- |
| 基础路径 | `/api/v1` |
| 版本策略 | 只有破坏性变更升 `v2`；新增字段或接口不升版本 |
| 开发代理 | Vite `server.proxy['/api'] → http://localhost:8080`，**不做 rewrite** |
| 生产代理 | Nginx `location /api/ { proxy_pass http://backend:8080; }` |
| 后端映射 | `server.servlet.context-path=/api` + Controller 写 `/v1/**` |

前端 axios 的 `baseURL` 设为 `/api/v1`，单次请求只写 `/messages`、`/products/101` 这样的资源路径。

### 3.2 统一响应结构

所有业务接口返回 `{ code, message, data }`，**成功统一 HTTP 200 + `code: 0`**（不使用 201/204）。

```json
{ "code": 0, "message": "ok", "data": {} }
```

- 失败时 `data` 恒为 `null`，`message` 可直接用于 toast 展示。
- 数组为空返回 `[]`；可选字段为空保留 key 并返回 `null`。
- 早期文档写的 `msg` 已废弃，统一用 `message`。

### 3.3 错误码表（规则：业务码 = HTTP × 100 + 序号）

| HTTP | 业务码 | 场景 |
| --- | --- | --- |
| 200 | 0 | 成功 |
| 400 | 40001 | 参数非法 |
| 400 | 40002 | 账号或密码错误（**仅登录接口**） |
| 400 | 40003 | 业务规则不通过（地址超 20 条、验证码错、未收货就评价、重复评价） |
| 401 | 40101 | 未登录 / token 非法 / token 过期 |
| 403 | 40301 | 无权限（如用户端 token 调管理端接口） |
| 403 | 40302 | 账号被禁用 |
| 404 | 40401 | 资源不存在**或不属于当前用户**（不区分，防探测） |
| 409 | 40901 | 学号或手机号已注册 |
| 409 | 40911 | 库存不足（**谢提的草案，待朱核对错误码表后定稿**） |
| 429 | 42901 | 请求过于频繁 |
| 500 | 50001 | 服务端错误 |

> ⚠️ **前端必须区分 40002 和 40101**：登录失败用 `40002`，只在 `40101` 时清 token 跳登录。否则用户在登录页输错密码会被当作"会话过期"再踢一次，还会清掉正在填的表单状态。

### 3.4 认证

| 项 | 值 |
| --- | --- |
| 请求头 | `Authorization: Bearer <token>` |
| Token | JWT，有效期 7 天（`expires_in: 604800`），**本期不做 refresh token** |
| 过期处理 | 清 token → 跳 `/login?redirect=...` |
| 路由守卫 | **只判断 token 是否存在**，不解析 JWT、不判过期（避免前后端时钟不一致误拦） |
| 两端隔离 | 用户端 token 调管理端接口返回 `403 / 40301` |
| 身份来源 | 服务端从 JWT 取 `user_account.id`，接口**不接受 `userId` 参数**（防伪造） |

公开接口（不要求登录）：商品分类、商品列表、商品详情、查询商品评价。
需登录接口：购物车、订单、售后、消息、地址、个人中心、提交评价。

### 3.5 分页

| 项 | 值 |
| --- | --- |
| 请求参数 | `page`（从 1 开始，默认 1）、`page_size`（默认 10，**上限 50**） |
| 响应结构 | `{ list, total, page, page_size }` |
| 超页处理 | `list` 返回 `[]`，不算错误 |
| 排序 | 评价按发表时间倒序，消息按创建时间倒序，商品待定 |

> 上限 50 已由郭确认，饶可据此定稿（原 `review-message-api.md` 2.4 节标注的"待与郭确认"已解决）。
> 旧版契约里的 `pageSize` 和 `pages` 字段已废弃。

### 3.6 字段与时间

| 项 | 值 |
| --- | --- |
| 命名 | 全部 **snake_case**，前端**不做驼峰映射** |
| 金额 | 整数**分**，字段以 `_cent` 结尾，前端 `(v/100).toFixed(2)` |
| 标识符 | 自增 `BIGINT`，JSON 中按 number 输出（不用雪花 ID，避免 JS 精度丢失） |
| 时间 | ISO 8601 带时区，如 `2026-11-29T15:30:00+08:00` |
| 商品状态 | 仅 `ON_SALE` / `OFF_SALE`。**售罄不是状态**，看 `stock_quantity === 0` |

旧版契约的 `yyyy-MM-dd HH:mm:ss` 已废弃。

---

## 4. 数据模型关键口径

### 4.1 十张表

| 表 | 主键 | 关键约束 |
| --- | --- | --- |
| `user_account` | `id` | `login_name` 唯一，`role` CHECK(USER/ADMIN) |
| `user_address` | `id` | 外键 `user_id` |
| `product_category` | `id` | — |
| `product` | `id` | 外键 `category_id`，`price_cent`/`stock_quantity` 非负，`status` CHECK |
| `cart_item` | `id` | **UNIQUE(user_id, product_id)** 防重复加购，`quantity > 0` |
| `orders` | `id` | `order_no` 唯一，`status` CHECK 五种，`total_amount_cent >= 0` |
| `sales_order_item` | `id` | 外键 `order_id` → `orders.id` / `product_id`，`sku_id` 与 `product_cover_url` 可空，`quantity > 0` |
| `after_sale_request` | `id` | 外键 `order_id`，**`status` 暂无 CHECK**，`refunded_amount_cent >= 0` |
| `product_review` | `id` | **UNIQUE(order_item_id)** 一条明细只能评一次，`rating` CHECK 1–5 |
| `user_message` | `id` | 外键 `recipient_user_id`，`read_at` 空即未读 |

> ⚠️ **表名变更（2026-11-30）**：订单主表已由 `sales_order` 改名为 **`orders`**，明细表仍叫 `sales_order_item`。所有外键（`sales_order_item.order_id`、`after_sale_request.order_id`、`user_message.order_id`）均指向 `orders.id`。
>
> **写代码的人注意**：如果你本地是 11-30 之前克隆的，`schema.sql` 还是旧表名，必须先 `git pull`。历史库按 `migrations/001_align_order_schema.sql` 迁移（加列 → 改名，两条 DDL 分别生效，失败可单独补执行）。

### 4.2 四条硬规则

1. **金额只存分，不存元**。任何浮点运算都会在结算金额上出问题。
2. **订单是快照**。`recipient_name`、`recipient_phone`、`address_line`、`product_name`、`product_cover_url`、`unit_price_cent` 都在下单时写入，之后商品改价、地址修改、商品下架、封面换图都不影响历史订单展示。老库迁移后历史明细的 `product_cover_url` 为 `NULL`，前端要做空值兜底。
3. **结算金额以后端计算为准**。前端只负责展示，不把本地算的金额当权威值提交（见第 8 节，此条待谢最终确认）。
4. **购物车勾选状态不入库**。由前端按「设备 + 登录账号」本地保存，结算时只提交勾选的购物车条目 ID；后端校验条目归属并重新读取价格和库存。因此**不要给 `cart_item` 加 `checked` 字段**，这是 design.md 已定的事。

### 4.3 状态枚举

**订单状态**（`orders.status`，谢已确认沿用五种）

| 值 | 含义 |
| --- | --- |
| `PENDING_PAYMENT` | 待支付 |
| `PENDING_SHIPMENT` | 待发货 |
| `PENDING_RECEIPT` | 待收货 |
| `COMPLETED` | 已完成 |
| `CANCELLED` | 已取消 |

> 「售后中」「已退款」**不新增订单状态**，用 `after_sale_request.status` 在旁边单独展示。例如订单已完成后退款成功，订单仍显示"已完成"，旁边标"已退款"。

**售后状态**（`after_sale_request.status`，**草案，谢未定稿**）

| 值 | 含义 |
| --- | --- |
| `PENDING` | 待审核 |
| `REJECTED` | 已驳回 |
| `REFUNDED` | 已退款 |

首版按模拟退款处理：审核通过即直接进入 `REFUNDED`。

### 4.4 数据库初始化与迁移

| 场景 | 做法 |
| --- | --- |
| 空库新建 | 依次执行 `schema.sql` → `seed.sql`，订单主表直接建为 `orders` |
| 已有旧 `sales_order` 的库 | 备份并暂停写入 → 执行 `migrations/001_align_order_schema.sql` → 核对订单与明细数量、`SHOW CREATE TABLE` 确认外键指向 `orders.id` → 再部署新代码 |
| 迁移中途失败 | 两条 DDL 分别生效：若已加列、改名失败，排除重名冲突后单独补执行 `RENAME TABLE` |

> 迁移脚本由饶维护。**任何 DDL 变更都要走 `migrations/` 增量脚本，不要直接改 `schema.sql` 让队友重建库**——否则历史数据丢失。

---

## 5. 字段缺口（v1.1 提出，已在 main 补齐）

v1.1 时朱的接口契约里出现了 4 个字段，`schema.sql` 没有。**对照 main `a1d929c`：4 个字段均已加入 `schema.sql`，并带唯一约束 / CHECK。** 表格留档，便于核对。

| # | 字段 | 谁提出 | 用在哪 | 现状 |
| --- | --- | --- | --- | --- |
| 1 | `user_account.student_no` | 朱 | 注册（学号必填）、40901 学号已注册 | ✅ 已加列 + `uk_user_student_no` |
| 2 | `user_account.phone` | 朱 | 注册、短信验证码、40901 手机号已注册 | ✅ 已加列 + `uk_user_phone` |
| 3 | `user_address.is_default` | 朱 | 「设默认地址」接口、结算页默认选中 | ✅ 已加列；同表还补了 `campus / building / room` 结构化字段 |
| 4 | `product.original_price_cent` | 朱 | 商品详情页划线价 | ✅ 已加列 + 非负 CHECK |

### 需要一并确认的三件事（结论）

**① `login_name` 和 `student_no` 是什么关系？** 结论：**两列并存**。`login_name` 仅作唯一登录标识（注册时后端写 `student:<学号>`），登录接口按**学号或手机号**匹配（A3 契约），`login_name` 不对外暴露。

**② `student_no` 和 `phone` 唯一约束**：✅ 已加（见上表）。两列都允许 `NULL`，唯一索引对 `NULL` 不生效，首版注册时两者都必填，暂无影响。

**③ 默认地址的唯一性**：MySQL 不支持「每个用户最多一条 `is_default=1`」的部分唯一索引。由业务层事务保证（设默认时先把该用户其余地址置 0），这是**约定而非约束**，不要绕过接口直接改库。

### 另外两处小问题

- `user_address` 没有 `created_at` / `updated_at`，地址列表想按创建时间排序时无字段可用。
- `after_sale_request.status` 是唯一裸奔的枚举字段（其余都有 CHECK）。等谢定稿枚举值后补 CHECK，否则前端按某套值写死后再改成本很高。

---

## 6. 契约覆盖矩阵

| 模块 | 接口数 | 提供方 | 契约状态 | 消费方 |
| --- | --- | --- | --- | --- |
| 认证（sms-code / register / login / users/me） | 4 | 朱 | ✅ 已有文档 | 郭、张 |
| 收货地址（列表/新增/编辑/删除/设默认） | 5 | 朱 | ✅ 已有文档 | 郭 |
| 商品（分类/列表/详情） | 3 | 朱 | ✅ 已有文档 | 郭、张 |
| 购物车（列表/加购/改量/删除/勾选） | 5 | 谢 | ❌ 无契约 | 郭 |
| 订单（创建/列表/详情/取消/模拟支付） | 5 | 谢 | ❌ 无契约 | 郭、张 |
| 售后（申请/查询/状态） | 3 | 谢 | ❌ 无契约 | 郭、张 |
| 物流（发货/录入运单） | 2 | 谢 | ❌ 无契约 | 张 |
| 评价与消息 | 4 | 饶 | ✅ v0.3 已定稿 | 郭、张 |
| 推荐 | 1–2 | 饶 | ❌ 无契约 | 郭 |
| 报表统计 | 若干 | 朱 | ❌ 无契约 | 张 |

**结论**（对照 main `a1d929c`）：朱的认证 / 地址 / 商品 12 个接口和饶的**评价 2 个接口**已在 main 可用；饶的**消息 2 个接口在 `feat/message/read-status`，尚未合并**；**谢的 15 个接口（含物流 2 个）全部没有契约，也未合并**，这是阶段 3 的最大风险，建议谢优先补一版草案（哪怕是表格形式）。

---

## 7. 依赖关系

```
朱（认证 + 商品 + 平台）
  ├── 郭：用户端登录、商品页、地址页 依赖朱的 12 个接口
  ├── 张：后台登录、商品管理 依赖朱的接口与权限
  └── 谢：交易需要读商品价格和库存 → 依赖朱的库存接口口径
        └── 郭：购物车、下单、支付、售后 依赖谢的 15 个接口
              └── 饶：评价需要订单归属与"已收货"判定 → 依赖谢的订单状态口径
                    └── 郭：评价页 依赖饶的契约（已就绪）
```

**关键路径**：朱的认证 → 谢的订单状态 → 饶的评价资格判定 → 郭的评价页。
**当前卡点**：谢的订单状态口径未定，导致饶的提交评价「场景 4」只能用临时口径编码。

---

## 8. 待确认清单

### 朱

| 事项 | 影响 |
| --- | --- |
| ~~第 5 节 4 个字段缺口~~ ✅ 已在 main 补齐；`login_name` 与 `student_no` 并存，登录按学号 / 手机号 | — |
| 库存不足错误码是否为 `409 / 40911`（谢提的草案） | 前端错误提示文案与分支判断 |
| 时区确认为 `+08:00` 后写入部署说明 | 所有时间字段的序列化 |

### 谢

| 事项 | 影响 |
| --- | --- |
| **15 个接口的契约（购物车 5、订单 5、售后 3、物流 2）** | 阶段 3 全部页面无法联调 |
| 下单响应金额字段名：`total_amount_cent` 还是 `totalAmountCent` | 与朱的 snake_case 规则冲突，现按 `total_amount_cent` 实现 |
| 库存扣减时点（下单时 or 支付时） | 结算页库存提示的时机与错误码 |
| 应付金额是否完全由后端计算（前端只传购物车条目 ID + 地址 ID） | 前端是否可以本地算金额 |
| 售后状态枚举定稿，补 `after_sale_request.status` 的 CHECK | 售后页状态渲染 |
| 是否按整单申请售后 | 售后页面表单结构 |

### 饶

| 事项 | 影响 |
| --- | --- |
| ~~第 5 节的 DDL 变更~~ ✅ 已完成 | — |
| `schema.sql` 增加 `DROP TABLE IF EXISTS`（当前不幂等，`seed.sql` 显式指定主键，重复执行必报错） | 新人复现环境会卡住 |
| `seed.sql` 是否补充"已收货未评价"明细（饶自己在契约第 6 节提出的需求） | 评价接口的正向用例。当前 main 的 `seed.sql`：订单 2 已完成，但明细 3 已有评价，**没有已收货未评价的明细**；真实后端下正向评价只能走完整下单流程，而订单接口尚未合并，暂时只能靠 Mock 覆盖 |

### 郭（已处理，留档）

| 事项 | 结论 |
| --- | --- |
| `page_size` 上限 50 | ✅ 确认可行 |
| 评价列表昵称是否脱敏、是否需要头像 | 待定，首版直接展示 `display_name` |
| 消息列表是否需要 `order_no` | 待定，首版用 `order_id` 跳转 |

### 张

| 事项 | 影响 |
| --- | --- |
| 后台是否需要评价管理、全员消息群发接口 | 饶的契约第 8 节暂列"不纳入首版"，若要需另立契约 |
| `admin-web` 目录何时创建 | 里程碑 1 验收项 |

---

## 9. 里程碑与联调顺序

| 阶段 | 验收标准 | 当前状态 |
| --- | --- | --- |
| 1. 基础搭建 | 环境能启动、数据库能初始化、两端框架可运行 | 后端 ✅ / 数据库 ✅ / 用户端 ⏳（PR 待合并）/ **后台 ❌ 未创建** |
| 2. 登录与商品 | 后台可上架商品；用户可登录、浏览、管理地址 | 待朱的前端联调 |
| 3. 交易与履约 | 同一订单可从下单流转到收货，取消和售后可单独验证 | **被谢的契约阻塞** |
| 4. 扩展与交付 | 优惠券、评价、消息、推荐、报表 + 回归测试 | 未开始 |

**联调顺序建议**（避免互相等）：

1. 朱先交付认证 + 商品，郭和张同时接（两人都依赖这块）
2. 谢交付购物车 + 下单，郭接交易链路
3. 谢交付订单状态 + 售后，饶接评价资格判定
4. 最后接推荐和报表

---

## 10. 每人交付物

README 明确要求每人交**三样**，不是只交代码：

| 成员 | 代码 | 说明文档 | 自测结果 |
| --- | --- | --- | --- |
| 朱 | `backend/` 平台与商品模块 | 接口契约 + 部署说明 | 接口自测 + 部署复现记录 |
| 谢 | `backend/` 交易模块 | 交易契约 + 状态机说明 | 状态流转与异常分支自测 |
| 饶 | SQL + 评价消息 + 智能 | 数据库设计 + 测试报告 | 集成测试报告 |
| 郭 | `user-web/` | 页面说明（每页对哪些接口、哪些状态） | 各阶段自测记录 |
| 张 | `admin-web/` | 页面说明 | 后台功能自测 |

禁止事项：
- 提交 `node_modules/`、`dist/`、`.env`、IDE 配置（根 `.gitignore` 已就绪）
- 直接推 `main`、强推共享分支
- 自己提 PR 自己合并

---

## 11. 协作流程

| 项 | 规范 |
| --- | --- |
| 分支名 | `<类型>/<模块>/<简述>`，如 `feat/user-web/scaffold`、`fix/order/cancel-stock` |
| 模块名 | `db` / `order` / `user-web` / `admin-web` / `platform` / `intelligence` / `team` |
| 提交消息 | `<类型>(<模块>): <动作>`，如 `feat(user-web): bootstrap Vue app` |
| 提交前 | `git status --short` 检查范围；`git diff --cached --check` 检查空白 |
| PR 正文 | 写明做了什么 / 如何验证 / 影响哪些接口或数据库 / 谁需要联调 |
| PR 复核 | **至少一位组员复核**才能合并；涉及公共框架、数据库、接口或交易状态时，对应模块负责人必须参与 |
| 合并收尾 | **PR 合并后必须立即删除远端功能分支**，本地同步执行 `git fetch --prune` 并删除已合并分支；后续改动从最新 `main` 重新拉分支 |
| Issue | 接口契约待确认、缺陷、跨模块阻塞都开 Issue 留痕 |

### 进度同步格式（AGENTS.md 第 39–46 行）

```text
任务和负责人
分支或提交
已完成
验证命令和结果
待联调或当前阻塞
下一步和对接人
```

---

## 12. 变更记录

| 版本 | 日期 | 作者 | 说明 |
| --- | --- | --- | --- |
| v1.0 | 2026-11-30 | 郭 | 首版：汇总现状、统一接口口径、指出 4 个字段缺口与契约覆盖情况 |
| v1.1 | 2026-11-30 | 郭 | 按远端 main 核对后修订：订单表改名 `orders`、明细新增 `sku_id` 与 `product_cover_url`、补数据库迁移机制、补「购物车勾选不入库」约定 |
| v1.2 | 2026-11-30 | 饶 | 对照 main `a1d929c` 复核：4 个字段缺口已在 main 补齐、后端现状更新（认证 / 地址 / 商品 / 评价已合入，消息与交易未合入）、用户端 14 页已实现；MVP 已知问题见 `docs/testing/user-web-mvp-known-issues.md` |
