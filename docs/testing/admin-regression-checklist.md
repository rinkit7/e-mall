# 运营后台部署前回归清单

适用于 P1「回归测试、部署与演示」的**后台侧**。第 2 节不需要后端，任何一台装了 Node 与 Chrome 的机器都能跑；第 3 节需要后端和独立测试库。

用例正文以[集成测试用例](integration-test-cases.md#运营后台)为准，本清单只规定执行顺序、通过判据和留证字段，避免两处各写一套。对外演示时的页面顺序与讲解口径另见[运营后台演示动线](admin-demo-script.md)——演示动线不替代本清单的判据。

## 1. 环境前置

| 项目 | 要求 | 缺少时的后果 |
| --- | --- | --- |
| Node.js | 22+（脚本用内置 `fetch` 与全局 `WebSocket`） | 第 2 节跑不了 |
| Chrome | 支持 `--headless=new` 与 `--remote-debugging-port` | 启动冒烟跑不了 |
| JDK | 21 | 后端起不来，第 3 节无法执行 |
| Maven | 3.9+ | 同上 |
| MySQL | 8.0 独立测试库（库名含 `test`） | 第 3 节无数据可验 |

没有 JDK 与 Maven 的机器**只执行第 2 节**，第 3 节留空并注明「缺环境」，不要用 Mock 或旧截图代替。

## 2. 代码侧回归（不需要后端）

```bash
cd admin-web
npm ci
npm test
npm run build
```

```bash
# 终端 A：起构建产物（history 模式需要 SPA 回退，vite preview 自带）
npm run preview -- --port 4174 --strictPort

# 终端 B：起无头 Chrome，--user-data-dir 每轮换新目录
chrome --headless=new --remote-debugging-port=9222 --user-data-dir=<临时目录> about:blank

# 终端 C：
npm run smoke
```

| 步骤 | 通过判据 |
| --- | --- |
| `npm test` | `tests 28 / pass 28 / fail 0` |
| `npm run build` | 输出 `dist/`，无分包体积告警 |
| `npm run smoke` | `PASS 8 / FAIL 0`，且失败时必须能看到具体落在哪个 URL |

启动冒烟覆盖 8 项：登录页渲染出账号与密码表单；`/dashboard`、`/order/list`、`/product/stock`、`/order/after-sale` 未登录时被守卫拦到 `/login?redirect=<原路径>`；未知路由经 catch-all 回落登录页；深链接 `/order/list` 直接请求返回 SPA 外壳；登录页与后续 5 次导航（4 个受保护路由 + 1 个未知路由）**全程累积**无控制台报错与未捕获异常（报错记录带请求路径，便于定位是哪一步出的问题）。

**它不覆盖登录后的数据页**，所以不能替代第 3 节。

## 3. 页面级回归（需要后端与独立库）

按 [IT-ADMIN-01 ~ 08](integration-test-cases.md#运营后台) 逐条执行。下表只列该条最容易漏的判据和要留的证据：

| 用例 | 关键动作 | 容易漏的判据 | 留证 |
| --- | --- | --- | --- |
| IT-ADMIN-01 | 管理员登录，打开看板 | 图表与四个交易指标显示，今日销售额和今日订单数与统计接口一致 | 截图与真实统计响应 |
| IT-ADMIN-02 | 新增顶级分类、停用、建商品 | 顶级 `parent_id=0`；停用后 `status=0` | 分类与商品 ID |
| IT-ADMIN-03 | 打开编辑弹窗后用接口改库存与状态 | 只改名称提交后，库存与状态不被覆盖 | 提交前后接口返回 |
| IT-ADMIN-04 | 准备至少 61 件商品，库存页每页 20 条时翻第 4 页调库，再打开该商品流水和低库存筛选 | 第 61 件可调库。流水按商品显示，类型筛选和分页正确；低库存使用专用接口 | 库存调整前后值与流水行 |
| IT-ADMIN-05 | 用户列表、配置项改值 | 用户页不提供角色调整入口（P2 首版不纳入）；阈值刷新后仍为新值 | 配置前后值 |
| IT-ADMIN-06 | 核对侧栏无「待联调」且无优惠券入口，打开消息管理页 `/message` 查询并定向发送通知 | 关键词与已读筛选生效，接收人下拉仅列活跃普通用户，发送后列表刷新且买家收件箱可见 | 发送请求与消息 ID |
| IT-ADMIN-07 | 以管理员凭证调列表与详情，按订单号、用户 ID、状态筛选 | 跨用户可见；非法页码、每页条数、状态或 `user_id=0` 返回 `40001`（前端页面不应发出非法值，见 IT-ADMIN-08） | 请求参数与响应 |
| IT-ADMIN-08 | 列表查单 → 详情 → 录入物流发货 | 运单号保留前导零；非待发货状态禁用发货并提示原因 | 订单号、`shipped_at` |

## 4. 记录模板

追加到 [项目进度页](../project-status.md#验证记录) 的「验证记录」，或在 PR 中贴同一份：

```text
环境：<OS> / Node <版本> / JDK <版本> / MySQL <版本+库名> / Chrome <版本>
基线：main@<短 sha>
代码侧：npm test <n> 项通过；npm run build 通过；npm run smoke PASS 8 / FAIL 0
页面级：IT-ADMIN-01 ~ 08 <通过条数>/8，未执行条目及原因：<填写>
异常与处理：<没有则写「无」>
```

## 5. 已知限制

- 冒烟脚本不登录，登录后的数据页、看板图表、订单发货流程仍靠第 3 节人工执行。
- 后台所有页面均已接入真实接口（优惠券与用户角色调整均已定案首版不纳入），消息管理按 [IT-MSG-05 至 07](integration-test-cases.md#站内消息) 执行，售后管理按 [IT-AFTER-03、IT-AFTER-04](integration-test-cases.md#售后与模拟退款) 执行。
- 静态托管必须满足两条，缺一条线上就会白屏或 401：`/api/` 反向代理到后端（`src/api/request.js` 用相对路径 `/api/v1`），以及 history 模式回退到 `index.html`。
