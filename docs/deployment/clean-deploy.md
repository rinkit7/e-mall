# 干净环境部署与验收

以下命令从仓库根目录执行。通过一次全新检出和独立的空数据库验证构建、数据库初始化、后端登录与两端页面。准备 JDK 21、Maven、Node.js 22、npm、MySQL 8.0.16+，浏览器测试使用 Chrome。实际执行记录见[部署验收记录](acceptance.md)。

## 初始化数据库

新库按[根 README](../../README.md#1-初始化本地开发库)创建，导入 `docs/database/sql/schema.sql`。独立验收库还可导入 `docs/database/sql/seed.sql`，获得演示用户、产品和订单。已有数据的环境按[增量迁移](../database/design.md#已有库升级)升级至 004 后启动应用。

## 构建与启动

在后端进程环境配置[实际变量](../../README.md#2-构建与启动后端)。新库第一次启动设置管理员用户名和符合长度要求的密码。部署使用 `mysql` profile，开发展示固定验证码时使用仅监听本地的 `mysql,dev`。应用的 JDBC 会话和看板统计统一使用 UTC+8。

```bash
mvn -f backend/pom.xml clean verify
java -Duser.timezone=Asia/Shanghai -jar backend/target/emall-backend-0.0.1-SNAPSHOT.jar --spring.profiles.active=mysql
```

轮询 `GET /api/health`，收到 HTTP 200 和 `{"status":"UP"}` 后再进行登录。初始化期间返回 HTTP 503。

在另一个终端构建两个前端。

```bash
npm --prefix user-web ci
npm --prefix admin-web ci
VITE_USE_MOCK=false npm --prefix user-web run build
npm --prefix admin-web run build
```

PowerShell 里先设置 `$env:VITE_USE_MOCK='false'`，再执行用户端构建。静态产物分别位于 `user-web/dist` 和 `admin-web/dist`。

## 静态托管

用户端与管理端各用一个站点根路径，可以使用不同域名或端口。两个站点均把 `/api/` 原路径代理到后端，其余页面地址回退到各自的 `index.html`。Nginx 可参考[站点配置样例](nginx.conf.example)，替换域名和目录后执行 `nginx -t` 检查再重新加载。配置示例中的两个 `.test` 域名用于演示。正式对外访问时按所用域名配置 HTTPS。

用本机生产构建验证时，Vite 的默认开发代理会被预览服务器沿用，默认转发到 `http://localhost:8080`。后端监听 8080 时可使用以下命令分别启动。

```bash
npm --prefix user-web run preview -- --host 127.0.0.1 --port 5173 --strictPort
npm --prefix admin-web run preview -- --host 127.0.0.1 --port 5174 --strictPort
```

## 验收

在当前 PowerShell 会话设置验收管理员的 `EMALL_ADMIN_USERNAME` 和 `EMALL_ADMIN_PASSWORD`，执行[部署冒烟](smoke.ps1)。脚本检查两站点的直接页面访问、API 反向代理和真实管理端登录。

```powershell
./docs/deployment/smoke.ps1 -UserWeb http://127.0.0.1:5173 -AdminWeb http://127.0.0.1:5174
```

然后按[集成测试用例](../testing/integration-test-cases.md)核对看板、库存流水和售后页面。使用独立验收库运行[平台验收脚本](../testing/scripts/README.md#执行)。
