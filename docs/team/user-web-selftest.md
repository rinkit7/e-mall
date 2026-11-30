> 这是一份历史自测记录，结论对应当时的代码和环境。当前接口与已知问题见[接口总约定](../api/README.md)和[用户端已知问题](../testing/user-web-mvp-known-issues.md)。

# 用户端自测记录（user-web）

| 项 | 内容 |
| --- | --- |
| 版本 | v1.1（2026-11-30） |
| 执行人 | 郭 |
| 环境 | Windows 10 / Node v22.22.2 / Vite / 无头 Chrome 158（CDP 驱动）；后端未启动（除特别注明） |
| 状态说明 | 按 `docs/testing/integration-test-cases.md` 第 1 节的状态字典，以下结论均为**本地自测**，不等于联调通过 |
| 对照用例 | IT-MAIN-09、IT-MAIN-10、IT-REV-01～05、IT-MSG-01～03、IT-CANCEL-01/02、IT-IDEM-02 |

## 一、构建与静态检查

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| JS 语法 | `node --check` 遍历 `src/**/*.js` | 通过，0 错误 |
| 生产构建 | `npm run build` | 通过，`✓ built in 2.19s`，14 个视图全部代码分割 |
| 模块编译 | 逐个请求 14 个视图 + 7 个组件 + 6 个 JS 模块 | 全部 HTTP 200，无 SFC 编译错误 |
| 空白检查 | `git show --check` | 无输出（AGENTS.md 要求） |

## 二、Mock 服务逻辑自测（33 项，全部通过）

执行方式：把 `src/mock/service.js` 连同依赖复制到临时目录，补 `localStorage` 与 `ApiError` 桩后用 Node 直接运行，逐条断言业务码与数据形态。验证的是「页面背后的数据逻辑与契约一致」，不是 UI 交互。

### 评价（契约 4.1 / 4.2）

| 用例 | 断言 | 结果 |
| --- | --- | --- |
| IT-REV-05 列表可查 | `total=1`，列表 1 条 | PASS |
| IT-REV-05 summary 口径 | `average_rating=5`、`review_count=1` | PASS |
| IT-REV-05 rating 过滤 | 过滤 4 星后 `total=0`，但 `summary.review_count` 仍为 1（全量口径） | PASS |
| IT-REV-05 无评价 | 返回空数组不报错 | PASS |
| IT-REV-05 商品不存在 | `404 / 40401` | PASS |
| IT-REV-01 未收货不可评价 | 待支付订单明细 → `400 / 40003`「订单确认收货后才能评价」 | PASS |
| IT-REV-03 非本人订单 | 他人明细 → `404 / 40401`「订单明细不存在」（不暴露存在性） | PASS |
| IT-REV-04 评分越界 | `rating=6` → `400 / 40001` | PASS |
| IT-REV-04 正文为空 | 空白串 → `400 / 40001` | PASS |
| IT-REV-04 正文超长 | 501 字 → `400 / 40001` | PASS |
| IT-MAIN-09 正例 | 已完成未评价明细提交成功，返回 `review_id`、`order_no` | PASS |
| IT-REV-02 重复评价 | 再次提交 → `400 / 40003`「该商品已评价」 | PASS |

### 消息（契约 4.3 / 4.4）

| 用例 | 断言 | 结果 |
| --- | --- | --- |
| IT-MAIN-10 列表 | 小明 2 条 | PASS |
| IT-MSG-02 未读过滤 | `read_state=unread` → 1 条，`read=false` | PASS |
| IT-MSG-02 已读过滤 | `read_state=read` → 1 条，`read=true` | PASS |
| IT-MSG-02 非法参数 | `read_state=x` → `400 / 40001` | PASS |
| IT-MSG-03 幂等 | 连续标记两次，`read_at` 完全一致 | PASS |
| IT-MSG-03 未读数 | 标记后未读 `total` 变 0 | PASS |
| IT-MSG-01 接收人隔离 | 小红只看到自己的 2 条（id 3、4） | PASS |
| IT-MSG-01 越权标记 | 标记他人消息 → `404 / 40401` | PASS |

### 交易

| 用例 | 断言 | 结果 |
| --- | --- | --- |
| 购物车隔离 | 小明 2 条，小红 1 条 | PASS |
| 金额按分 | 1299×2 + 12900 = 15498 分 | PASS |
| 下单金额 | 服务端按快照单价×数量计算，`total_amount_cent=15498` | PASS |
| 封面快照 | 明细含 `product_cover_url` 字段（可为 null） | PASS |
| 下单后购物车 | 已结算条目移出购物车 | PASS |
| 支付 | `PENDING_PAYMENT → PENDING_SHIPMENT` | PASS |
| IT-IDEM-02 重复支付 | 重复调用状态不变，不报错 | PASS |
| IT-CANCEL-02 已支付不可取消 | → `400 / 40003` | PASS |
| IT-MAIN-08 待发货不可收货 | → `400 / 40003` | PASS |
| IT-CANCEL-01 待支付可取消 | → `CANCELLED` | PASS |
| 售后申请 | 创建成功，`status=PENDING` | PASS |
| 售后重复申请 | → `400 / 40003` | PASS |
| 售后越权 | 他人订单 → `404 / 40401` | PASS |

