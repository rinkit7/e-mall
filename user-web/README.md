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

后端按根目录 `README.md`「基础平台联调」一节启动（`SPRING_PROFILES_ACTIVE=mysql,dev`，
需要 `EMALL_DB_*`、`EMALL_JWT_SECRET`、`EMALL_ADMIN_PASSWORD` 等环境变量），
`vite.config.js` 已配置 `/api → http://localhost:8080` 代理（不做 rewrite）。
种子账号：小明 `2023001`、小红 `2023002`，密码都是 `123456`。
完整复现步骤和当前已知问题见 [`docs/testing/user-web-mvp-known-issues.md`](../docs/testing/user-web-mvp-known-issues.md)。

### Mock 降级

页面按真实接口编写，所有接口经 `src/api/adapter.js` 的 `withFallback(real, mock, { keepCodes, module })` 调用：

- 真实接口成功 → 用真实数据；返回「后端没起来 / 路由未实现」（网络错误、`50000`、`40401` 等）→ 降级到 `src/mock/service.js` 的内存 Mock，页面顶部显示「演示数据」横幅。
- `keepCodes` 里的业务码（如评价的 `40003` 未收货 / 重复评价）会原样抛给页面，**不会**被 Mock 吞掉；`40301` / `40302` 永远原样抛出。
- `module` 记录哪个模块已降级（`usingMockFor('order')`），用于有依赖关系的模块保持同源：订单走 Mock 时评价也走 Mock。
- Mock 数据只在内存，刷新页面复原。启动时设 `VITE_USE_MOCK=false` 可关闭降级，只打真实接口。

```bash
npm run test:smoke   # 无头 Chrome 冒烟脚本，用法见 scripts/smoke.mjs 头部注释
```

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

MVP：14 个页面全部实现。对接 main 后端时，认证 / 地址 / 商品 / 评价走真实接口，
购物车 / 订单 / 售后 / 消息在后端合并前走 Mock 降级。自测记录见
[`docs/team/user-web-selftest.md`](../docs/team/user-web-selftest.md)。

## Git 约定

分支 `<类型>/user-web/<简述>`，提交 `<类型>(user-web): <动作>`。
