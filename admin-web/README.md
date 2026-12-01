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
npm test       # 运行契约与纯函数单元测试（node --test）
npm run build  # 构建生产产物
```

## 页面与对接状态

| 路由 | 页面 | 对接状态 | 对应后端接口（`/api/v1/admin`） |
| --- | --- | --- | --- |
| `/login` | 后台登录 | 已对接 | `POST /auth/login` |
| `/dashboard` | 数据看板 | 已对接（待发货笔数取自订单接口，今日销售额/订单数/待处理售后待接入） | `GET /stats/overview`、`GET /stats/categories`、`GET /orders?status=PENDING_SHIPMENT` |
| `/users` | 用户管理 | 已对接（角色调整待联调） | `GET /users`、`PUT /users/{id}/status` |
| `/product/category` | 商品分类 | 已对接 | `GET/POST/PUT/DELETE /categories` |
| `/product/list` | 商品管理 | 已对接（支持树形分类筛选与选择） | `GET/POST/PUT/DELETE /products`、`PUT /products/{id}/status` |
| `/product/stock` | 库存管理 | 已对接（流水待联调） | `GET /products`、`GET /products/low-stock`、`PUT /products/{id}/stock` |
| `/config` | 系统配置 | 已对接（仅支持修改配置值） | `GET /configs`、`PUT /configs/{key}` |
| `/order/list` | 订单管理 | 已对接（列表 / 详情 / 发货 / 按用户筛选） | [`GET /orders`、`GET /orders/{id}`、`POST /orders/{id}/ship`](../docs/api/user-web-order.md#管理端订单查询与发货已实现) |
| `/order/after-sale` | 售后管理 | 待后端交付（管理端列表与审核接口契约未定稿，页面已禁用无效请求） | 待交付 |
| `/coupon` | 优惠券管理 | 待 P2 范围确认与交付 | 待交付 |
| `/message` | 消息管理 | 待后端交付（页面已禁用无效请求） | 待交付 |

## 目录结构

```text
admin-web/
├── scripts/        契约与纯函数自动化测试（contract.test.mjs）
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

- `npm test` 通过 15 项契约与工具函数测试，覆盖商品编辑载荷（含封面显式清空与未改动保留）、弹窗异步详情防覆盖守卫、目标库存空值校验、看板总览失败重置、分类字段、父分类限制、分页上限、用户 ID 筛选参数归一化（仅保留正整数）、发货表单校验（去空白、1-64 字符、运单号保持字符串）、可发货状态判定、订单页接口接线（发货须为 POST、含用户 ID 列与详情竞态守卫）、待交付页面的契约提示可解析（文档路径存在、锚点在对应标题中命中）和未交付接口的静态检查。另以两个先后发起的分页请求复验，先发后到的响应不会覆盖当前列表。
- `npm run build`：Vite 生产构建通过，无分包体积告警。
- 2026-12-01 使用 Chrome、生产构建、Spring Boot 和独立 MySQL 8.0.43 测试库复验。管理员登录、看板图表、分类新增和停用、二级分类商品创建与筛选、商品改名与上架、库存翻页与调库、用户列表和配置修改通过。角色调整与库存流水入口保持禁用，售后、优惠券和消息页面显示待联调提示，访问这些页面时没有发出 API 请求。复验步骤见[运营后台用例](../docs/testing/integration-test-cases.md#运营后台)。
- 2026-12-01 订单管理页接入管理端订单接口：分页列表支持订单号/收货人搜索、状态筛选与用户 ID 筛选（仅正整数，清空或非法值不传参），列表与详情均展示 `user_id`，详情抽屉展示收货信息、商品明细、物流快照与售后信息，发货弹窗录入承运方与运单号并做 1-64 字符校验。详情请求带最新序号守卫，快速切换订单不会被迟到响应覆盖；发货表单校验失败直接返回，不产生未处理 rejection。列表仅在 `PENDING_SHIPMENT` 状态开放发货入口，其余状态禁用并提示原因。构建与 15 项契约测试通过。
- 2026-12-02 用独立 MySQL 和 Chrome 复验了后台查单、发货及用户端查看运单、收货、评价。待发货订单由真实接口准备，以相同物流信息重试发货后，同一订单仅保留一条发货通知。 [联调证据](../docs/project-status.md#联调证据)
- 2026-12-02 售后管理页的契约提示原先指向 `#待实现的售后接口（refunded_amount_cent）`，该锚点在 `docs/api/user-web-order.md` 中并不存在，联调人照着路径打开只能落到文档顶部。已改指 `#售后接口`，并把「契约提示必须能解析到真实文档标题」加进契约测试，避免待交付模块的入口再次失效。
