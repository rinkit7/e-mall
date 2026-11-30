# 智能化校园购物系统 - 基础平台与商品服务模块

课程设计后端工程，对应分工中朱负责的四块：

1. 项目基础框架、登录认证与权限控制；
2. 用户、个人信息与地址管理；
3. 商品、分类、库存及搜索接口；
4. 报表统计接口、系统配置与集成部署。

## 技术栈

| 项 | 版本 |
| --- | --- |
| JDK | 17+（本机 JDK 25 可运行） |
| Spring Boot | 3.5.6 |
| MyBatis-Plus | 3.5.12 |
| MySQL | 8.0+ |
| JWT | java-jwt 4.5.0 |
| 密码 | BCrypt |
| 构建 | Maven 3.6+ |

> 后端用 Spring Boot + MyBatis，属于任务书允许的“SSM 或 Spring Boot”；MyBatis-Plus 只是 MyBatis 的增强，不改变 SSM 的分层结构。

## 目录结构

```
backend/
├─ pom.xml
├─ sql/
│  ├─ schema.sql            建库建表
│  └─ data.sql              分类、商品、配置初始数据
├─ src/main/java/com/campus/shop/
│  ├─ CampusShopApplication.java
│  ├─ common/               统一返回、分页、错误码、全局异常
│  ├─ config/               MyBatis-Plus、Jackson、拦截器、管理员初始化
│  ├─ security/             JWT、UserContext、AdminContext、鉴权拦截器
│  ├─ entity/               8 张表的实体
│  ├─ mapper/               MyBatis-Plus Mapper
│  ├─ dto/                  请求/响应 DTO
│  ├─ service/              业务实现
│  └─ controller/           用户端 + 管理端接口
└─ src/main/resources/
   ├─ application.yml
   ├─ application-dev.yml
   └─ application-prod.yml
```

## 快速启动

### 1. 初始化数据库

用 Navicat / MySQL 命令行执行：

```bash
mysql -uroot -p < sql/schema.sql
mysql -uroot -p < sql/data.sql
```

> `schema.sql` 会 `DROP` 并重建本模块的表，只对开发库执行。

### 2. 修改数据库连接

编辑 `src/main/resources/application-dev.yml`：

```yaml
spring:
  datasource:
    url: jdbc:mysql://localhost:3306/campus_shop?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai&useSSL=false&allowPublicKeyRetrieval=true
    username: root
    password: 你的密码
```

### 3. 启动

IDEA 打开 `backend` 根目录，等 Maven 依赖下载完，运行 `CampusShopApplication`；或命令行：

```bash
mvn clean package -DskipTests
java -jar target/campus-shop-backend-1.0.0.jar
```

启动后接口前缀是 `http://localhost:8080/api`。

### 4. 默认账号

| 账号 | 密码 | 说明 |
| --- | --- | --- |
| admin | admin123 | 管理员，首次启动自动创建 |
| 普通用户 | 自行注册 | 验证码固定 `123456`（开发环境） |

注册示例：

```bash
curl -X POST http://localhost:8080/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"student_no":"2023010101","phone":"13800138000","password":"123456","nickname":"朱同学","verify_code":"123456"}'
```

## 接口清单

统一前缀 `/api/v1`，统一返回 `{ "code": 0, "message": "ok", "data": ... }`，鉴权 `Authorization: Bearer <token>`。

### 公开接口（免登录）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/v1/categories` | 分类树（只含启用分类） |
| GET | `/v1/products` | 商品列表，支持 `page/page_size/category_id/keyword/sort` |
| GET | `/v1/products/{id}` | 商品详情，下架商品仍返回，`status=OFF_SALE` |

`sort` 可选：`default`、`sales_desc`、`price_asc`、`price_desc`、`newest`。

### 认证与用户

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/v1/auth/sms-code` | 发送验证码，开发环境固定 123456 |
| POST | `/v1/auth/register` | 注册，成功即登录，返回 token + user |
| POST | `/v1/auth/login` | 学号或手机号 + 密码登录 |
| GET | `/v1/users/me` | 当前用户信息 |
| PUT | `/v1/users/me` | 修改昵称/头像/性别 |
| GET | `/v1/users/me/addresses` | 地址列表，默认地址在前 |
| POST | `/v1/users/me/addresses` | 新增地址，第一条自动默认 |
| PUT | `/v1/users/me/addresses/{id}` | 编辑地址 |
| DELETE | `/v1/users/me/addresses/{id}` | 删除地址，默认地址删除后自动顺延 |
| PUT | `/v1/users/me/addresses/{id}/default` | 设为默认地址 |

### 管理端

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/v1/admin/auth/login` | 管理员登录 |
| GET | `/v1/admin/users` | 用户列表，支持 `keyword/status` |
| PUT | `/v1/admin/users/{id}/status` | 启用/禁用用户 |
| GET | `/v1/admin/categories` | 分类树（含停用） |
| POST | `/v1/admin/categories` | 新增分类 |
| PUT | `/v1/admin/categories/{id}` | 编辑分类 |
| DELETE | `/v1/admin/categories/{id}` | 删除分类，有子分类或商品时拒绝 |
| GET | `/v1/admin/products` | 商品分页，支持 `status` |
| GET | `/v1/admin/products/{id}` | 商品详情 |
| GET | `/v1/admin/products/low-stock?threshold=10` | 库存预警 |
| POST | `/v1/admin/products` | 新增商品 |
| PUT | `/v1/admin/products/{id}` | 编辑商品 |
| PUT | `/v1/admin/products/{id}/status` | 上架/下架 |
| PUT | `/v1/admin/products/{id}/stock` | 调整库存（写库存流水） |
| DELETE | `/v1/admin/products/{id}` | 删除商品，必须先下架 |
| GET | `/v1/admin/stats/overview` | 用户/商品/库存统计 |
| GET | `/v1/admin/stats/categories` | 分类商品数 |
| GET | `/v1/admin/configs` | 系统配置列表 |
| PUT | `/v1/admin/configs/{key}` | 修改配置，body `{"value":"..."}` |

