# user-web · 用户端前端

智能化校园购物系统的用户端（买家侧），负责人：郭。

## 技术栈

Vue 3 + Vite + Vue Router + Pinia + Axios

## 启动

```bash
# 先装依赖（需要能访问 npm 源）
npm install

# 启动开发服务器，默认 http://localhost:5173
npm run dev
```

后端未启动时页面依然可以打开，但接口调用会失败。`vite.config.js` 已配置
`/api → http://localhost:8080` 代理（不做 rewrite）。

## 目录结构

```
src/
├── api/        接口封装（http.js 为 axios 实例与拦截器）
├── components/ 通用组件（TabBar、PagePlaceholder）
├── config/     全局接口约定常量（api.js）
├── layouts/    页面布局（DefaultLayout）
├── mock/       Mock 数据，对齐 docs/database/sql/seed.sql
├── router/     路由与全局守卫
├── stores/     Pinia 状态
├── styles/     全局样式
└── views/      页面（当前为占位页，按阶段逐个实现）
```

## 接口约定

所有接口口径（基础路径、错误码、字段命名、分页结构）以仓库内
[`docs/api/user-web-assumptions.md`](../../docs/api/user-web-assumptions.md) 为准，
代码中的常量集中在 `src/config/api.js`。

要点：

- 基础路径 `/api/v1`，请求只写后半段，如 `/auth/login`
- 响应体 `{ code, message, data }`，成功 `code = 0`，拦截器已自动解包出 `data`
- 认证 `Authorization: Bearer <token>`，过期返回 401 + `40101`，会自动清 token 并跳登录
- **登录失败是 `40002` 不是 `40101`**，不会误触发登出
- 字段全 snake_case，金额为整数分，用 `formatCent()` 转展示值
- 商品售罄看 `stock_quantity === 0`，没有 `SOLD_OUT` 状态

## 当前进度

阶段 1：路由、布局、Axios 封装、Mock 数据已完成；14 个页面为占位页。

## Git 约定

分支 `<类型>/user-web/<简述>`，提交 `<类型>(user-web): <动作>`。
