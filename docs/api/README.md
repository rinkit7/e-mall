# 用户端接口契约 v1（user-web · 阶段 2）

> 适用范围：`user-web` 移动 H5 阶段 2 联调 —— 认证与用户、商品。
> 维护：朱（基础平台与商品服务）　对接：郭（用户端 H5）
> 状态：**v1 已冻结**（2026-11-30）。只增不改；确需改字段或语义，先在群里说、再改这份文件并记变更。

## 0. 结论速查

| 项 | 结论 |
| --- | --- |
| 基础路径 | `/api/v1` |
| 返回体 | `{ code, message, data }`，成功 `code = 0` |
| 成功 HTTP | 一律 `200`（不用 201 / 204） |
| 鉴权 | `Authorization: Bearer <token>` |
| 未登录 / 过期 | `HTTP 401` + `code 40101`，两者不区分 |
| 字段风格 | snake_case，与 `schema.sql` 列名一致，前端不做驼峰转换 |
| 金额 | 整数分，字段以 `_cent` 结尾（`price_cent`） |
| 主键 | JSON `number`（自增 BIGINT） |
| 商品状态 | `ON_SALE` / `OFF_SALE`（售罄不是状态，看 `stock_quantity`） |
| 时间 | ISO 8601 带时区，如 `2026-11-30T14:49:07+08:00` |

## 1. 基础路径与版本

对外统一 `/api/v1/**`，版本号只在前缀出现一次。

| 环境 | axios baseURL | 说明 |
| --- | --- | --- |
| 开发 | `/api/v1` | Vite `server.proxy['/api'] → http://localhost:8080`，不 rewrite |
| 生产 | `/api/v1` | Nginx `location /api/ { proxy_pass http://backend:8080; }` |

- 后端由现有 Spring Boot 应用启动，控制器直接映射 `/api/v1`，保留现有健康检查 `/api/health`。
- 破坏性变更才升 `/api/v2`；加字段、加接口不升版本。
- 文档里的路径都是完整路径。axios 里 `baseURL: '/api/v1'` 之后，请求只写 `/auth/login` 这种后半段。
- 如果饶那份契约里已经写了 `/api`，请按这里改成 `/api/v1`；B/D/E 的接口也统一挂这个前缀，Nginx 和 Knife4j 分组我一起配。

## 2. 统一响应体

成功：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": 1001
  }
}
```

失败：

```json
{
  "code": 40001,
  "message": "手机号格式不正确",
  "data": null
}
```

规则：

- `message` 失败时必须是可直接展示的中文；成功时固定 `"ok"`，前端不要依赖成功文案。
- `data` 成功时是对象/数组；删除等无返回场景为 `null`；失败时恒为 `null`。不做字段级错误 map，表单错误直接 toast `message`。
- 数组字段没有数据时给 `[]`，不给 `null`；可选字段没有值时给 `null` 并保留 key。前端解构、`v-for` 不会炸。
- 不额外加 `success`、`timestamp`、`trace_id` 之类的包装字段。
- 成功统一 HTTP 200：新增返回完整对象、删除返回 `data: null`，拦截器只需要看 `code`。

## 3. 错误码

| HTTP | code | 含义 | 前端处理 |
| --- | --- | --- | --- |
| 200 | 0 | 成功 | 返回 `data` |
| 400 | 40001 | 参数校验失败 | toast `message` |
| 400 | 40002 | 账号或密码错误 | toast，留在登录页 |
| 400 | 40003 | 业务规则不通过（如地址已达 20 条上限） | toast |
| 401 | 40101 | 未登录 / token 非法 / token 过期 | 清 token → 跳登录（带 redirect） |
| 403 | 40301 | 无权限（角色不符） | toast |
| 403 | 40302 | 账号被禁用 | toast |
| 404 | 40401 | 资源不存在，或存在但不属于当前用户 | toast |
| 409 | 40901 | 唯一键冲突（学号 / 手机号已注册） | toast |
| 429 | 42901 | 请求过于频繁（验证码 / 登录） | toast |
| 500 | 50001 | 服务器内部错误 | toast「服务开小差了，请稍后重试」 |

- 业务码 = `HTTP 状态码 × 100 + 序号`，一眼能对上；成功单独用 `0`。
- **登录失败用 40002，不用 40101**。否则全局 401 处理会把正在登录页的用户再踢一次，还会被当成「会话过期」清掉 token。
- 40401 对「不属于你的地址/订单」和「真的不存在」返回同一个码与同一句文案，不泄露资源是否存在。

## 4. 鉴权与登录态

- 请求头：`Authorization: Bearer <token>`，注意 `Bearer` 后有一个空格。
- token：JWT（HS256），payload 至少含 `sub`（user_id）、`role`（`USER`）、`exp`；有效期 7 天（`expires_in: 604800`）。
- 本期不做 refresh token，过期即重新登录。以后要静默续期，新增 `/auth/refresh`，不动现有登录响应。
- 40101 覆盖三种情况：没带 token、token 非法、token 过期。前端处理完全一致，不区分。
- 用户端与管理端 token 不通用（通过 `role` 校验区分）；用户 token 调管理端接口返回 `403 + 40301`。
- 免登录白名单：`POST /auth/sms-code`、`POST /auth/register`、`POST /auth/login`、`GET /categories`、`GET /products`、`GET /products/{id}`。

## 5. 字段与类型约定

| 约定 | 说明 |
| --- | --- |
| JSON key | snake_case，与 `schema.sql` 列名一一对应：`student_no`、`price_cent`、`stock_quantity`、`is_default`、`created_at` |
| 金额 | 整数分，`price_cent` / `original_price_cent`；前端 `(v / 100).toFixed(2)` 展示，运算全程用分 |
| 主键 | JSON number，后端自增 BIGINT；不要用雪花 ID（超出 JS 安全整数）。若以后改雪花，所有 id 统一输出 string 并升版 |
| 枚举 | 大写字符串。商品 `status`：`ON_SALE` / `OFF_SALE`；用户 `status`：`ACTIVE` / `DISABLED`；`gender`：`MALE` / `FEMALE` / `UNKNOWN` |
| 时间 | ISO 8601 带时区 `+08:00`，`new Date()` 可直接解析（避开 iOS 不认 `yyyy-MM-dd HH:mm:ss` 的坑） |
| 分页 | 请求 `page` 从 1 开始、`page_size` 默认 10 最大 50；响应 `{ list, total, page, page_size }` |
| 排序 | 只接受白名单值，非法值按默认排序处理，不报错 |
| 布尔 | JSON 原生 `true` / `false`，不用 0 / 1 |

> 商品和地址的列名以本契约为准（`cover_url`、`original_price_cent`、`sales_count`、`campus` / `building` / `room` 等）。`schema.sql` 里如果 E1 用了别的名字，我来对齐 SQL 和实体，不让你在拦截器里做字段映射。

## 6. 全局封装口径（可直接抄）

### 6.1 axios 实例

```js
// src/utils/request.js
import axios from 'axios'