管理员登录示例：

```bash
curl -X POST http://localhost:8080/api/v1/admin/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```

## 统一约定

### 响应与错误码

成功 `code=0`、HTTP 200；失败时 HTTP 状态与 `code` 前三位一致：

| code | HTTP | 含义 |
| --- | --- | --- |
| 40001 | 400 | 参数校验失败 |
| 40002 | 400 | 账号或密码错误 |
| 40003 | 400 | 业务规则不通过（下架、库存不足、地址上限等） |
| 40101 | 401 | 未登录、token 非法或过期 |
| 40301 | 403 | 无权限（用户 token 调管理端） |
| 40302 | 403 | 账号被禁用 |
| 40401 | 404 | 资源不存在或不属于当前用户 |
| 40901 | 409 | 唯一键冲突、重复提交 |
| 42901 | 429 | 请求过于频繁 |
| 50001 | 500 | 服务器内部错误 |

### 字段

- JSON 全部 snake_case，与数据库列名一致；Java 字段仍是 camelCase，由全局 Jackson 转换。
- 金额一律整数分：`price_cent`、`original_price_cent`。
- 主键自增 BIGINT，JSON 输出 number，不用雪花 ID。
- 时间 ISO 8601：`2026-11-30T14:49:07+08:00`。
- 分页：`{ list, total, page, page_size }`，`page` 从 1 开始。
- 商品状态：`ON_SALE` / `OFF_SALE`；售罄看 `stock_quantity == 0`，不新增状态。

## 给交易模块（谢）的调用说明

不要在交易模块里直接查/改商品、地址、库存表，注入下面三个接口：

```java
ProductService.getForOrder(Long productId);          // 商品不存在 40401，下架 40003
ProductService.listForCart(Collection<Long> productIds); // 含下架商品，购物车展示用
AddressService.getForOrder(Long userId, Long addressId); // 非本人 40401
StockService.deduct(String orderNo, List<StockItem> items);   // 提交订单时扣，幂等
StockService.release(String orderNo, List<StockItem> items);  // 取消/超时释放，幂等
StockService.increaseSales(String orderNo, List<StockItem> items); // 支付成功加销量，幂等
```

- `orderNo` 用订单号，作为 `stock_log` 唯一键，重复调用不会重复扣/放。
- `deduct/release/increaseSales` 都带事务，加入订单事务即可；失败整单回滚。
- 明细同一商品请先合并数量，避免一个订单出现两条同商品明细。
- 订单表/明细表由谢负责，本工程不包含；因此当前统计只有用户/商品/库存，没有销售额。

## 部署

```bash
mvn clean package -DskipTests
java -jar target/campus-shop-backend-1.0.0.jar --spring.profiles.active=prod
```

生产环境变量：

| 变量 | 说明 |
| --- | --- |
| `DB_URL` | JDBC 连接串 |
| `DB_USERNAME` / `DB_PASSWORD` | 数据库账号 |
| `JWT_SECRET` | JWT 密钥，至少 32 位 |
| `SERVER_PORT` | 端口，默认 8080 |

Nginx 反向代理示例：

```nginx
location /api/ {
    proxy_pass http://127.0.0.1:8080/api/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
}
```

## 上传到 GitHub

```bash
cd backend
git init
git add .
git commit -m "feat: 基础平台与商品服务模块"
git branch -M main
git remote add origin https://github.com/<你的用户名>/campus-shop-backend.git
git push -u origin main
```

如果仓库是新建的空仓库，直接按上面执行；如果已有内容，先 `git pull` 再提交。

## 已知限制 / 后续

- SKU 多规格二期再做；当前 `skus` 固定返回 `[]`，订单明细的 `sku_id` 预留为空。
- 销售报表依赖订单模块，等谢的表合并后补 `/v1/admin/stats/sales`。
- 验证码存在内存，单机有效；生产换 Redis + 短信服务。
- 管理端只有 USER/ADMIN 两级 token，细粒度 RBAC 后续补。
- 商品图片使用 picsum 占位图，答辩前建议换成本地图片或自己的图床。
- 未做 refresh token，7 天过期后重新登录。