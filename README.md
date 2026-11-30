# 智能化校园购物系统

面向校园购物的五人课程设计。用户端提供商品浏览、购物车、下单、评价和消息。首版目标是跑通上架到收货的交易流程，支付采用模拟方式，物流信息由运营人员录入。接口交付状态见 [API 索引](docs/api/README.md)。

| 成员 | 负责模块 |
| --- | --- |
| 朱 | 基础平台、认证、地址、商品、库存、后台接口和部署 |
| 谢 | 购物车、下单、订单状态、支付、履约和售后 |
| 郭 | 用户端页面和接口联调 |
| 张 | 运营后台页面和接口联调 |
| 饶 | 数据库、评价、消息、推荐与集成测试 |

## 本地运行

后端使用 JDK 17+、Maven、Spring Boot 和 MySQL 8.0.16+。前端使用 Node.js、npm、Vue 和 Vite。

### 1. 准备本地开发库

从仓库根目录启动 MySQL 客户端，例如 `mysql --default-character-set=utf8mb4 -u root -p`。

**`schema.sql` 执行时会删除并重建项目的 13 张表。请检查当前库名为本地开发库。已有数据的联调库或演示库按 [数据库升级步骤](docs/database/design.md#已有库升级) 操作。**

```sql
CREATE DATABASE emall_dev DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE emall_dev;
SOURCE docs/database/sql/schema.sql;
SOURCE docs/database/sql/seed.sql;
```

`seed.sql` 是可选的虚构测试数据，按空表导入一次。种子账号可用学号 `2023001`、`2023002` 登录，密码均为 `123456`。需要新注册时，先请求短信验证码，再使用开发验证码 `123456`。

### 2. 启动后端

在当前终端设置下列环境变量。Windows PowerShell 使用 `$env:变量名 = '值'`，Bash 使用 `export 变量名='值'`。

| 环境变量 | 值 |
| --- | --- |
| `SPRING_PROFILES_ACTIVE` | 开发联调用 `mysql,dev`。部署用 `mysql`，启用真实短信服务前注册不可用。 |
| `EMALL_DB_URL` | `jdbc:mysql://127.0.0.1:3306/emall_dev?serverTimezone=Asia/Shanghai` |
| `EMALL_DB_USERNAME`、`EMALL_DB_PASSWORD` | 本地开发库账号和密码 |
| `EMALL_JWT_SECRET` | 随机生成的密钥，UTF-8 至少 32 字节 |
| `EMALL_ADMIN_USERNAME`、`EMALL_ADMIN_PASSWORD` | 需要创建首位管理员时填写。用户名默认 `admin`。密码至少 12 字符、UTF-8 最多 72 字节，留空时跳过创建。 |

启动 JVM 时固定为 `Asia/Shanghai`。

```bash
cd backend
mvn "-Dspring-boot.run.jvmArguments=-Duser.timezone=Asia/Shanghai" spring-boot:run
```

`GET http://localhost:8080/api/health` 应返回 `{"status":"UP"}`。再通过 `GET http://localhost:8080/api/v1/categories` 验证数据库访问。仅检查应用能否启动时，可省略 MySQL profile 和上述环境配置，运行 `mvn spring-boot:run` 后访问健康接口。

### 3. 启动用户端

从仓库根目录执行，浏览器打开 `http://localhost:5173`。代理和联调方式见 [用户端](user-web/README.md)。

```bash
cd user-web
npm ci
npm run dev
```

## 项目文档

- [协作规则](AGENTS.md)
- [API 索引和公共约定](docs/api/README.md)
- [数据库设计与迁移](docs/database/design.md)
- [交易后端内部约定](docs/backend/trade-conventions.md)
- [集成测试用例](docs/testing/integration-test-cases.md)