**汇总：PASS 33 / FAIL 0。**

## 三、浏览器端自动化冒烟（32 项，全部通过）

执行方式：`npm run test:smoke`。脚本 `scripts/smoke.mjs` 用 CDP 协议驱动无头 Chrome，真实渲染页面、真实点击、真实读 DOM，比人工点一遍可复现。

运行前置（两个进程，脚本本身零依赖）：

```bash
# 终端 1
npm run dev -- --port 5199 --host 127.0.0.1
# 终端 2
chrome --headless=new --remote-debugging-port=9222 --user-data-dir=<临时目录> about:blank
# 终端 3
npm run test:smoke
```

### 3.1 路由与渲染（17 条，含异常路由）

14 个页面 + `/product/999`、`/orders/999`、`/aftersale?order_id=3` 三个异常/带参路由，均渲染成功、无控制台报错；未登录访问 `/cart`、`/checkout`、`/orders`、`/orders/:id`、`/aftersale`、`/messages`、`/profile`、`/address` 全部被守卫拦到 `/login?redirect=...`（8 条）。

### 3.2 主链路

| 链路 | 断言 | 结果 |
| --- | --- | --- |
| 搜索 | 「笔记本」命中 1 条；「不存在的东西xyz」显示空态文案 | PASS |
| 登录 | 提交后写入 `emall_user_token`，跳回 `redirect` 目标 | PASS |
| 购物车 | 显示商品名与合计 | PASS |
| 结算 | 勾选 2 件 → 结算页显示金额与地址 | PASS |
| 下单 | 提交后跳 `/orders/101`，状态「待支付」，金额由服务端算 | PASS |
| 状态流转 | 支付 → 模拟发货 → 确认收货，最终「已完成」 | PASS |
| 评价入口 | 已完成且未评价才出现「评价」按钮，点开出现表单 | PASS |
| 提交评价 | 5 星 + 正文提交成功，明细变为「已评价」 | PASS |
| 评价回流 | 切到对应商品详情，能看到刚提交的评价 | PASS |
| 演示订单 | 订单 3 直接显示「评价」按钮（种子缺口补位数据） | PASS |
| 售后 | 提交申请后「我的售后」出现 1 条，状态「待审核」 | PASS |
| 消息 | 列表渲染，未读/已读/全部三态可切换 | PASS |

**汇总：PASS 32 / FAIL 0。**

## 四、人工走查项（脚本未覆盖，尚未执行）

以下项目**未做自动化覆盖，也未逐项人工确认**，交付前需人工走一遍，如实标注不虚报：

| 项 | 为什么没覆盖 |
| --- | --- |
| 底部 TabBar 五个入口互跳与高亮 | 脚本只验证路由可达，未逐一点击 Tab |
| 商品 4 下架、售罄状态展示 | 需人工核对文案与按钮禁用态 |
| 商品详情 1–5 星过滤 | 脚本只验证评价区渲染 |
| 购物车勾选刷新后保持 | 需跨刷新验证 `localStorage`，脚本每次整页导航会清库 |
| 订单取消（待支付）按钮 | 逻辑已在 Mock 层断言，UI 未单独点 |
| 评价表单空评分/空内容拦截 | 前端校验已实现，UI 未单独点 |
| 消息点击已读后未读数减少 | Mock 层已断言，UI 未断言计数变化 |
| 地址新增/编辑/删除/设默认 | 未覆盖 |
| 注册获取验证码（固定 123456） | 未覆盖 |

## 五、未完成 / 待联调

| 项 | 原因 | 责任人 |
| --- | --- | --- |
| 评价接口真实联调 | 需启动后端并设 `EMALL_AUTH_MOCK_ENABLED=true`、请求头带 `X-Mock-User-Id`；前端已按该方式实现，尚未与真实服务同机验证 | 郭 |
| 评价正例的真实数据 | `seed.sql` 缺「已完成且未评价」订单（测试用例第 3 节数据缺口 1），真实环境无可用正例 | 饶 / 谢 |
| 认证、商品、地址、购物车、订单、售后、消息联调 | 后端未实现，且 A/B 组契约未提交到 `docs/api/` | 朱 / 谢 / 饶 |
| 推荐位、优惠券 | 无契约、位置未定 | 团队 |

## 六、复现方式

```bash
cd user-web
npm install
npm run dev
```

- 演示账号：`xiaoming`（用户 1）、`xiaohong`（用户 2），Mock 模式下密码任意，登录页有一键填入。
- 完整交易链路演示：登录 `xiaoming` → 商品加购 → 购物车结算 → 提交订单 → 去支付 → **模拟发货（演示）** → 确认收货 → 评价。
- 若要对接真实后端：`VITE_USE_MOCK=false`，并在后端启动时设置 `EMALL_AUTH_MOCK_ENABLED=true`，前端会自动带 `X-Mock-User-Id` 头。
