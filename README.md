# 智能化校园购物系统

面向校园购物场景的五人课程设计。项目包含用户端、运营后台、业务后端和数据与智能服务。首版先跑通购物主流程，再补齐营销、评价、消息、智能功能和统计。

## 技术栈

- 后端使用 Spring Boot 搭建应用，使用 Spring MVC 实现 Web 接口。
- 用户端和运营后台使用 Vue。
- 数据库使用 MySQL。

## 首版范围

1. 后台新增商品、管理库存并上架。
2. 用户注册登录，浏览或搜索商品，管理收货地址并加入购物车。
3. 用户结算下单并完成模拟支付，后台录入物流信息并发货。
4. 用户查看物流、确认收货并评价。另行验证未支付取消和售后退款流程。

首版采用模拟支付，物流信息由运营后台录入。真实支付渠道和物流平台接入留作后续扩展。智能功能首版选择一个方向，优先评估基于浏览或购买记录的商品推荐。

## 五人分工

| 成员 | 模块 | 主要交付 |
| --- | --- | --- |
| 谢 | 交易与履约后端 | 购物车与结算、订单创建取消和状态流转、支付与优惠券、退款售后、配送与物流接口。 |
| 郭 | 用户端前端 | 登录注册、个人中心与地址、首页分类和搜索、商品详情、购物车结算支付、订单售后、评价消息和推荐展示。 |
| 张 | 运营后台前端 | 后台登录、菜单和布局、数据看板、用户与权限、商品分类与库存、订单售后、优惠券、消息和系统配置页面。 |
| 饶 | 数据与智能服务 | 数据库设计、SQL 和测试数据、智能服务、评价与消息后端、集成测试、测试报告及项目文档汇总。 |
| 朱 | 基础平台与商品后端 | 工程框架、认证权限、用户与地址、商品分类和库存、基础搜索、报表统计、系统配置与集成部署。 |

每位成员交付本模块代码、接口或页面说明和自测结果。饶汇总测试和交付材料，朱核验部署流程。

## 开发里程碑

| 阶段 | 并行工作 | 阶段验收 |
| --- | --- | --- |
| 1. 基础搭建 | 朱搭建后端框架与认证，饶准备数据库初版，谢梳理交易状态和接口，两端前端搭建路由与布局。 | 环境能启动，数据库能初始化，两端框架可运行，关键接口有示例。 |
| 2. 登录与商品 | 接通登录、地址、商品分类、列表、详情、搜索与库存。谢推进交易，饶起草评价与消息服务。 | 后台可新增并上架商品。用户可登录、浏览商品和管理地址。 |
| 3. 交易与履约 | 联调购物车、下单、支付、取消、发货、收货及售后，记录和修复缺陷。 | 同一笔订单可从下单流转到收货，取消和售后分支可单独验证。 |
| 4. 扩展与交付 | 补齐优惠券、评价、消息、所选智能功能和报表，执行回归测试，整理演示与部署材料。 | 主流程与异常流程通过验收。提交 SQL、接口说明、测试报告、部署说明和演示材料。 |

以阶段验收结果推进。课程截止日期、各阶段完成时间和具体智能方向由小组确认后更新。

## 获取项目

有仓库权限的成员可以克隆项目。

```bash
git clone https://github.com/rinkit7/e-mall.git
cd e-mall
```

### 启动后端

后端位于 `backend/`，使用 Spring Boot 4.1.3 和 Maven。安装 JDK 17 或更高版本，以及 Maven 3.6.3 或更高版本。

```bash
cd backend
mvn spring-boot:run
```

访问 `http://localhost:8080/api/health`，预期收到 HTTP 200 和 `{"status":"UP"}`。在 `backend/` 运行 `mvn test` 执行启动与接口测试，运行 `mvn package` 构建可执行 JAR。

### 连接 MySQL

默认配置可直接启动后端。需要连接 MySQL 时，先在开发环境建立数据库，设置以下环境变量，再执行同一启动命令。

