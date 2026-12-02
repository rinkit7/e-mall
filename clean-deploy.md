# 干净环境部署步骤

> 目标：在**空数据库、空构建产物、无本地私有配置**的环境里，从 `89362b2` 构建并启动后端、用户端、管理端，跑通冒烟。
> 仓库目录以实际为准，下面按 `backend/`、`user-h5/`、`admin-web/`、`sql/` 写；名字不同就替换。

## 0. 干净环境定义

执行前确认：

- 新克隆的仓库，`git rev-parse HEAD` 是 `89362b2` 或更新的 main；
- 数据库是空的，或已按 `sql/schema.sql` 重建；
- 删除过 `backend/target`、`user-h5/node_modules`、`admin-web/node_modules`、两端 `dist`；
- 没有 `application-local.yml`、`.env.local` 这类本地私有配置；
- 记录机器信息，后面填验收记录。

```bash
git clone <仓库地址> campus-shop
cd campus-shop
git log -1 --oneline
```

## 1. 版本检查

| 组件 | 要求 | 检查命令 |
| --- | --- | --- |
| JDK | 17+ | `java -version` |
| Maven | 3.6+ | `mvn -v` |
| Node | 18+ | `node -v` |
| 包管理器 | pnpm 或 npm | `pnpm -v` / `npm -v` |
| MySQL | 8.0+ | `mysql --version` |
| Nginx | 1.20+（生产） | `nginx -v` |

把版本输出贴进验收记录。

## 2. 数据库初始化

```bash
# 删库重建，确认是开发/验收库
mysql -uroot -p -e "DROP DATABASE IF EXISTS campus_shop; CREATE DATABASE campus_shop DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# 建表 + 初始数据（以仓库 sql/ 实际文件名为准）
mysql -uroot -p campus_shop < sql/schema.sql
mysql -uroot -p campus_shop < sql/data.sql
```

验证：

```bash
mysql -uroot -p campus_shop -e "SHOW TABLES;"
mysql -uroot -p campus_shop -e "SELECT COUNT(*) AS categories FROM category; SELECT COUNT(*) AS products FROM product;"
```

预期：表数量与 `schema.sql` 一致；`category`、`product` 都有数据。

## 3. 后端构建与启动

```bash
cd backend
mvn clean package -DskipTests
```

确认 `target/*.jar` 生成。生产 profile 用环境变量启动：

```bash
export DB_URL='jdbc:mysql://127.0.0.1:3306/campus_shop?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai&useSSL=false&allowPublicKeyRetrieval=true'
export DB_USERNAME='root'
export DB_PASSWORD='你的密码'
export JWT_SECRET='至少32位的随机字符串'
java -jar target/*.jar --spring.profiles.active=prod
```

Windows PowerShell：

```powershell
$env:DB_URL='jdbc:mysql://127.0.0.1:3306/campus_shop?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai&useSSL=false&allowPublicKeyRetrieval=true'
$env:DB_USERNAME='root'
$env:DB_PASSWORD='你的密码'
$env:JWT_SECRET='至少32位的随机字符串'
java -jar target\*.jar --spring.profiles.active=prod
```

验证：

```bash
curl http://127.0.0.1:8080/api/v1/products?page=1&page_size=1
```

预期 `code=0` 且 `data.list` 非空。管理员账号以 `schema.sql/data.sql` 为准；没有就按后端初始化逻辑创建，默认 `admin/admin123`。

## 4. 创建验收账号

```bash
curl -X POST http://127.0.0.1:8080/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"student_no":"2023010101","phone":"13800138000","password":"123456","nickname":"验收用户","verify_code":"123456"}'
```

如果验证码不是固定 123456，先用 `/api/v1/auth/sms-code` 获取测试码。登录一次确认能拿到 token：

```bash
curl -X POST http://127.0.0.1:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"account":"2023010101","password":"123456"}'
```

## 5. 用户端构建

```bash
cd user-h5
# 有 pnpm-lock.yaml 用 pnpm，否则 npm
pnpm install --frozen-lockfile
pnpm build
```

构建后确认 `dist/index.html` 存在。本地预览：

```bash
pnpm preview --port 5173
```

访问 `http://127.0.0.1:5173`，检查首页、分类、商品列表、详情能加载，接口请求走 `/api`。

## 6. 管理端构建

```bash
cd admin-web
pnpm install --frozen-lockfile
pnpm build
pnpm preview --port 5174
```

访问 `http://127.0.0.1:5174`，用管理员账号登录，检查商品/订单/售后菜单能打开。

> 如果管理端部署在 `/admin/` 子路径，构建时要设置 Vite `base: '/admin/'`，否则刷新会 404。

## 7. Nginx 反向代理（生产验收）

参考 [`deploy/nginx.conf.example`](../../deploy/nginx.conf.example)，把两端 `dist` 放到 Nginx 目录，`/api/` 反代到 `127.0.0.1:8080/api/`。

```bash
sudo cp deploy/nginx.conf.example /etc/nginx/conf.d/campus-shop.conf
sudo nginx -t
sudo nginx -s reload
```

验证：

```bash
curl -I http://<服务器地址>/
curl -I http://<服务器地址>/admin/
curl http://<服务器地址>/api/v1/categories
```

## 8. 冒烟与记录

按 [`acceptance.md`](acceptance.md) 跑接口和页面检查，把结果填进 [`验收记录-20261202.md`](验收记录-20261202.md)。

截图建议：

- 终端版本输出；
- 数据库表和数据条数；
- 后端启动成功日志；
- 两端首页/登录后页面；
- 商品列表接口返回。

## 9. 常见问题

| 现象 | 排查 |
| --- | --- |
| 后端启动报 `Access denied` | `DB_USERNAME/DB_PASSWORD` 不对，或 MySQL 只允许 localhost |
| 后端启动报表不存在 | 没执行 `schema.sql`，或连错库 |
| 接口全部 401 | 没带 `Authorization: Bearer <token>`，或 token 过期 |
| 管理端登录 403 | 用了用户 token 调 `/admin/**`，要管理员 token |
| 前端页面空白 | Nginx `root` 指错，或 Vite `base` 与访问路径不一致 |
| 前端请求 404 | Nginx 少了 `/api/` 反代，或后端 context-path 不是 `/api` |
| 上传图片 404 | `/api/uploads/` 没被反代，或后端上传目录不可写 |
| 端口占用 | `netstat -ano | findstr 8080`，换端口或结束进程 |