const request = axios.create({
  baseURL: '/api/v1',
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
})

request.interceptors.request.use((config) => {
  const { token } = useUserStore()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})
```

### 6.2 响应拦截器

接 6.1，同一个文件。关键点：成功走 `then`，4xx/5xx 走 `catch`，但两边的响应体结构一样，所以收敛到一个 `handleBody`。

```js
import { showToast } from 'vant'
import router from '@/router'
import { useUserStore } from '@/stores/user'

function handleBody(body) {
  if (body.code === 0) return body.data

  if (body.code === 40101) {
    useUserStore().clearAuth()
    const current = router.currentRoute.value
    if (current.path !== '/login') {
      router.replace({ path: '/login', query: { redirect: current.fullPath } })
    }
  } else {
    showToast(body.message || '操作失败')
  }
  return Promise.reject(Object.assign(new Error(body.message), { code: body.code }))
}

request.interceptors.response.use(
  (res) => handleBody(res.data),
  (err) => {
    const body = err.response?.data
    if (body && typeof body.code === 'number') return handleBody(body)
    showToast('网络异常，请稍后重试')
    return Promise.reject(err)
  }
)
```

- 不要用 `validateStatus: () => true` 把 4xx 当成功；上面这套已经覆盖两种分支。
- `token` 建议存 localStorage，key 固定 `uw_token`；`user` 只放内存，刷新页面时用 token 调一次 `/users/me` 恢复。
- 40101 跳登录前判断当前不是 `/login`，避免登录页自身 401 时循环跳转。

### 6.3 路由守卫

```js
router.beforeEach((to) => {
  const { token } = useUserStore()
  if (to.meta.requiresAuth && !token) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  if (to.path === '/login' && token) return '/home'
})
```

- 需要登录的页面在路由 `meta` 上标 `requiresAuth: true`（地址、个人中心、订单等）；首页、分类、商品、搜索不标。
- 守卫只判断「有没有 token」，不解析 JWT、不判断过期；过期交给后端 40101，避免两端时钟不一致误杀。
- 登录成功后 `router.replace(route.query.redirect || '/home')`；`redirect` 只接受站内路径（以 `/` 开头且不以 `//` 开头），防开放重定向。

## 7. 接口清单

| 组 | # | 方法 | 路径 | 鉴权 | 说明 |
| --- | --- | --- | --- | --- | --- |
| A | A1 | POST | `/api/v1/auth/sms-code` | 否 | 发送注册验证码 |
| A | A2 | POST | `/api/v1/auth/register` | 否 | 注册（成功即登录） |
| A | A3 | POST | `/api/v1/auth/login` | 否 | 登录 |
| A | A4 | GET | `/api/v1/users/me` | 是 | 当前用户信息 |
| A | A5 | GET | `/api/v1/users/me/addresses` | 是 | 收货地址列表 |
| A | A6 | POST | `/api/v1/users/me/addresses` | 是 | 新增地址 |
| A | A7 | PUT | `/api/v1/users/me/addresses/{id}` | 是 | 编辑地址 |
| A | A8 | DELETE | `/api/v1/users/me/addresses/{id}` | 是 | 删除地址 |
| A | A9 | PUT | `/api/v1/users/me/addresses/{id}/default` | 是 | 设为默认地址 |
| B | B1 | GET | `/api/v1/categories` | 否 | 商品分类树 |
| B | B2 | GET | `/api/v1/products` | 否 | 商品列表（分页/分类/搜索/排序） |
| B | B3 | GET | `/api/v1/products/{id}` | 否 | 商品详情 |

明细见：

- [A 组：认证与用户](./user-web-auth-user.md)
- [B 组：商品](./user-web-product.md)
- [交易：用户端购物车](./user-web-cart.md)
- [评价与消息](./review-message-api.md)，评价已实现，消息接口仍为草案

## 8. 变更记录与未纳入

当前 `main` 另有 `PUT /api/v1/users/me`，资料修改的详细契约待补充。

- `2026-11-30` v1 冻结：确认 `/api/v1`、`{ code, message, data }`、`Bearer` + `40101`；补齐 A 组 9 个、B 组 3 个接口。
- 与分工文档 / 饶那份契约的差异（已同步）：`msg` → `message`；成功码定为 `0`；登录失败用 `40002` 不用 `40101`；成功统一 HTTP 200，不用 201/204。
- 本批原未纳入、后续按需补：修改密码、学号认证、短信验证码登录、图形验证码、商品 SKU 完整选择与加购、价格区间筛选、评价数/收藏状态。
