# 用户端前端（user-web）

用户端由郭维护，基于 Vue 3、Vite、Vue Router、Pinia 与 Axios 构建。安装与启动命令见 [启动前端](../README.md#3-启动前端)。开发服务器默认监听 `5173` 端口，将 `/api` 请求原样代理至 `http://localhost:8080`。公共接口规范与后端交付状态见 [API 索引](../docs/api/README.md)。

## 联调与演示模式

- **真实接口联调**：按 [构建与启动后端](../README.md#2-构建与启动后端) 启动后端服务，并在启动 Vite 前设置环境变量 `VITE_USE_MOCK=false`。使用真实登录签发的 JWT，按 [集成测试用例](../docs/testing/integration-test-cases.md) 执行验收。
- **本地 Mock 演示**：不启动后端而直接运行 Vite（默认开启降级），通过登录页预置演示入口体验完整流程。Mock 数据存储于浏览器内存，刷新页面即重置；订单详情中的「模拟发货（演示）」仅在此模式下启用。
- **混合降级说明**：默认降级开启时，请求经 [adapter.js](src/api/adapter.js) 优先访问真实后端，网络异常或路由未实现时回退至内存 Mock 并展示「演示数据」提示。认证、资料、地址、分类、商品、商品推荐、购物车、创建订单、商品评价与站内消息已对接真实后端，也包括订单列表和详情。真实订单支持支付、取消和确认收货。售后中心的申请和列表接口已交付，真实订单详情的售后按钮待联调。

购物车勾选状态按用户 ID 保存在本地 `localStorage`（键名 `emall_cart_checked_<userId>`），结算仅提交已勾选条目 ID 与收货地址 ID。

> **注意事项**：开启默认降级时，真实写请求异常可能被替换为演示结果，订单详情已保留真实的 `40401`。正式联调与验收须设置 `VITE_USE_MOCK=false` 关闭降级。售后页面联调时补充对应的 `NOT_FOUND` 透传。

## 路由与页面

| 路由 | 页面 | 主要依赖能力 |
| --- | --- | --- |
| `/` | 首页 | 分类导航、上架商品列表、「猜你喜欢」混合推荐（游客热门、登录后按偏好个性化） |
| `/category` | 分类浏览 | 两级分类树（一级含子分类商品）、排序（综合/销量/价格/最新）、分页加载 |
| `/search` | 商品搜索 | 关键词检索、搜索结果排序 |
| `/product/:id` | 商品详情 | 商品详情、公开评价列表、登录后加购 |
| `/cart` | 购物车 | 条目列表、数量修改、移除、本地勾选 |
| `/checkout` | 订单结算 | 购物车勾选条目、收货地址、创建订单 |
| `/orders` | 订单列表 | 订单分页查询与状态筛选 |
| `/orders/:id` | 订单详情 | 订单状态流转动作、提交明细评价 |
| `/aftersale` | 售后中心 | 申请售后与查询记录，后台审核和退款状态待联调 |
| `/messages` | 消息中心 | 消息状态筛选、标记已读、关联订单跳转 |
| `/profile` | 个人中心 | 当前登录用户资料、编辑资料（昵称/头像/性别） |
| `/address` | 收货地址 | 地址列表、新增、编辑、删除、设为默认 |
| `/login` | 用户登录 | 学号或手机号密码登录 |
| `/register` | 用户注册 | 发送短信验证码、账号注册 |

`/cart`、`/checkout`、`/orders`、`/orders/:id`、`/aftersale`、`/messages`、`/profile`、`/address` 受 [路由守卫](src/router/index.js) 保护，未登录访问自动跳转至登录页。

## 构建与测试

在 `user-web/` 目录执行 `npm run build` 验证生产构建。按[浏览器冒烟测试的环境要求](../README.md#浏览器冒烟测试)准备 Node.js 和 Chrome，用 `node -p "typeof WebSocket"` 确认输出为 `function`。在独立终端启动开发服务与无头 Chrome，再运行[冒烟脚本](scripts/smoke.mjs)。

```bash
npm run dev -- --port 5199 --host 127.0.0.1
chrome --headless=new --remote-debugging-port=9222 --user-data-dir=PATH_TO_TEMP_PROFILE about:blank
npm run test:smoke
```

将 `PATH_TO_TEMP_PROFILE` 替换为本机临时目录路径；可通过环境变量 `SMOKE_BASE` 与 `SMOKE_CDP` 自定义服务及调试端口地址。冒烟脚本用于验证前端路由守卫与交互渲染，真实业务链路验收以集成测试用例为准。

冒烟必须在**后端未启动**时执行，`PATH_TO_TEMP_PROFILE` 每轮换新目录。8080 有真实后端时，重放演示账号 `2023001/123456` 会命中真库同名账号并签发真实 JWT，后续步骤按真实数据判断，表现为购物车为空、无推荐偏好等大面积假失败（2026-12-02 实测 46 项中 9 项误判）。复用同一 profile 目录会带上一轮的登录态与 Mock 数据，同样会污染结果。

## 自测记录

2026-12-01，Mock 演示模式（未启动后端，默认降级开启）：

| 项目 | 结果 |
| --- | --- |
| `npm run build` | 通过，无警告 |
| `npm run test:smoke` | **PASS 46 / FAIL 0** |

冒烟覆盖：17 条路由可达性与守卫跳转、搜索命中与空态、登录写入 token、加购与结算金额、订单状态流转（支付→发货→收货）、评价提交与回显、售后申请、消息中心、两级分类展开与二级筛选、价格排序、划线价、地址结构化表单、资料编辑保存、首页推荐。

本轮新增校验（对应本次改动）：游客访问首页返回热门推荐且不出现个性化理由、推荐理由取值在契约列出的五种内、推荐条数不超过请求上限、登录后出现「购买偏好 / 加购偏好」个性化理由、推荐位复用商品卡片字段、真实账号降级到 Mock 时按游客热门推荐展示（不冒用演示账号偏好）。

2026-12-01，关闭 Mock 模式（`VITE_USE_MOCK=false` + 真实后端 + 独立 MySQL 测试库）：

| 项目 | 结果 |
| --- | --- |
| `npm run test:real` | **PASS 14 / FAIL 0** |

覆盖：游客推荐走真实接口且无「演示数据」提示、游客不出现个性化理由、真实算法产出「新品推荐」、登录后出现购买与加购偏好理由、一级分类展开二级分类、二级分类精确筛选、价格降序排序、资料编辑保存并以 `GET /users/me` 回查数据库。控制台错误全程累积并按页面归集，任一页面报错即失败并指出路径。运行前置与端口同 `test:smoke`（`SMOKE_BASE`、`SMOKE_CDP` 可覆盖）。

2026-12-02，售后申请 40401 降级口径（默认降级开启 + 真实后端 `emall_test`）：

| 场景 | 修复前 | 修复后 |
| --- | --- | --- |
| 用 `xiaoming` 的 JWT 对他人订单 `order_id=2` 申请售后 | 提示「订单不存在」，`usingMock=true`，`mockReason=接口未就绪（40401），使用本地演示数据` | 提示后端的「资源不存在」，`usingMock=false`，`mockReason` 保持为空 |

验法：dev server 默认代理 8080，浏览器写入真实 JWT 后调用 `import('/src/api/order.js')` 的 `createAfterSale`，同时读取 `adapter.js` 的 `usingMock` 与 `mockReason` 判断请求是否被降级。修复前该请求落到 Mock，一旦 Mock 中恰好存在同号订单就会返回假的 `PENDING`；修复后 40401 原样抛给页面。刻意不改 `MOCK_FALLBACK=false` 场景——关 Mock 时 `withFallback` 直接调用真实接口，`keepCodes` 不参与判断。


> **口径说明**：以上为 Mock 降级模式下的前端自测。真实后端验收须设置 `VITE_USE_MOCK=false` 后按 [集成测试用例](../docs/testing/integration-test-cases.md) 执行。后台审核和退款状态流转随审核接口联调。
