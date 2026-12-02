# 运营后台前端（admin-web）

智能化校园购物系统的运营后台前端模块，负责人：张（zzq1197）。

## 技术栈

Vue 3 + Vite + Vue Router + Pinia + Element Plus + Axios + ECharts（按需引入）。

## 启动与验证

```bash
cd admin-web
npm ci
npm run dev
```

默认端口 `5174`，`/api` 代理至 `http://localhost:8080`（`npm run dev` 与未单独配置 `preview.proxy` 时的本地 `npm run preview` 均复用该代理）。

> **生产部署说明**：`src/api/request.js` 使用相对路径 `/api/v1`。纯静态托管部署 `dist/`（不经过 Vite 代理）时，须与后端同源部署，或通过 Nginx 等反向代理将 `/api/` 转发至后端服务。

```bash
npm test       # 契约与纯函数单元测试（node --test），当前 25 项
npm run build  # 构建生产产物
```

启动冒烟需要两个进程配合，验证的是**构建产物**而不是 dev server：

```bash
npm run build && npm run preview -- --port 4174 --strictPort   # 终端 A
chrome --headless=new --remote-debugging-port=9222 --user-data-dir=<临时目录> about:blank   # 终端 B
npm run smoke                                                  # 终端 C
```

不需要后端：覆盖登录页渲染、受保护路由的守卫重定向（含 `redirect` 参数）、未知路由回落、深链接回退 `index.html`，以及登录页与后续 5 次导航（4 个受保护路由 + 1 个未知路由）全程累积无控制台报错（每条记录带请求路径）。`SMOKE_BASE` 可改被测地址，`SMOKE_CDP` 可改调试端口。部署前的完整回归顺序见[运营后台部署前回归清单](../docs/testing/admin-regression-checklist.md)。

对外演示的页面顺序、讲解口径与「不要承诺的部分」见[运营后台演示动线](../docs/testing/admin-demo-script.md)。演示不等于验收，通过判据仍以回归清单为准。

## 页面与对接状态

