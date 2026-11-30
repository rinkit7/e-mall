# 用户端

用户端由郭维护，使用 Vue、Vite、Vue Router、Pinia 和 Axios。按 [根 README](../README.md#3-启动用户端) 安装并启动。Vite 默认端口为 `5173`，将 `/api` 原样代理到 `http://localhost:8080`。接口状态和公共约定见 [API 索引](../docs/api/README.md)。

## 联调与演示

- **真实联调**：按 [后端启动说明](../README.md#2-启动后端) 启动服务，在启动 Vite 前设置 `VITE_USE_MOCK=false`。使用真实登录返回的 JWT，按 [集成用例](../docs/testing/integration-test-cases.md) 验收。
- **纯 Mock 演示**：仅启动 Vite，保留默认降级设置。使用登录页的种子账号入口。Mock 数据在内存中，整页刷新会重置。订单演示中的「模拟发货」在此模式使用。
- 默认降级开启时，前端优先请求真实接口，再按 [适配器](src/api/adapter.js) 的规则选择 Mock。出现「演示数据」表示发生过降级。真实请求与 Mock 混用时，写入和后续查询可能来自不同数据源。

购物车勾选按账号保存在本机的 `emall_cart_checked_<userId>`。结算只提交选中条目与地址 ID，金额由服务端计算。下单已经走真实接口，订单详情和后续动作仍依赖对应的后端交付。真实消息列表可打开，关联订单的跳转仍依赖订单详情。

**联调限制**：默认降级可能把真实写请求的失败替换成演示成功，真实账号降级后也可能看到默认演示账号的数据。订单详情和售后当前会将 `40401` 交给 Mock，接口交付后需保留后端返回的资源不存在结果。验收时关闭降级。

## 页面

| 路由 | 页面 | 依赖 |
| --- | --- | --- |
| `/` | 首页 | 分类、商品 |
| `/category` | 分类 | 分类树、按分类筛选商品 |
| `/search` | 搜索 | 商品搜索 |
| `/product/:id` | 商品详情 | 商品、公开评价、登录后加购 |
| `/cart` | 购物车 | 列表、数量、删除、勾选 |
| `/checkout` | 结算 | 购物车、地址、创建订单 |
| `/orders` | 订单列表 | 订单分页和状态筛选 |
| `/orders/:id` | 订单详情 | 订单状态动作、评价 |
| `/aftersale` | 售后 | 售后申请和列表、订单 |
| `/messages` | 消息 | 消息过滤、标记已读、关联订单 |
| `/profile` | 个人中心 | 当前用户资料 |
| `/address` | 收货地址 | 地址管理 |
| `/login` | 登录 | 账号密码 |
| `/register` | 注册 | 验证码、注册 |

购物车、结算、订单、售后、消息、资料和地址页面需要登录。订单明细的 `reviewed` 控制评价入口，消息未读数使用 `read_state=unread` 响应中的 `total`。具体路由守卫见 [router](src/router/index.js)。

## 测试

在 `user-web/` 执行 `npm run build` 检查生产构建。浏览器冒烟使用无头 Chrome 和 [CDP 脚本](scripts/smoke.mjs)。演示模式下分别启动以下进程，最后运行测试。

```bash
npm run dev -- --port 5199 --host 127.0.0.1
chrome --headless=new --remote-debugging-port=9222 --user-data-dir=PATH_TO_TEMP_PROFILE about:blank
npm run test:smoke
```

将临时 Chrome 配置目录替换为本机路径。可通过 `SMOKE_BASE` 和 `SMOKE_CDP` 覆盖默认地址。脚本覆盖页面访问、演示交易和评价等，消息部分检查列表渲染和点击，真实接口验收按集成用例执行。
