# 用户端前端（user-web）

用户端由郭维护，基于 Vue 3、Vite、Vue Router、Pinia 与 Axios 构建。安装与启动命令见 [启动前端](../README.md#3-启动前端)。开发服务器默认监听 `5173` 端口，将 `/api` 请求原样代理至 `http://localhost:8080`。公共接口规范与后端交付状态见 [API 索引](../docs/api/README.md)。

## 联调与演示模式

- **真实接口联调**：按 [构建与启动后端](../README.md#2-构建与启动后端) 启动后端服务，并在启动 Vite 前设置环境变量 `VITE_USE_MOCK=false`。使用真实登录签发的 JWT，按 [集成测试用例](../docs/testing/integration-test-cases.md) 执行验收。
- **本地 Mock 演示**：不启动后端而直接运行 Vite（默认开启降级），通过登录页预置演示入口体验完整流程。Mock 数据存储于浏览器内存，刷新页面即重置；订单详情中的「模拟发货（演示）」仅在此模式下启用。
- **混合降级说明**：默认降级开启时，请求经 [adapter.js](src/api/adapter.js) 优先访问真实后端，网络异常或路由未实现时回退至内存 Mock 并展示「演示数据」提示。认证、资料、地址、分类、商品、购物车、创建订单、商品评价与站内消息已对接真实后端；订单查询、取消、支付、收货与售后接口待后端交付。

购物车勾选状态按用户 ID 保存在本地 `localStorage`（键名 `emall_cart_checked_<userId>`），结算仅提交已勾选条目 ID 与收货地址 ID。

> **注意事项**：开启默认降级时，真实写请求异常可能被替换为演示结果，且订单详情、售后及标记已读在未声明 `NOT_FOUND` 透传前会将 `40401` 交由 Mock 处理；正式联调与验收须设置 `VITE_USE_MOCK=false` 关闭降级，并在订单与售后接口合入后为对应查询与提交补充 `NOT_FOUND` 透传。

## 路由与页面

| 路由 | 页面 | 主要依赖能力 |
| --- | --- | --- |
| `/` | 首页 | 分类导航、上架商品列表 |
| `/category` | 分类浏览 | 分类树、按分类筛选商品 |
| `/search` | 商品搜索 | 关键词检索商品 |
| `/product/:id` | 商品详情 | 商品详情、公开评价列表、登录后加购 |
| `/cart` | 购物车 | 条目列表、数量修改、移除、本地勾选 |
| `/checkout` | 订单结算 | 购物车勾选条目、收货地址、创建订单 |
| `/orders` | 订单列表 | 订单分页查询与状态筛选 |
| `/orders/:id` | 订单详情 | 订单状态流转动作、提交明细评价 |
| `/aftersale` | 售后中心 | 提交售后申请、售后记录分页查询 |
| `/messages` | 消息中心 | 消息状态筛选、标记已读、关联订单跳转 |
| `/profile` | 个人中心 | 当前登录用户资料 |
| `/address` | 收货地址 | 地址列表、新增、编辑、删除、设为默认 |
| `/login` | 用户登录 | 学号或手机号密码登录 |
| `/register` | 用户注册 | 发送短信验证码、账号注册 |

`/cart`、`/checkout`、`/orders`、`/orders/:id`、`/aftersale`、`/messages`、`/profile`、`/address` 受 [路由守卫](src/router/index.js) 保护，未登录访问自动跳转至登录页。

## 构建与测试

在 `user-web/` 目录执行 `npm run build` 验证生产构建。自动化浏览器冒烟测试通过 [smoke.mjs](scripts/smoke.mjs) 经 CDP 驱动无头 Chrome，依次在独立终端启动开发服务与浏览器实例后执行：

```bash
npm run dev -- --port 5199 --host 127.0.0.1
chrome --headless=new --remote-debugging-port=9222 --user-data-dir=PATH_TO_TEMP_PROFILE about:blank
npm run test:smoke
```

将 `PATH_TO_TEMP_PROFILE` 替换为本机临时目录路径；可通过环境变量 `SMOKE_BASE` 与 `SMOKE_CDP` 自定义服务及调试端口地址。冒烟脚本用于验证前端路由守卫与交互渲染，真实业务链路验收以集成测试用例为准。