| 路由 | 页面 | 对接状态 | 对应后端接口（`/api/v1/admin`） |
| --- | --- | --- | --- |
| `/login` | 后台登录 | 已对接 | `POST /auth/login` |
| `/dashboard` | 数据看板 | 已接入（交易指标三格取自总览字段，待发货笔数取自订单列表；缺字段时按回退与「未接入」降级） | `GET /stats/overview`、`GET /stats/categories`、`GET /orders?status=PENDING_SHIPMENT`、`GET /after-sales?status=PENDING` |
| `/users` | 用户管理 | 已对接（角色调整待联调） | `GET /users`、`PUT /users/{id}/status` |
| `/product/category` | 商品分类 | 已对接 | `GET/POST/PUT/DELETE /categories` |
| `/product/list` | 商品管理 | 已对接（支持树形分类筛选与选择） | `GET/POST/PUT/DELETE /products`、`PUT /products/{id}/status` |
| `/product/stock` | 库存管理 | 已对接（流水待联调） | `GET /products`、`GET /products/low-stock`、`PUT /products/{id}/stock` |
| `/config` | 系统配置 | 已对接（仅支持修改配置值） | `GET /configs`、`PUT /configs/{key}` |
| `/order/list` | 订单管理 | 已对接（列表 / 详情 / 发货 / 按用户筛选） | [`GET /orders`、`GET /orders/{id}`、`POST /orders/{id}/ship`](../docs/api/user-web-order.md#管理端订单查询与发货已实现) |
| `/order/after-sale` | 售后管理 | 已对接（列表 / 状态筛选 / 驳回 / 全额模拟退款） | [`GET /after-sales`、`POST /after-sales/{id}/resolve`](../docs/api/user-web-order.md#管理端售后列表与审核) |
| `/message` | 消息管理 | 待后端交付（页面已禁用无效请求） | 待交付 |

## 目录结构

```text
admin-web/
├── scripts/        契约与纯函数测试（contract.test.mjs）、构建产物启动冒烟（smoke.mjs）
└── src/
    ├── api/        按模块拆分的 Axios 请求封装（auth / stats / users / categories / products / configs / orders）
    ├── components/ 公共提示组件（PendingModuleNotice.vue）
    ├── composables/通用分页与防竞态 Hook（usePagedList.js）
    ├── layout/     AdminLayout.vue 后台布局
    ├── router/     路由表与鉴权守卫
    ├── stores/     admin.js 登录态持久化
    ├── styles/     全局样式
    ├── utils/      format.js（格式化与枚举）与 domain.js（载荷规范化与树形处理）
    └── views/      各业务页面
```

## 自测记录

- `npm test` 通过 25 项契约与工具函数测试，覆盖商品编辑载荷（含封面显式清空与未改动保留）、弹窗异步详情防覆盖守卫、目标库存空值校验、看板总览失败重置、分类字段、父分类限制、分页上限、用户 ID 筛选参数归一化（仅保留正整数）、发货表单校验（去空白、1-64 字符、运单号保持字符串）、可发货状态判定、订单页接口接线（发货须为 POST、含用户 ID 列与详情竞态守卫）、待交付页面的契约提示可解析（文档路径存在、锚点在对应标题中命中）和未交付接口的静态检查。分页组合式函数另有 2 项行为测试：请求失败时返回 `null` 且保留上一次列表与总数，以及两个先后发起的请求中先发后到的响应不会覆盖当前列表。用户 ID 筛选另有一项行为测试：控件 `min` 必须为 0，让 `0` 与负数在 `normalizeUserIdFilter` 处被丢弃，而不是夹成 `1` 去查用户 1。售后状态文案有一项一致性测试：后台的 `AFTER_SALE_STATUS` 必须与 `after_sale_request.status` 的库注释、以及用户端 `AFTER_SALE_STATUS_TEXT` 三处一致，避免同一笔申请在两端一个叫「待审核」一个叫「待处理」。售后审核另有 3 项：只有 `PENDING` 允许审核（`REJECTED` / `REFUNDED` 及空值一律关闭入口）、售后页已接到 `/admin/after-sales` 与 `/{id}/resolve` 且请求体只含结论不带金额、路由与侧栏不再挂 `pending` 标记。优惠券另有一项守卫：已决定不做，`src/views/coupon`、路由与侧栏都不得再出现券入口。看板另有 3 项：交易指标三格都读 `stats/overview` 的新字段（`today_sales_amount_cent` / `today_order_count` / `pending_after_sale_count`），销售额走 `formatPrice` 由分转元、不再直接拼数字；`formatDashboardMetric` 区分「总览接口挂了 → `—`」「字段没上线 → 有回退用回退、否则「未接入」」「字段真的是 0 → 照实显示 `0 笔` / `¥0.00`」；待处理售后保留售后列表 `total` 作为回退，后端字段上线前仍显示真实笔数。
- `npm run build`：Vite 生产构建通过，无分包体积告警。
- 2026-12-01 使用 Chrome、生产构建、Spring Boot 和独立 MySQL 8.0.43 测试库复验。管理员登录、看板图表、分类新增和停用、二级分类商品创建与筛选、商品改名与上架、库存翻页与调库、用户列表和配置修改通过。角色调整与库存流水入口保持禁用，售后、优惠券和消息页面显示待联调提示，访问这些页面时没有发出 API 请求。复验步骤见[运营后台用例](../docs/testing/integration-test-cases.md#运营后台)。
- 2026-12-01 订单管理页接入管理端订单接口：分页列表支持订单号/收货人搜索、状态筛选与用户 ID 筛选（仅正整数，清空或非法值不传参），列表与详情均展示 `user_id`，详情抽屉展示收货信息、商品明细、物流快照与售后信息，发货弹窗录入承运方与运单号并做 1-64 字符校验。详情请求带最新序号守卫，快速切换订单不会被迟到响应覆盖；发货表单校验失败直接返回，不产生未处理 rejection。列表仅在 `PENDING_SHIPMENT` 状态开放发货入口，其余状态禁用并提示原因。构建与 15 项契约测试通过。
- 2026-12-02 用独立 MySQL 和 Chrome 复验了后台查单、发货及用户端查看运单、收货、评价。待发货订单由真实接口准备，以相同物流信息重试发货后，同一订单仅保留一条发货通知。 [联调证据](../docs/project-status.md#联调证据)
- 2026-12-02 售后管理页的契约提示原先指向 `#待实现的售后接口（refunded_amount_cent）`，该锚点在 `docs/api/user-web-order.md` 中并不存在，联调人照着路径打开只能落到文档顶部。已改指 `#售后接口`，并把「契约提示必须能解析到真实文档标题」加进契约测试，避免待交付模块的入口再次失效。
- 2026-12-02 看板补「待处理售后」：`OverviewVO` 没有该字段，改取 `GET /admin/after-sales?status=PENDING&page_size=1` 的 `total`（只取 1 条，用 `total` 计数，不拉整页记录），与售后页工具栏的待审核笔数同源；请求失败显示「—」而不退回 0，避免被读成「没有待处理」。交易指标由三格改四格，顺序为待发货订单 / 待处理售后 / 今日销售额 / 今日订单数，后两格仍为「未接入」，卡片下方写明依赖后端新增统计字段。新增「处理待处理售后」按钮直达 `/order/after-sale`。契约测试增至 24 项，`npm run build` 与 `npm run smoke` 8/8 通过。
- 2026-12-02 售后管理页接入管理端审核接口：分页列表支持状态筛选（待审核 / 已驳回 / 已退款），工具栏显示待审核笔数；只有待审核记录给出「同意退款」与「驳回」，两者都要求二次确认，成功后提示退款金额或驳回结果并刷新列表，失败保留原列表。退款金额由后端按原订单实付金额计算，前端不传金额。侧栏与路由的「待联调」标记同步移除，当时优惠券与消息仍是待交付页（优惠券已于同日由 #49 移出范围，页面与侧栏入口一并删除）。契约测试增至 22 项，构建与 `npm run smoke` 8/8 通过。
- 2026-12-02 售后管理页真库页面级复验（郭代为执行，张的 `IT-AFTER-03` / `IT-AFTER-04`）：Windows / JDK 21 / MySQL 8.0.43 / Chrome 158，后端 jar 用当次源码重建（旧 jar 缺 `AdminAfterSaleController`，售后接口会 404，容易被误读成前端缺陷），用户端关闭 Mock 提交真实申请后在后台页操作，**13 项断言全 PASS**。核对点：工具栏待审核笔数取自 `status=PENDING` 的 `total`（提交后由 1 变 2）、只有待审核行给出操作按钮、驳回二次确认文案含「不可再次申请」、驳回后库中为 `REJECTED` 且有 `resolved_at` 无退款金额、同意退款的确认框写明按原订单实付、退款后库里金额 2198 分等于原实付且订单仍为 `COMPLETED`、已退款行显示金额，全程无控制台报错。执行完毕 `emall_test` 已回 `schema.sql` + `seed.sql` 基线。断言明细见[进度页验证记录](../docs/project-status.md#验证记录)。
- 2026-12-02 看板「交易指标」按饶定下的统一口径接入：今日销售额读 `today_sales_amount_cent`（整数分，前端 `formatPrice` 转成 `¥21.98`）、今日订单数读 `today_order_count`（「N 笔」）、待处理售后读 `pending_after_sale_count`（「N 笔」）。今日按北京时间当天零点至次日零点计算，销售额按支付时间、订单数按下单时间（含待支付与已取消）。三种降级分开处理：总览接口报错显示「—」，接口正常但没有字段显示「未接入」并说明缺哪两格，字段返回 `0` 照实显示 `0 笔` / `¥0.00`。待处理售后保留售后列表 `total` 作为回退，后端字段上线前或对着旧 jar 演示时仍显示真实笔数。契约测试 24 → **25 项**，`npm test` **25/25**、`npm run build` 通过。页面行为用 CDP 在 dev 服务上拦截 `/api/v1/admin/*` 打桩验证，三种情形 **PASS 14 / FAIL 0**：字段齐备（¥21.98 / 7 笔 / 5 笔，且售后取字段而非列表 `total`）、旧 jar 无字段（未接入 / 未接入 / 回退 4 笔 + 缺字段提示）、总览报错（— / — / 售后仍 4 笔 + 顶部告警），全程无控制台报错。
- 2026-12-02 后台部署前回归。`npm test` 17 项通过，`npm run build` 通过；新增 `npm run smoke` 用 CDP 驱动无头 Chrome 跑构建产物，实测 **PASS 8 / FAIL 0**。反向验证：临时把路由守卫的 `redirect` 参数去掉后重新构建，冒烟出现 4 项 FAIL（四个受保护路由均落到不带 `redirect` 的 `/login`），还原后恢复 8/8，说明断言不是空跑。同一轮修掉请求失败时的未处理异常：分页列表失败不再向上抛（保留旧数据），商品、分类、配置、库存、用户与订单页的操作失败只提示、不再产生 `Uncaught (in promise)`。页面级用例需后端与独立库，执行顺序见[运营后台部署前回归清单](../docs/testing/admin-regression-checklist.md)；该批用例随后在 JDK 21、MySQL 8.0.43 独立库与 Chrome 下执行，IT-ADMIN-01 ~ 08 共 78 项断言全部通过。
