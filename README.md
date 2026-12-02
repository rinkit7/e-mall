# 智能化校园购物系统

面向校园购物场景的五人课程设计项目。项目覆盖商品管理与浏览检索、收货地址、购物车、结算下单、模拟支付、未支付三分钟关单、发货与确认收货、商品评价、售后申请、站内消息、基础统计和用户端 AI 助手。

| 成员 | 负责模块 |
| --- | --- |
| 朱 | 原交付基础平台、认证授权、收货地址、商品与库存及后台基础接口 |
| 谢 | 交易、订单与售后，接手基础平台维护、商品库存、后台统计和集成部署 |
| 郭 | 用户端页面与接口联调 |
| 张 | 运营后台页面与接口联调 |
| 饶 | 数据库设计与迁移、商品评价、站内消息、推荐服务、集成测试 |

## 本地运行

后端需要 JDK 17+、Maven 3.6.3+ 和 MySQL 8.0.16+。技术栈采用 Spring Boot 4.1.3、MyBatis-Plus、Spring JDBC、Vue 3 与 Vite。

### 1. 初始化本地开发库

在仓库根目录启动 MySQL 客户端（如 `mysql --default-character-set=utf8mb4 -u root -p`）并执行初始化脚本。

> **注意**：`schema.sql` 会按外键依赖逆序删除并重建全部 13 张表，仅用于空库初始化或本地开发库重置。包含业务数据的共享库或演示库请按 [已有库升级](docs/database/design.md#已有库升级) 执行增量迁移。

```sql
CREATE DATABASE emall_dev DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE emall_dev;
SOURCE docs/database/sql/schema.sql;
SOURCE docs/database/sql/seed.sql;
```

`seed.sql` 为可选的虚构测试数据，仅在空表导入一次。预置用户账号为小明（学号 `2023001` / 手机 `13800000001`）和小红（学号 `2023002` / 手机 `13800000002`），登录密码均为 `123456`。开发环境注册流程须先请求短信验证码，再提交固定验证码 `123456`。

### 2. 构建与启动后端

已初始化的数据库须执行 [004 支付截止时间迁移](docs/database/design.md#已有库升级) 后再启动当前后端。新库使用当前 `schema.sql` 即可。种子待支付订单的截止时间为导入时刻加三分钟。

在当前终端配置以下环境变量（PowerShell 使用 `$env:变量名 = '值'`，Bash 使用 `export 变量名='值'`）：

| 环境变量 | 说明 |
| --- | --- |
| `SPRING_PROFILES_ACTIVE` | 开发与联调设为 `mysql,dev`；生产部署设为 `mysql`（未接入真实短信服务时不可发送注册验证码）。 |
| `EMALL_DB_URL` | `jdbc:mysql://127.0.0.1:3306/emall_dev?serverTimezone=Asia/Shanghai` |
| `EMALL_DB_USERNAME`、`EMALL_DB_PASSWORD` | 数据库连接账号与密码 |
| `EMALL_JWT_SECRET` | JWT 签名密钥，UTF-8 编码不少于 32 字节 |
| `EMALL_ADMIN_USERNAME`、`EMALL_ADMIN_PASSWORD` | 首次初始化管理员时配置。用户名默认 `admin`（1–64 字符），密码须不少于 12 字符且 UTF-8 不超过 72 字节；密码留空则跳过初始化，非空且不符合长度要求将终止应用启动。 |

启动时固定 JVM 时区为 `Asia/Shanghai`：

```bash
cd backend
mvn "-Dspring-boot.run.jvmArguments=-Duser.timezone=Asia/Shanghai" spring-boot:run
```

等 `GET http://localhost:8080/api/health` 返回 HTTP 200 和 `{"status":"UP"}` 后再登录。启动任务未完成时返回 HTTP 503。`GET http://localhost:8080/api/v1/categories` 可验证数据库连接。仅验证 Web 容器时，可直接运行 `mvn spring-boot:run`。在 `backend/` 目录执行 `mvn test` 运行自动化测试，执行 `mvn package` 构建可执行 JAR。

AI 助手在启用 MySQL 的后端中提供站内指南。启用模型问答时，仅在后端环境中设置以下变量。

| 环境变量 | 说明 |
| --- | --- |
| `EMALL_ASSISTANT_API_URL` | 模型服务的完整 Chat Completions 地址，例如 `https://api.openai.com/v1/chat/completions` |
| `EMALL_ASSISTANT_MODEL` | 所选模型标识，服务须支持 JSON 对象输出 |
| `EMALL_ASSISTANT_API_KEY` | 服务需要鉴权时使用的密钥，仅由后端读取 |

配置模型后，用户输入及最近的对话会发送给该服务。未配置模型或模型暂不可用时，助手显示「站内指南」并提供系统内操作帮助和入口。详见[助手接口契约](docs/api/user-web-assistant.md)。

### 3. 启动前端

用户端与运营后台开发与构建使用 Node.js 18.x 或 20+（推荐 22+），并需要 npm。从仓库根目录启动用户端开发服务器，默认监听 `http://localhost:5173`，代理与联调配置见[用户端说明](user-web/README.md)。

```bash
cd user-web
npm ci
npm run dev
```

运营后台开发服务器默认监听 `http://localhost:5174`，接口代理、测试与模块联调状态见[运营后台说明](admin-web/README.md)。

```bash
cd admin-web
npm ci
npm run dev
```

#### 浏览器冒烟测试

运行 `npm run test:smoke` 使用 Node.js 22+ 和 Chrome。Node.js 22 默认提供脚本所需的全局 `WebSocket`。启动与运行步骤见[用户端构建与测试](user-web/README.md#构建与测试)。

## 项目文档

- [协作规范](AGENTS.md)
- [项目进度与下一步](docs/project-status.md)
- [API 索引与公共约定](docs/api/README.md)
- [数据库设计与迁移](docs/database/design.md)
- [交易后端内部约定](docs/backend/trade-conventions.md)
- [集成测试用例](docs/testing/integration-test-cases.md)
- [干净环境部署与验收](docs/deployment/clean-deploy.md)