| 变量 | 示例或填写方式 |
| --- | --- |
| `SPRING_PROFILES_ACTIVE` | `mysql` |
| `EMALL_DB_URL` | `jdbc:mysql://127.0.0.1:3306/emall?serverTimezone=Asia/Shanghai` |
| `EMALL_DB_USERNAME` | 开发数据库账号 |
| `EMALL_DB_PASSWORD` | 开发数据库密码 |

[数据库设计初稿](docs/database/design.md) 记录表关系和待确认的字段。初始化 SQL 在数据模块中交付。健康接口用于验证 Web 服务，数据库连接可单独通过测试查询验证。

## 基础平台联调

后端运行在 MySQL 8.0.16+。空库初始化或本地重置时先导入 [schema.sql](docs/database/sql/schema.sql)，再导入可选的 [seed.sql](docs/database/sql/seed.sql) 开发夹具（**注意：[schema.sql](docs/database/sql/schema.sql) 顶部包含逆序 `DROP TABLE IF EXISTS`，会清空全部 13 张表，仅用于空库初始化或本地开发库重置；已有数据的共享联调库或演示库切勿执行**）。已有数据的库升级时依次核对 [001 订单迁移](docs/database/sql/migrations/001_align_order_schema.sql) 和 [002 基础平台迁移](docs/database/sql/migrations/002_integrate_platform.sql)，根据已应用的版本执行剩余脚本。

开发联调设置以下环境变量。

| 环境变量 | 用途 |
| --- | --- |
| `SPRING_PROFILES_ACTIVE` | 开发使用 `mysql,dev`。部署时使用 `mysql`。 |
| `EMALL_DB_URL` | MySQL JDBC 地址，例如 `jdbc:mysql://localhost:3306/emall_dev?serverTimezone=Asia/Shanghai`。 |
| `EMALL_DB_USERNAME` 和 `EMALL_DB_PASSWORD` | 环境专用的数据库账号和密码。 |
| `EMALL_JWT_SECRET` | 随机生成并妥善保存的至少 32 字节密钥。 |
| `EMALL_ADMIN_USERNAME` 和 `EMALL_ADMIN_PASSWORD` | 需要引导首位管理员时设置。用户名默认为 `admin`，密码由部署者提供，至少 12 字符。 |
| `TZ`（或 JVM 时区参数） | 部署环境固定 `TZ=Asia/Shanghai`（或启动加 `-Duser.timezone=Asia/Shanghai`），确保数据库 `DATETIME` 字面值与接口 `+08:00` 口径一致。 |

在 `backend/` 运行 `mvn spring-boot:run`。开发注册先调用短信验证码接口，再使用固定开发验证码 `123456`。前端 Vite 代理保留 `/api` 原路径。部署环境接入短信渠道前，发送验证码和注册会返回业务错误。

参见 [A 组认证、用户与地址](docs/api/user-web-auth-user.md)、[B 组分类与商品](docs/api/user-web-product.md) 及 [交易模块对接约定](docs/backend/trade-conventions.md)。启动后可用 `GET /api/health` 和 `GET /api/v1/categories` 检查服务与数据库。

## 项目文档

- [接口总约定](docs/api/README.md)汇总公共格式并链接各模块契约。
- [数据库设计](docs/database/design.md)说明表结构、初始化与迁移。
- [团队技术对齐](docs/team/alignment.md)记录当前进展和待确认事项。
- **[待交付后端任务（谢 / 饶）](docs/team/pending-backend-tasks.md)**：订单、售后、消息接口与种子数据的逐字段交付依据，以及验收清单。
- [用户端说明](user-web/README.md)记录运行、数据来源与测试入口。
- [集成测试用例](docs/testing/integration-test-cases.md)和[用户端已知问题](docs/testing/user-web-mvp-known-issues.md)记录测试与联调事项。

## 验收重点

- 用同一套固定测试数据演示上架、购买、模拟支付、发货、收货和评价。
- 检查库存不足、重复操作、未支付取消、退款状态和用户数据隔离。
- 检查优惠券金额、消息接收与已读、推荐商品状态及统计口径。
- 记录测试环境、实际结果、遗留问题与负责人。部署说明应支持组员复现初始化和启动过程。

分支命名、提交格式、PR 审查、接口变更和多 Agent 交接见 [AGENTS.md](AGENTS.md)。
