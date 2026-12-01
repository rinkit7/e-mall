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

默认端口 `5174`，`/api` 代理至 `http://localhost:8080`。

```bash
npm test       # 运行契约与纯函数单元测试（node --test）
npm run build  # 构建生产产物
```

## 页面与对接状态

| 路由 | 页面 | 对接状态 | 对应后端接口（`/api/v1/admin`） |
| --- | --- | --- | --- |
| `/login` | 后台登录 | 已对接 | `POST /auth/login` |
| `/dashboard` | 数据看板 | 已对接（交易指标待接入） | `GET /stats/overview`、`GET /stats/categories` |
| `/users` | 用户管理 | 已对接（角色调整待联调） | `GET /users`、`PUT /users/{id}/status` |
| `/product/category` | 商品分类 | 已对接 | `GET/POST/PUT/DELETE /categories` |
| `/product/list` | 商品管理 | 已对接（支持树形分类筛选与选择） | `GET/POST/PUT/DELETE /products`、`PUT /products/{id}/status` |
| `/product/stock` | 库存管理 | 已对接（流水待联调） | `GET /products`、`GET /products/low-stock`、`PUT /products/{id}/stock` |
| `/config` | 系统配置 | 已对接（仅支持修改配置值） | `GET /configs`、`PUT /configs/{key}` |
| `/order/list` | 订单管理 | 待后端交付（页面已禁用无效请求） | 待交付 |
| `/order/after-sale` | 售后管理 | 待后端交付（页面已禁用无效请求） | 待交付 |
| `/coupon` | 优惠券管理 | 待 P2 范围确认与交付 | 待交付 |
| `/message` | 消息管理 | 待后端交付（页面已禁用无效请求） | 待交付 |

## 目录结构

```text
admin-web/
├── scripts/        契约与纯函数自动化测试（contract.test.mjs）
└── src/
    ├── api/        按模块拆分的 Axios 请求封装（auth / stats / users / categories / products / configs）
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

- `npm test`：7 项契约与工具函数测试全部通过（覆盖商品编辑不回写未修改库存/状态、分类 `parent_id=0` 与数字状态 `1/0`、防环形分类树、分页上限与防竞态、未交付路由静态审计）。
- `npm run build`：Vite 生产构建通过，无分包体积告警。
- 真实 MySQL + Spring Boot 端到端联调需在启动后端服务后执行验收。
