# 项目进度与下一步

**2026-12-02，购物主流程双端页面验收通过。** 同一笔新订单从后台页面上架、用户端下单和支付，走到后台页面发货、用户端收货与评价。验收基线为 [`main@ff29f05`](https://github.com/rinkit7/e-mall/commit/ff29f05)。首版继续推进售后与部署回归。

各模块交付详情见 [API 索引](api/README.md)、[用户端说明](../user-web/README.md)和[数据库设计](database/design.md)。

## 下一步与验收条件

P0 关系到购物主流程演示能否跑通。P1 是首版完整验收与可并行推进的联调工作。P2 是首版主线闭环后安排的扩展。牵头人与协作人沿用仓库分工。

| 优先级 | 任务 | 牵头与协作 | 交付验收 |
| --- | --- | --- | --- |
| P0 | 双端订单页面验收（已通过） | 张接入（已完成），饶组织，郭、朱、谢配合 | 关闭 Mock 后，以同一笔新订单完成页面上架、下单支付、查单发货、查看通知、收货和评价。24 项断言通过，见[正式验收记录](testing/dual-order-acceptance-2026-12-02.md)。 |
| P1 | 交付售后审核与模拟退款 | 谢交付接口与通知，张接入后台页，郭联调用户端，饶组织验收 | 用户端申请、列表和详情，以及管理端分页、驳回、全额模拟退款和结果通知已实现；后台售后页已接入同一组接口（列表 / 状态筛选 / 审核 / 待审核笔数）。已使用后台页面执行驳回和全额模拟退款，双端结果与买家通知通过实库验收。见[售后契约](api/user-web-order.md#管理端售后列表与审核)与[验收用例](testing/integration-test-cases.md#售后与模拟退款)。 |
| P1 | 回归测试、部署与演示 | 饶汇总验证，谢接手部署，各模块负责人执行 | 按[集成测试用例](testing/integration-test-cases.md)完成关键回归，两端可从干净环境构建启动，提交验收结果和演示步骤。后台侧代码回归已自动化：`npm test` 25 项、`npm run build`、`npm run smoke` 8 项覆盖登录页渲染、守卫重定向、未知路由回落与深链接回退；两端演示步骤见[运营后台演示动线](testing/admin-demo-script.md)与[用户端演示动线](testing/user-demo-script.md)。页面级 IT-ADMIN-01 ~ 08 已在 JDK 21、MySQL 8.0.43 独立库与 Chrome 环境下执行，8 条用例 **78 项断言全部通过**、无控制台报错，执行顺序与留证字段见[后台部署前回归清单](testing/admin-regression-checklist.md)。用户端基线接口回归见[脚本覆盖范围](testing/scripts/README.md#脚本与覆盖范围)，详情售后入口按 `IT-AFTER-07` 完成组件与真库两轮验证，审核结论与站内通知已在用户端验通；本地干净环境的两端构建、深链接、代理、登录、看板及售后审核已通过。见[部署验收记录](deployment/acceptance.md)。 |
| P1 | 未支付订单三分钟自动关闭 | 谢交付后端，郭接入倒计时，饶复核 | 创建、列表与详情返回支付截止时间，用户端列表与详情显示倒计时。到期停用支付，详情可自动回读或手动刷新。到期订单由后端关闭并回补库存，已支付订单保持原状态。见[订单契约](api/user-web-order.md#待支付订单三分钟自动关闭)与 [IT-CANCEL-03](testing/integration-test-cases.md#库存取消与幂等)。 |
| P1 | 用户端 AI 助手 | 用户端与模型接口已实现，随部署验收 | 登录后从首页或个人中心发起中文对话，回复提供站内入口。部署可以按环境配置模型服务或使用站内指南。见[助手契约](api/user-web-assistant.md)。 |
| P1 | 后台消息管理 | 饶交付接口，张对接后台页 | 管理员可按标题、接收人和已读状态分页查询，并向单个活跃用户发送通知。后台 `/message` 页面已接入列表查询、筛选与定向发送表单，移除侧栏与路由的「待联调」标记。见[消息契约](api/review-message-api.md#5-管理端消息)与 IT-MSG-05 至 07。 |
| P2 | 后台扩展范围 | 谢接手统计和库存接口，已接入后台页面 | 今日销售额与今日订单数已接入总览，库存流水支持分页和筛选。用户角色调整与报表导出均已定案首版不纳入，用户管理页已移除角色调整占位入口。见[P2 范围评估](p2-scope-assessment.md)。 |

## 验证记录

- **后台消息页接入与 P2 范围收口（2026-12-02）**。运营后台 `/message` 接入 `GET /api/v1/admin/messages` 与 `POST /api/v1/admin/messages`（分页查询、关键词与已读筛选、活跃普通用户远程检索与定向发送），移除侧栏与路由中最后一项「待联调」标记；P2 范围定案首版不纳入「用户角色调整」，同步移除 `/users` 占位按钮并收口全部相关文档。Node.js 24.14.1 下 `admin-web` 执行 `npm test` **28/28 通过**、`npm run build` 通过（无告警）。

- **后台消息（2026-12-02，饶）**。JDK 21 下 Maven 全量 73 项测试及打包通过。关闭认证替身，在独立 MySQL 测试库中以真实 JWT 执行 `admin-messages.cjs`，10 项断言覆盖管理员鉴权、分页、关键词与已读筛选、定向发送、接收人隔离和已读回读。`revmsg.cjs` 的评价、用户端消息和交易通知回归 34 项通过。

- **支付倒计时与后台售后页复验（2026-12-02，郭）**。独立 MySQL 8.0.43、JDK 21、Chrome 158，关闭用户端 Mock。PR #52 原提交真库浏览器 **23 项通过**。用户端 10 项覆盖三分钟截止时间、倒计时、到期停用支付及关单回读。后台 13 项覆盖待审核计数、二次确认、驳回和模拟全额退款。修订后使用可控时钟及模拟 HTTP 核对刷新、翻页与 Mock 筛选，倒计时测试 12 项。保留 #53 的看板、库存流水及部署验收口径。

- **平台接手与部署（2026-12-02，谢）**。全新检出并按两端锁文件安装，JDK 21 下 73 项后端测试与后台 25 项契约测试通过。独立 MySQL 8.0.42 上验证两端部署冒烟 7 项、平台接口 9 项、管理端订单 22 项、售后 36 项、库存与订单流转 34 项、测试库保护 16 项。Chrome 真库验收看板四项与刷新、库存流水筛选、后台驳回与全额模拟退款及用户端通知。见[部署验收记录](deployment/acceptance.md)。

- **支付超时与 AI 助手（2026-12-02，谢）**。JDK 21 下 `mvn -o verify` 通过 72 项测试，用户端关闭 Mock 与后台的生产构建均成功，后台契约测试 19 项通过。独立 MySQL 8.0.42 验证 004 迁移保留历史已完成订单并将待支付订单回填为原下单时间加 180 秒。执行 `flow.cjs` 通过 34 项断言，其中 IT-CANCEL-03 验证三分钟截止时间、到期拒付、真实调度关闭及单次库存回补。后台订单与售后接口分别通过 22 和 36 项回归断言。Chrome 验证助手登录守卫、配置模型的模拟响应、模型失败后的站内指南、外站与后台链接过滤，以及窄屏下点击跳转。部署环境的模型配置与前端订单倒计时待联调。

- 基线复验。JDK 21 下执行 `mvn -o verify`，57 项测试及打包通过。Node.js 24 用户端构建和 Chrome Mock 冒烟均复验通过，覆盖见[用户端自测记录](../user-web/README.md#自测记录)。
- **回归复验（2026-12-02，郭）**。基线 `main@fb58310`，先用当前源码重新构建后端 jar：此前 8080 上运行的 jar 构建于 12-01 19:34，未打入 `AfterSaleController`，售后请求会以 404「资源不存在」返回，容易被误读成越权校验缺陷。Windows + JDK 21 + MySQL 8.0.43 + `emall_test` 基线库，按[执行顺序](testing/scripts/README.md#执行)完整运行 `init` → `data` → `admin-orders` → `main` → `flow` → `revmsg` → `after-sales` → `recommend` → `guard`，**218 项断言全 PASS**（DATA 24、ADMIN-ORDERS 22、MAIN 53、FLOW 30、REVMSG 34、AFTER 22、REC 18、GUARD 15）。`GUARD` 由 13 增至 15：新增 `GUARD-07` 用子进程直接执行 `init.cjs`，覆盖入口的空库接管（exit 0）与无标记库拒绝（exit 2），补上此前只有库层 `resetDb` 被覆盖的入口分支。前端三套与后台契约测试沿用同一基线的上一轮结果，本轮改动只涉及 `docs/testing/scripts/`：`npm run test:real` **PASS 14**，纯 Mock 冒烟 `npm run test:smoke` **PASS 46**，`npm run test:after-sale` **PASS 5**，后台 `node --test admin-web/scripts/contract.test.mjs` **PASS 15**。`IT-CANCEL-03` 仍因自动关单未交付而未执行。复验结束后 `emall_test` 回到 `schema.sql` + `seed.sql` 基线：3 笔订单、5 条明细、4 条消息、1 条评价、0 条库存流水。
- 2026-12-02 在 `main@ff29f05` 上执行 `node --test admin-web/scripts/contract.test.mjs`，15 项契约测试通过；`npm run build` 通过（Vite 生产构建，无告警）。新增项校验后台待交付页面的 `contract-hint` 能解析到真实文档标题。
- 2026-12-02 后台部署前回归的代码侧：`npm test` 17 项通过（新增 2 项分页失败与竞态的行为测试），`npm run build` 通过，`npm run smoke` 在构建产物上用无头 Chrome 跑出 **PASS 8 / FAIL 0**。反向验证：去掉守卫的 `redirect` 参数重建后出现 4 项 FAIL。页面级 IT-ADMIN-01 ~ 08 需要 JDK、Maven 与独立 MySQL，结果见下一条。
- 2026-12-02 后台页面级回归（[清单第 3 节](testing/admin-regression-checklist.md#3-页面级回归需要后端与独立库)）：`IT-ADMIN-01 ~ 08` **8/8 通过**、**PASS 78 / FAIL 0**，无控制台报错。被测代码取 `test/admin-web/deploy-regression@1a6216d`（该分支无后端改动），后端用 `main@fb58310` 构建的 jar；此后 main 推进到 `0ef5bf3`：`#41` 只动文档与测试脚本，`#40` 另含 `admin-web` 前端的请求失败错误边界与分页改动（`usePagedList.js` 与 6 个视图），两次都未触及后端，后端 jar 等价，未重跑。环境 Windows / Node 22.22.2 / JDK 21.0.8 / MySQL 8.0.43 独立库 `emall_test` / Chrome 158。库先按 `schema.sql` + `seed.sql` 重置，再补清单要求的夹具：`low_stock_threshold=10`、库存 10 的在售商品、61 件分页商品、1 笔待发货订单。逐条项数：01 登录与看板 7 项、02 分类与商品创建 6 项、03 编辑期间库存与状态不被覆盖 6 项、04 库存分页与调整 5 项、05 用户与配置 5 项、06 待联调页不发请求 7 项、07 订单查询 22 项、08 订单页与发货 20 项。其中 `07` 由 `docs/testing/scripts/admin-orders.cjs` 执行，属接口断言而非手工页面操作；它与上一条 `218 项` 中的 `ADMIN-ORDERS 22 项` 是同一脚本的两次执行（相隔约一小时、被测分支不同），**勿叠加计数**。全程无控制台报错。执行完毕 `emall_test` 已回 seed 基线。两条非阻塞观察记在 [PR #40](https://github.com/rinkit7/e-mall/pull/40) 的评论里：用户 ID 筛选输入 `0`、`-3`、`2.5` 会被 `el-input-number` 规整为 `1`、`1`、`3` 后照常发请求，未发出非法值但也不是「当作没填」——其中 `0` 与 `-3` 已在 [#43](https://github.com/rinkit7/e-mall/pull/43) 修复（控件 `min` 由 1 改为 0，归一化只保留正整数，按未填处理），`2.5` 仍会被 `precision="0"` 取整为 `3` 后发出；「无体积告警」依赖 `chunkSizeWarningLimit: 1000`（element-plus 分包 797 kB、echarts 490 kB），属既有基线配置。
- 确认收货初验使用预置订单。独立 MySQL 8.0.43 抽检覆盖分类、两端登录、后台统计、推荐、下单和支付。重复支付保留首次支付时间且仅写入一条通知，未发货订单确认收货返回 `40003`。真实新订单的后续复验见下表。[确认收货 PR #22](https://github.com/rinkit7/e-mall/pull/22)

- 2026-12-02 后台自查（张）。售后状态文案原为「待处理 / 已拒绝」，与 `after_sale_request.status` 的库注释和用户端「待审核 / 已驳回」不一致，同一条申请在两端叫法不同；已统一，并加一项一致性测试把库注释、后台与用户端三处文案锁在一起。同轮补齐售后页提示（用户端申请已实现，只有管理端审核待交付）、`api/orders.js` 注释里缺失的 `user_id` 参数、回归清单的 `npm test` 判据（17 → 19）与 IT-ADMIN-04 的分页前提（按库存页默认每页 20 条改写，第 4 页即第 61–80 件）、演示动线里低库存接口的完整路径。`npm test` 19 项、`npm run build`、`npm run smoke` PASS 8 / FAIL 0。

### 联调证据

| 交付与基线 | 环境与执行方式 | 已确认结果 |
| --- | --- | --- |
| 后台基础模块 [#16](https://github.com/rinkit7/e-mall/pull/16) | 独立 MySQL 8.0.43，执行 [IT-ADMIN-01 至 06](testing/integration-test-cases.md#运营后台) | 管理员登录、分类、商品编辑与上架、库存分页与调整、配置修改通过。 |
| 用户端及全量接口 [#27](https://github.com/rinkit7/e-mall/pull/27)，`742af9a` | 独立 MySQL 8.0.43，后端 `mysql,dev`，关闭 Mock。按[脚本执行顺序](testing/scripts/README.md#执行)运行接口与数据库用例，在用户端执行 `npm run test:real` | 用户端 39/40 条通过（当时脚本 40 条；[PR #30](https://github.com/rinkit7/e-mall/pull/30) 补入 `IT-DATA-06` 后为 41 条，当前口径见下文数字口径），164 项接口及数据库断言和 14 项浏览器断言全过。推荐、分类、排序和资料编辑通过。`IT-CANCEL-03` 待超时自动关单交付。 |
| 管理端发货 [#28](https://github.com/rinkit7/e-mall/pull/28)，`bd0efe1` | JDK 21 下 `mvn -o verify` 通过 64 项测试。独立 MySQL 8.0.42 与 Chrome 按 `IT-ADMIN-07`、`IT-MAIN-07~09`、`IT-IDEM-05`、`IT-MSG-04` 复验 | 同一新订单完成下单、支付、管理员接口发货、用户端查看运单、收货和评价。分页与鉴权、并发发货、通知去重、通知异常回滚均通过。当时待补的后台订单页查单和发货证据见下列两行。 |
| 发货通知页面复验 [#36](https://github.com/rinkit7/e-mall/pull/36)，`ff29f05` | 2026-12-02，谢使用独立 MySQL 8.0.42、Spring Boot 和两个 Chrome 配置。关闭用户端 Mock，用真实接口上架、下单并支付，再操作双端页面。 | 订单 `EM20261202ca92d1c038bcb20b`（订单 ID 4、明细 ID 6）通过后台查单、空值拦截和发货，买家从通知打开该单收货、评价。两次相同物流并发重试保留首次发货时间，原下单人仅收到一条通知，另一用户查询不到。独立库从同一份 `seed.sql` 初始化，数字 ID 与另一轮一致，订单号分别生成。 |
| 购物主流程双端页面验收 [#39](https://github.com/rinkit7/e-mall/pull/39)，`ff29f05` | 2026-12-02，饶组织，使用独立 MySQL 8.0.43、Spring Boot 和两个 Chrome 配置，关闭用户端 Mock。 | 订单 `EM20261202a7369d8a5a2c9473`（订单 ID 4、明细 ID 6）从后台页面上架、用户端结算支付开始，完成同单发货、收货和五星评价。24 项断言和 12 张截图见[正式验收记录](testing/dual-order-acceptance-2026-12-02.md)。独立库从同一份 `seed.sql` 初始化，数字 ID 与另一轮一致，订单号分别生成。 |

### 用户端全量联调详情
- **用户端全量联调（2026-12-01，郭）**。环境：Windows + JDK 21 + MySQL 8.0.43 独立库 `emall_test`（`schema.sql` + `seed.sql` 基线）+ 后端 `mysql,dev` 档 8080 + 前端 `VITE_USE_MOCK=false`。脚本见 [集成测试脚本](testing/scripts/README.md)。用户端 40 条用例执行 39 条、共 178 项断言全部通过：DATA 5/5（16 项，跑在独立库 `emall_test_data`）、MAIN 10/10（53 项）、STOCK 3/3 + CANCEL 2/3 + IDEM 5/5（30 项）、REV 5/5 + MSG 4/4（34 项）、REC 5/5（18 项）、重置保护反向用例 13 项，加关闭 Mock 的浏览器复验 14 项。
  - 阻塞：仅剩 IT-CANCEL-03 超时自动关单（功能未交付）。IT-MAIN-07 后台发货在 [PR #28](https://github.com/rinkit7/e-mall/pull/28) 合并后补测通过，`MAIN-08`、`IDEM-04` 由「SQL 置 `PENDING_RECEIPT` 模拟」改为真实发货链路，`MSG-04` 补齐发货通知（正文含承运方与运单号，重复发货不重复通知）。
  - 数字口径：上列「40 条用例 / DATA 5 条 16 项 / 178 项断言」截至 2026-12-01 本次执行。同日 [PR #30](https://github.com/rinkit7/e-mall/pull/30) 为 `data.cjs` 追加 `IT-DATA-06`（售后唯一键与状态约束），当前脚本覆盖 `IT-DATA-01 ~ 06`、共 24 项断言，用户端用例总数相应为 41 条，其中 40 条已执行，仅 `IT-CANCEL-03` 未执行。断言总数按当前脚本口径另计，见[脚本与覆盖范围](testing/scripts/README.md#脚本与覆盖范围)。
  - 口径说明：REV、MSG 的越权与幂等断言均以数据库核验值佐证；`IDEM-05` 覆盖并发同物流、不同运单重试 40003、收货后原物流重试三类场景。
  - 复核加固（PR #27）：`resetDb()` 改为按**库归属标记**判定，四道校验（库名合法、非系统库、库名带 `test`、库内存在 `it_reset_marker`）；空库首次自动接管，已有数据但无标记的库一律拒绝，即使表结构与本项目完全一致，需 `IT_DB_ALLOW_RESET=1` 显式接管一次。DATA 组改跑独立库 `${IT_DB_NAME}_data`，不再清掉主库管理员；管理员备份与恢复保留原 `status`，停用账号不会被悄悄启用。`sql()` 失败即抛错、数值断言统一走 `sqlNum()`；MAIN-06 按明细断言精确销量增量并校验 `paid_at` 与 `SALES` 流水；浏览器复验全程累积控制台错误并按页归集。反向验证：`GUARD-03` 同结构无标记库被拒绝且未执行任何 `DROP`（数据与商品名原样保留），`GUARD-06` 停用管理员重置后仍为 `DISABLED`、登录仍返回 `40302`；首页注入 `console.error` 后原脚本报告「全程无报错」，现版本报 `FAIL /: [probe] 注入的控制台错误`。

### 后台订单验收准备

- 2026-12-01 在 Windows、JDK 21.0.8、Node.js 24.14.1 和独立 MySQL 8.0.43 库 `emall_test_acceptance` 上，用 `main@742af9a` 的后端执行 `node docs/testing/scripts/admin-orders.cjs`。准备待发货订单前后各通过 18 项断言。按收货人姓名片段查询的匹配订单从 3 笔增至 4 笔，排序、分页及 `40101`、`40301`、`40401`、`40001` 均符合契约。
- 用真实接口上架商品 4 并由小明下单、支付，生成订单 `EM202612017835480493022c9f`（订单 ID 4、明细 ID 6）。后台搜索命中该单，数据库确认应付 1990 分、商品库存 29、订单 `PENDING_SHIPMENT`、运单为空。独立测试进程已关闭，复测可按[双端验收步骤](testing/integration-test-cases.md#双端订单页面验收)准备同条件订单。后台订单页接入后留存双端操作证据。

### 售后数据与接口验证

- 2026-12-01 根据[谢的确认](https://github.com/rinkit7/e-mall/issues/29#issuecomment-7312054487)与 [PR #30](https://github.com/rinkit7/e-mall/pull/30) 补齐售后数据约束。独立 MySQL 8.0.43 执行 `node docs/testing/scripts/data.cjs`，24 项断言通过。空库和 `001 → 002 → 003` 升级库均验证订单唯一键与状态检查。含重复申请或非法状态时，`003` 分别以 `1062` 和 `3819` 失败，核对原表和记录完整保留。
- 在独立 MySQL 8.0.42 上验证用户端售后申请与查询、越权、并发和驳回后重复申请，以及后台按用户筛选订单。用户端关闭 Mock 后提交售后申请，刷新仍可查到记录。
- 2026-12-01 在 Windows、JDK 21、Node.js 24 和独立 MySQL 8.0.43 上，对 `main@e5f9c79` 后端执行 `node docs/testing/scripts/after-sales.cjs`，**PASS 22 / FAIL 0**，覆盖 `IT-AFTER-01` 与 `IT-AFTER-02`（含未登录/管理员鉴权隔离、资格与参数边界、同单并发仅成功一笔、本人列表/超页/详情隔离、订单详情内嵌售后省略 `order_no` 及驳回夹具防重申）。
- 2026-12-02 在 Windows、JDK 21、Node.js 24 和独立 MySQL 8.0.42 上，使用当前后端执行 `after-sales.cjs`，**PASS 36 / FAIL 0**，覆盖 `IT-AFTER-01 ~ 05`。实际审核替换了驳回夹具。已验证退款金额等于原实付金额，两次并发批准返回同一结果，订单状态、库存、销量与库存流水保持原值。模拟消息写入失败时审核更新回滚，恢复后重试只产生一条结果通知。双端页面联调待验收。
- 2026-12-02 按 PR #46 复核意见，在同一独立 MySQL 8.0.42 环境复跑 `after-sales.cjs`，**PASS 36 / FAIL 0**。`guard.cjs` **PASS 16 / FAIL 0**，新增 `GUARD-08` 指向模拟错库 API，确认脚本以退出码 1 停止，只发出 `GET /api/v1/products/1`，API 写请求为零，SQL 商品名称恢复为种子值。
- 2026-12-02 在 Windows、JDK 21、Node.js 22.22.2、MySQL 8.0.43 与 Chrome 158 上按 `IT-AFTER-07` 复验详情售后入口。先造 51 笔比目标订单更晚的订单，使订单 3 不在用户订单列表前 50 条内，再从详情点「申请售后」。售后中心按链接 ID 锁定 `EM202611240003`（选择框禁用、仅 1 个选项），提交请求体 `order_id` 与详情一致，记录置为 `PENDING`，回详情后按钮消失；不存在、非本人、未完成、已申请四类订单 ID 均给出提示且不发申请请求。**PASS 15 / FAIL 0**，全程无「演示数据」标记。
- 同日用管理端 `POST /api/v1/admin/after-sales/{id}/resolve` 造出 `REFUNDED`（退款 2198 分）与 `REJECTED` 两种结论，核对用户端售后中心的状态文案、处理时间、退款金额与消息中心两条「售后已处理」通知。**PASS 12 / FAIL 0**。后台审核页面尚未接入，本轮由接口直接发起审核，页面侧只验用户端展示。复验步骤见 [IT-AFTER-08](testing/integration-test-cases.md#售后与模拟退款)。

- 2026-12-02 后台售后页接入（张）。`src/views/order/AfterSale.vue` 由占位页改为真实页面：分页列表、状态筛选、工具栏「待审核 N 笔」，只有 `PENDING` 行给出「同意退款」与「驳回」，两者都要二次确认，成功后提示退款金额或驳回结果并刷新列表，失败保留原列表。退款金额不经过前端：`resolveAfterSale` 只提交 `{ status }`，金额由后端按原订单实付金额写入。侧栏与路由的「待联调」标记同步移除；当时 `/coupon`、`/message` 仍是占位页。契约测试 19 → **22 项**，新增「仅待审核可操作」「售后页已接到 `/admin/after-sales` 与 `/{id}/resolve` 且请求体不带金额」「路由与侧栏不再挂 pending」。`npm run build` 通过，`npm run smoke` **PASS 8 / FAIL 0**。页面行为用 CDP 在构建产物上验证（接口打桩）：3 行数据渲染、待审核 1 笔、同意退款确认框文案、提交体只含 `status`、成功提示「已退款 ¥21.98」、已处理行按钮禁用，全程无控制台报错；1440 宽下 8 列不遮挡。**未做**：真库页面级审核——本机无 Maven，无法用当次源码构建后端 jar，按 `IT-AFTER-03`、`IT-AFTER-04` 留待有后端的环境执行。
- 2026-12-02 后台看板补「待处理售后」（张）。`OverviewVO` 没有该字段，改取 `GET /admin/after-sales?status=PENDING&page_size=1` 的 `total`（只取 1 条，用 `total` 计数，不把整页记录拉回来），与售后页工具栏「待审核 N 笔」同源；请求失败显示「—」而不退回 0，避免被读成「没有待处理」。交易指标由三格改四格，另加「处理待处理售后」按钮直达 `/order/after-sale`；今日销售额与今日订单数仍为「未接入」，卡片下方写明依赖后端新增统计字段。优惠券已由 #49 移出范围，本次只补一条守卫测试（页面目录、路由与侧栏均不得再出现券入口），防止入口被重新加回。契约测试 22 → **24 项**（券入口守卫、看板计数来源与文案断言）。`npm test` **24/24**、`npm run build` 通过、`npm run smoke` **PASS 8 / FAIL 0**；在构建产物上以 CDP 打桩验证：看板按 `total` 显示「待发货订单 3 笔、待处理售后 5 笔」，请求确为 `GET /admin/after-sales?status=PENDING&page=1&page_size=1`，售后接口返回 500 时该格显示「—」、另两格为「未接入」、卡片下方提示语可见，点「处理待处理售后」落在 `/order/after-sale`；侧栏 9 项、无券入口，`/coupon` 按未知路由回落到 `/dashboard`，1440 宽下四格与按钮不遮挡，全程无控制台报错。

## PR 交付记录

自本规范引入起，每个 PR 一行。详细用例、命令和交接事项通过 PR 链接查看。登记时机与复核条件见[协作指南](../AGENTS.md#从开-pr-到合并)。

| PR | 模块与实际改动 | 验证方式及结果 |
| --- | --- | --- |
| [#16](https://github.com/rinkit7/e-mall/pull/16) | 运营后台。收拢重复源码，补齐锁文件，对接现有管理端 API，修复商品编辑、分类、图表和库存分页，标记待交付入口。 | 前端 10 项测试及构建通过，后端 60 项测试及打包通过。真实联调结果见[后台自测记录](../admin-web/README.md#自测记录)。 |
| [#25](https://github.com/rinkit7/e-mall/pull/25) | 团队协作。建立项目进度页，明确 PR 文档规范和浏览器冒烟测试的环境要求。 | 15 份 Markdown、102 处相对引用和 6 个 JSON 示例核查通过。Node.js 24.14.1 构建通过，39 项浏览器 Mock 冒烟通过。 |
| [#26](https://github.com/rinkit7/e-mall/pull/26) | 用户端。首页「猜你喜欢」接入混合推荐接口，游客热门与登录个性化分流，卡片展示推荐理由；同步更新用户端说明与推荐契约的前端接入节。复核后修正真实账号降级到 Mock 时的推荐身份口径，避免冒用演示账号偏好。 | `npm run build` 通过。Node.js 22.22.2 + Chrome 无头 Mock 冒烟 **PASS 46 / FAIL 0**，新增 7 条推荐断言（游客热门、理由取值、条数上限、登录后个性化、卡片字段复用、真实账号降级按游客推荐）。真实接口联调由 PR #27 补做。 |
| [#27](https://github.com/rinkit7/e-mall/pull/27) | 测试。把用户端 40 条集成用例落成可重复执行脚本（`docs/testing/scripts`），新增关闭 Mock 的浏览器复验入口 `npm run test:real`，并在真实后端 + 独立 MySQL 测试库上执行登记结果。复核后加固：重置改为按库归属标记判定（新增 `init.cjs` 接管入口与 `guard.cjs` 反向用例）、DATA 组改跑独立库、管理员状态随备份保留、迁移与 GUARD 每次使用独立临时库、SQL 失败即抛错、销量断言改精确增量、浏览器按页累积控制台错误。 | 真实接口联调 **164 项断言全 PASS**：DATA 16、MAIN 53、STOCK/CANCEL/IDEM 30、REV/MSG 34、REC 18、重置保护反向用例 13，加浏览器复验 14。GUARD 补验通过，已有同名库数据保留，建库撞名时仅清理本轮已创建的库。用户端 40 条用例执行 39 条，仅 IT-CANCEL-03 因自动关单未交付阻塞。 |
| [#28](https://github.com/rinkit7/e-mall/pull/28) | 交易履约。交付管理端订单分页、详情和发货，接入发货通知。 | Maven 64 项测试通过。MySQL 与 Chrome 验证管理员接口发货、并发与回滚，以及同单收货评价。 |
| [#30](https://github.com/rinkit7/e-mall/pull/30) | 交易售后。登记 Issue #29 已确认的申请资格、模拟退款、通知及验收规则。 | 核对 5 份文档、42 处本地链接、6 个 JSON 示例及 5 个售后用例编号。 |
| [#31](https://github.com/rinkit7/e-mall/pull/31) | 交易售后。交付用户端申请、列表与详情，补后台订单用户筛选和发货边界单测。 | Maven 68 项测试通过，独立 MySQL 和关闭 Mock 的 Chrome 实测通过。 |
| [#32](https://github.com/rinkit7/e-mall/pull/32) | 测试与数据约束。将 IT-ADMIN-07 脚本化，准备双端验收数据及步骤；按 [Issue #29](https://github.com/rinkit7/e-mall/issues/29) 与 [PR #30](https://github.com/rinkit7/e-mall/pull/30) 补齐新建库与旧库的售后数据约束及自动化校验。 | 独立 MySQL 8.0.43 上订单查询 18 项断言通过，成功准备待发货订单。DATA 组 24 项断言通过。双端页面验收与售后审核接口验收分别等待对应页面和接口交付。 |
| [#33](https://github.com/rinkit7/e-mall/pull/33) | 测试。补 IT-ADMIN-07 的下单用户筛选、列表与详情用户 ID、非法用户 ID 断言。 | 独立 MySQL 8.0.42 上，新增待发货订单前后各通过 22 项断言。 |
| [#34](https://github.com/rinkit7/e-mall/pull/34) | 测试。新增用户端售后集成测试脚本 `docs/testing/scripts/after-sales.cjs`，将 `IT-AFTER-01` 与 `IT-AFTER-02` 自动化（驳回步骤用夹具预验，管理端审核接口交付后补真实路径）。 | 独立 MySQL 8.0.43 + `main@e5f9c79` 后端执行 `node docs/testing/scripts/after-sales.cjs`，**PASS 22 / FAIL 0**。管理端审核与退款（`IT-AFTER-03 ~ 05`）随审核接口交付后补齐。 |
| [#35](https://github.com/rinkit7/e-mall/pull/35) | 运营后台。订单管理页接入管理端订单列表 / 详情 / 发货，新增 `api/orders.js` 与发货表单校验纯函数；列表与详情补 `user_id`，工具栏按用户 ID 筛选，详情请求加竞态守卫；看板「待发货」改取订单总数；移除订单页待联调标记并同步 README 与进度页。 | `npm test` 14 项通过（新增用户 ID 筛选参数归一化，扩展订单页接线断言），`npm run build` 通过。真实后端页面级联调待主流程验收一并执行。 |
| [#36](https://github.com/rinkit7/e-mall/pull/36) | 发货通知。登记后台发货、用户端通知与收货评价的本地页面复验。 | 后台 14 项契约测试通过，独立 MySQL 和关闭 Mock 的 Chrome 完成同单复验与通知去重核对。 |
| [#37](https://github.com/rinkit7/e-mall/pull/37) | 维护。售后管理页的契约提示原先指向不存在的锚点，改指「售后接口」；新增契约测试校验所有 `contract-hint` 的文档路径与标题锚点；同步刷新进度页核对基线到 `ff29f05`、P0 与 #35 的合并状态、售后 P1 的契约阻塞说明。 | `npm test` 15 项通过（新增 1 项），`npm run build` 通过。 |
| [#38](https://github.com/rinkit7/e-mall/pull/38) | 用户端。售后申请保留非本人或不存在订单的 `40401`，区分通用路由缺失并保留演示降级。补 `IT-AFTER-06` 和纯 Mock 冒烟前置条件。 | `npm run build` 通过，`test:after-sale` **PASS 5 / FAIL 0**，纯 Mock 冒烟 **PASS 46 / FAIL 0**。独立 MySQL 8.0.43 和真实后端验证同号他人订单拒绝、缺路由仍降级，并核对真实库无新增申请。 |
| [#39](https://github.com/rinkit7/e-mall/pull/39) | 测试验收。发布[购物主流程双端验收记录](testing/dual-order-acceptance-2026-12-02.md)，登记 P0 通过。 | `main@ff29f05`、独立 MySQL 8.0.43 与两端 Chrome，关闭用户端 Mock。24 项断言全部通过，12 张截图随记录提交。 |
| [#40](https://github.com/rinkit7/e-mall/pull/40) | 运营后台与测试。请求失败时不再抛未处理异常：分页列表保留旧数据，订单详情、发货、商品、分类、配置、库存与用户操作失败只提示并保持弹窗。新增 `npm run smoke` 用 CDP 驱动无头 Chrome 跑构建产物，把分页失败与竞态从人工复验改为行为测试；新增[后台部署前回归清单](testing/admin-regression-checklist.md)并同步 README、用例页与进度页。 | `main@fb58310`、Node 22.22.2、Chrome 158：`npm test` 17 项通过，`npm run build` 通过，`npm run smoke` **PASS 8 / FAIL 0**。反向验证两次：去掉守卫 `redirect` 后重建，冒烟出现 4 项 FAIL；首次导航后注入 `console.error`，第 5 项出现 1 项 FAIL（报错累积判定生效，早期导航不被后续清空）。页面级 IT-ADMIN-01 ~ 08 随后在 JDK 21、MySQL 8.0.43 独立库与 Chrome 环境下执行，8 条用例 78 项断言全部通过。 |
| [#43](https://github.com/rinkit7/e-mall/pull/43) | 文档与后台修复。补[运营后台演示动线](testing/admin-demo-script.md)：P1 后台侧演示顺序（11 步）、讲解口径与「不要承诺」清单，并给出请求失败不白屏的现场验证段；[消息契约](https://github.com/rinkit7/e-mall/blob/f3cf7bbb8635704161824121e2f68eca28052044/docs/api/review-message-api.md#5-管理端消息能力需求待确认不是契约)新增「管理端消息能力」需求节，写明列表需要的字段、发送前必须先定的三个口径与已读标记，标明为需求而非契约；新增 [P2 范围评估](p2-scope-assessment.md)草稿，含现状核实、券与关单待定口径、后台候选能力与 7 个待确认问题。订单页「用户 ID」筛选的控件 `min` 由 1 改为 0：原先输入 `0` 会被夹成 `1`，用户以为清空了筛选，实际查的是用户 1 的订单。 | `main@0ef5bf39`、Node 22.22.2：`npm test` **18 项通过**（新增用户 ID 筛选 1 项）；全仓 Markdown 21 份、175 处相对链接 + 5 处纯锚点（另 38 处外链不参与离线校验），逐条校验文件与标题锚点后 **0 处失效**。演示动线中的路由、按钮文案、阈值来源均按当前源码核对。 |
| [#44](https://github.com/rinkit7/e-mall/pull/44) | 用户端。订单详情接入售后入口，按订单 ID 校验并锁定申请目标，覆盖首页外旧订单及真实与演示数据切换。交付[用户端演示动线](testing/user-demo-script.md)，补 `IT-AFTER-07`。 | 原提交在独立 MySQL 8.0.43 与 Chrome 验证订单 3 正常申请。修订后在 Windows / Node.js 24 执行 `npm run test:after-sale`，**10 项通过**，包括旧订单、无效链接及数据源回归。`npm run build` 在默认与关闭 Mock 配置下通过。修订后的浏览器与真库路径已按 `IT-AFTER-07` 复验，15 项断言通过。 |
| [#45](https://github.com/rinkit7/e-mall/pull/45) | 运营后台自查，只含张负责的模块。售后状态文案由「待处理 / 已拒绝」改为「待审核 / 已驳回」，与 `after_sale_request.status` 库注释和用户端文案一致，并新增一致性测试锁住三处；售后页提示改为「管理端审核待交付、用户端申请已实现」；`api/orders.js` 注释补 `user_id`；回归清单 `npm test` 判据 17 → 19、IT-ADMIN-04 的分页前提按库存页实际默认值（每页 20 条，第 4 页即第 61–80 件）改写；演示动线的低库存接口补全为 `/admin/products/low-stock`；后台 README 与进度页同步。 | `main@f3cf7bbb`、Node 22.22.2、Chrome 158：`npm test` **19 项通过 / 0 失败**（新增 1 项文案一致性）；`npm run build` 通过，无分包体积告警；`npm run smoke` **PASS 8 / FAIL 0**。反向验证：把状态文案改回「待处理」后新测试 FAIL，还原后 19/19。全仓 Markdown 21 份、175 处相对链接 + 5 处纯锚点（另 39 处外链不参与离线校验），**0 处失效**。 |
| [#46](https://github.com/rinkit7/e-mall/pull/46) | 交易。交付管理端售后分页、审核驳回、全额模拟退款和结果通知。脚本在登录前核验 API 与 SQL 使用同一测试库，补错库反向用例。同步售后契约、项目进度、两端演示说明与后台占位提示。 | JDK 21 下 `mvn -o verify` 68 项通过。独立 MySQL 8.0.42 下售后 36 项、后台订单 22 项断言通过。复核修订后错库模拟只发出一条 GET，`guard.cjs` 16 项通过。后台契约 19 项、用户端售后组件 10 项通过。 |
| [#47](https://github.com/rinkit7/e-mall/pull/47) | 用户端。售后中心新增三态标签和处理时间，核对模拟退款金额与结果通知。补齐旧订单入口真库复验，并登记 [IT-AFTER-08](testing/integration-test-cases.md#售后与模拟退款)。 | 独立 MySQL 8.0.43、Chrome 158、关闭 Mock。IT-AFTER-07 通过 15 项断言，经管理端接口发起审核后，用户端结论与通知通过 12 项断言。前端构建及售后测试 10 项通过，复核用模拟响应验证三态渲染。后台页面接入后复跑双端路径。 |
| [#48](https://github.com/rinkit7/e-mall/pull/48) | 运营后台。售后管理页由占位页改为真实页面，对接 [管理端售后列表与审核](api/user-web-order.md#管理端售后列表与审核)：分页列表、状态筛选、待审核笔数，只有 `PENDING` 可同意退款或驳回，两者均二次确认；退款金额只由后端按原订单实付写入，前端只提交结论。移除售后入口的「待联调」标记，同步八处文档口径。 | `npm test` **22/22**、`npm run build` 通过、`npm run smoke` **PASS 8 / FAIL 0**；页面行为在产物上用 CDP 打桩验证（3 行渲染、确认框文案、提交体只含 `status`、成功提示、已处理行禁用、1440 宽无遮挡、全程无控制台报错）。真库页面级审核按 `IT-AFTER-03`、`IT-AFTER-04` 待有后端环境执行。 |
| [#49](https://github.com/rinkit7/e-mall/pull/49) | 新增用户端 AI 对话和站内导航、未支付三分钟自动关单，移除优惠券入口与交付范围。 | 后端 72 项、真实订单流转 34 项、合入 #48 后重跑后台契约 22/22、浏览器冒烟 8/8 及双端构建，均通过。独立 MySQL 验证迁移与自动关单。Chrome 验证模型替身、站内指南和页面跳转。 |
| [#50](https://github.com/rinkit7/e-mall/pull/50) | 运营后台。看板「交易指标」由三格改四格：待处理售后不再写「未接入」，改取管理端售后列表 `status=PENDING` 的 `total` 计数，取不到显示「—」；新增「处理待处理售后」按钮直达售后页；今日销售额与今日订单数保持「未接入」并写明依赖后端新增字段。补券入口守卫，同步两端演示动线、回归清单、集成用例与 P2 范围评估。 | `npm test` **24/24**、`npm run build` 通过、`npm run smoke` **PASS 8 / FAIL 0**；构建产物上 CDP 打桩验证看板四格取值与请求参数、售后接口 500 时显示「—」、按钮跳转、侧栏 9 项、`/coupon` 回落到 `/dashboard`、全程无控制台报错。 |
| [#52](https://github.com/rinkit7/e-mall/pull/52) | 用户端接入待支付倒计时与到期回读。复核修订修复支付失败时的刷新、列表翻页竞态及 Mock 状态筛选。补录后台售后页面级真库复验。 | 原提交在独立 MySQL 8.0.43、JDK 21 与 Chrome 158 下通过 23 项断言。修订后倒计时测试 12 项、售后测试 10 项、后台契约测试 25 项及两端生产构建通过。 |
| [#53](https://github.com/rinkit7/e-mall/pull/53) | 接手朱的平台维护和集成部署。补齐今日销售额和订单数、库存流水，修复调库并发差值、商品引用保护和启动就绪检查。 | 后端 73 项、后台 25 项、平台接口 9 项、部署冒烟 7 项通过。独立 MySQL 和 Chrome 实测看板、流水与售后页面，见[验收记录](deployment/acceptance.md)。 |
| [#54](https://github.com/rinkit7/e-mall/pull/54) | 消息管理与 P2 范围收口。后端交付管理端消息分页查询与单用户定向发送；运营后台 `/message` 接入真实列表、筛选与定向发送并移除「待联调」标记；P2 定案首版不纳入用户角色调整并移除 `/users` 占位入口，同步收口相关文档。 | Maven 73 项及打包通过；独立 MySQL 验证 IT-MSG-05 至 07 共 10 项断言、既有评价与消息联调 34 项通过；后台 `npm test` **28/28 通过**、`npm run build` 通过。 |
| [#56](https://github.com/rinkit7/e-mall/pull/56) | AI 客服与双端缺陷修复。后端引入 Spring AI 2.0（DeepSeek + `AI_KEY`）并支持 Function Calling（注册/查商品/加购），接口改可选认证；用户端首页内嵌 AI 客服抽屉并修复商品图重复/裂图、搜索排序重置、底栏遮挡、0 评价空白与注册校验；种子数据扩充至 16 件商品与 4 大分类，全部配齐真实商品实物图（JPG）及 4 条默认系统配置。 | 后端 `mvn test` 73/73、用户端单测 22/22 + 构建、管理端 `npm test` 28/28 + 构建全部通过；本地 `emall_dev` 与双端浏览器复验通过。 |
| [#57](https://github.com/rinkit7/e-mall/pull/57) | 用户端桌面商城。按 Google Store（Material Design 3）风格重塑顶栏、首页、商品卡片、分类、搜索与 AI 客服抽屉，深度优化商品详情页（面包屑、吸顶画廊、校园保障条、立省金额与实时小计、评价概览）；同步扩充 `mock` 与 `seed.sql` 至 24 件商品与 4 大分类，全部配齐 800×600 高清实物图；支持列表直接加购及购物车/结算金额摘要。 | 生产构建通过（24 张商品图全部打包），用户端单测 22 项通过，本地浏览器复验首页 23 张在售卡片 0 裂图及详情页正常渲染。覆盖 [IT-WEB-CART-01](testing/integration-test-cases.md)，真实后端交易待联调。 |
