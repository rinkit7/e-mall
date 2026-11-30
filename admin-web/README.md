# 运营后台前端（admin-web）

智能化校园购物系统的运营后台前端模块，负责人：张（zzq1197）。

## 技术栈

Vue 3 + Vite + Vue Router + Pinia + Element Plus + Axios + ECharts。

## 启动

```bash
npm install
npm run dev
```

默认端口 5174，`/api` 代理到 `http://localhost:8080`。构建生产版本用 `npm run build`。

## 功能模块

| 路由 | 页面 | 说明 |
| --- | --- | --- |
| `/login` | 后台登录 | 管理员登录，保存 token，支持 redirect |
| `/dashboard` | 数据看板 | 经营指标、订单趋势、状态分布、待办 |
| `/users` | 用户与权限 | 用户列表、启停、角色调整 |
| `/product/category` | 商品分类 | 树形分类维护 |
| `/product/list` | 商品管理 | 增删改、上架下架（元↔分换算在前端） |
| `/product/stock` | 库存管理 | 库存调整与流水查看 |
| `/order/list` | 订单管理 | 订单详情、发货（IT-MAIN-07）、取消 |
| `/order/after-sale` | 售后管理 | 退款审核（仅退款不自动回补库存） |
| `/coupon` | 优惠券管理 | 满减/折扣券维护 |
| `/message` | 消息管理 | 消息查询、发送通知 |
| `/config` | 系统配置 | 键值对配置维护 |

## 接口约定

- 基础路径 `/api/v1`，管理端接口挂 `/api/v1/admin/**`，Bearer Token 鉴权；
- 统一响应体 `{ code, message, data }`，成功 `code = 0`；`40101` 清 token 跳登录，`40301` 无权限提示；
- 金额整数分（`*_cent`），时间 ISO 8601，字段 snake_case，分页 `{ list, total, page, page_size }`；
- 接口路径以 `docs/api/` 下最终契约为准，本工程 `src/api/index.js` 集中封装，便于改路径。

## 目录结构

```
src/
├── api/        接口封装（request.js 拦截器 + index.js 各模块）
├── layout/     AdminLayout.vue 后台布局
├── router/     路由表与权限守卫
├── stores/     admin.js 登录态
├── styles/     全局样式
├── utils/      format.js 金额/时间/状态格式化
└── views/      九个业务页面
```

## 联调说明

上游接口未就绪时可依据契约使用本地 mock（Vite 插件或 MSW），在 `src/api/index.js` 中切换数据来源；接入真实接口后删除替身并在 PR 中说明。
