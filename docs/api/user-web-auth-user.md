# A. 认证与用户接口

> 通用约定（`/api/v1`、`{ code, message, data }`、`Bearer`、snake_case、金额分）见 [README.md](./README.md)，这里只写本组接口。
> 共 9 个：认证 3 个 + 当前用户 1 个 + 收货地址 5 个。路径均为完整路径；axios `baseURL: '/api/v1'` 后只写后半段。

## 共用对象

### User

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | number | 用户 id |
| student_no | string | 学号 / 工号 |
| nickname | string | 昵称 |
| phone | string | 手机号，本人接口返回完整号码 |
| avatar_url | string \| null | 头像地址 |
| gender | string | `MALE` / `FEMALE` / `UNKNOWN` |
| is_verified | boolean | 学号认证是否已通过 |
| points | number | 积分余额（明细接口在 E2） |
| status | string | `ACTIVE` / `DISABLED` |
| created_at | string | ISO 8601，如 `2026-11-30T14:49:07+08:00` |

### Address

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | number | 地址 id |
| address_line | string | 拼接后的收货地址。旧地址可用此字段展示，旧地址的校区、楼栋和房间字段可能为空。 |
| receiver_name | string | 收货人，1~20 字 |
| receiver_phone | string | 收货手机号，11 位 |
| campus | string | 校区，1~20 字 |
| building | string | 楼栋，1~20 字 |
| room | string | 房间号，1~20 字 |
| detail | string \| null | 补充说明，≤50 字 |
| is_default | boolean | 是否默认地址 |
| created_at | string | ISO 8601 |
| updated_at | string | ISO 8601 |

---

## A1 发送验证码

`POST /api/v1/auth/sms-code`　鉴权：否

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| phone | string | 是 | 11 位手机号 |
| scene | string | 是 | `REGISTER`；找回密码预留 `RESET_PASSWORD` |

请求：

```json
{
  "phone": "13800138000",
  "scene": "REGISTER"
}
```

响应：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "expires_in": 300
  }
}
```

- `mysql,dev` 环境的验证码固定为 `123456`。先请求本手机号的验证码，再于 5 分钟内使用一次。接口只返回有效期。非开发环境接入短信服务前返回 `40003`。
- vue 开发阶段 Mock 就直接用 `123456`，不用等短信通道。
- 60 秒内重复发送 → `429 + 42901`。
- 错误：`40001` 手机号格式错误。

---

## A2 注册

`POST /api/v1/auth/register`　鉴权：否

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| student_no | string | 是 | 学号 / 工号，4~20 位字母数字，全局唯一 |
| phone | string | 是 | 11 位手机号，全局唯一 |
| password | string | 是 | 6~20 位，不含空格 |
| nickname | string | 否 | 1~20 字，缺省为「同学 + 学号后 4 位」 |
| verify_code | string | 是 | 6 位数字，5 分钟内有效 |

请求：

```json
{
  "student_no": "2023010101",
  "phone": "13800138000",
  "password": "123456",
  "nickname": "郭同学",
  "verify_code": "123456"
}
```

响应（`data` 与登录完全一致，注册成功即登录）：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMDAxIn0.xxxxx",
    "token_type": "Bearer",
    "expires_in": 604800,
    "user": {
      "id": 1001,
      "student_no": "2023010101",
      "nickname": "郭同学",
      "phone": "13800138000",
      "avatar_url": null,
      "gender": "UNKNOWN",
      "is_verified": false,
      "points": 0,
      "status": "ACTIVE",
      "created_at": "2026-11-30T14:49:07+08:00"
    }
  }
}
```

- 前端拿到后按登录处理：存 `token`、存 `user`，直接进 `/home`。如果产品坚持「注册完回登录页」，忽略 token 即可，后端仍照常返回。
- 错误：`40001` 参数不合法；`40003` 验证码错误或已过期；`40901` 学号 / 手机号已注册（`message` 会写清是哪一个）。

---

## A3 登录

`POST /api/v1/auth/login`　鉴权：否

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| account | string | 是 | 学号或手机号，4~20 位 |
| password | string | 是 | 6~20 位 |

请求：

```json
{
  "account": "2023010101",
  "password": "123456"
}
```

响应：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMDAxIn0.xxxxx",
    "token_type": "Bearer",
    "expires_in": 604800,
    "user": {
      "id": 1001,
      "student_no": "2023010101",
      "nickname": "郭同学",
      "phone": "13800138000",
      "avatar_url": null,
      "gender": "UNKNOWN",
      "is_verified": false,
      "points": 0,
      "status": "ACTIVE",
      "created_at": "2026-11-30T14:49:07+08:00"
    }
  }
}
```

- 登录成功已带 `user`，不用再调 `/users/me`；进个人中心或刷新页面时再调它。
- `400 + 40002` 账号或密码错误，`message` 统一「学号/手机号或密码错误」，不区分账号不存在与密码错误。
- `403 + 40302` 账号被禁用，`message`「账号已被禁用，请联系管理员」。
- 登录不做短信验证码、图形验证码；这两个后续再加，接口保持向后兼容。

---

## A4 获取当前用户信息

`GET /api/v1/users/me`　鉴权：是

请求头：

```
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...
```

响应：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": 1001,
    "student_no": "2023010101",
    "nickname": "郭同学",
    "phone": "13800138000",
    "avatar_url": "https://cdn.example.com/avatar/1001.png",
    "gender": "UNKNOWN",
    "is_verified": false,
    "points": 120,
    "status": "ACTIVE",
    "created_at": "2026-11-30T14:49:07+08:00"
  }
}
```

- 刷新页面恢复登录态：有 token 就调这个接口，成功写入 store，失败（40101）清 token 回登录页。
- 错误：`401 + 40101`。

---

## A5 收货地址列表

`GET /api/v1/users/me/addresses`　鉴权：是

无参数。最多 20 条，不分页。排序：`is_default` 降序，再按 `updated_at` 降序。

响应：

```json
{
  "code": 0,
  "message": "ok",
  "data": [
    {
      "id": 501,
      "receiver_name": "郭同学",
      "receiver_phone": "13800138000",
      "campus": "东校区",
      "building": "6号楼",
      "room": "512",
      "detail": "菜鸟驿站旁",
      "is_default": true,
      "created_at": "2026-11-30T15:02:11+08:00",
      "updated_at": "2026-11-30T15:02:11+08:00"
    },
    {
      "id": 502,
      "receiver_name": "郭同学",
      "receiver_phone": "13800138000",
      "campus": "西校区",
      "building": "3号楼",
      "room": "208",
      "detail": null,
      "is_default": false,
      "created_at": "2026-11-29T10:11:00+08:00",
      "updated_at": "2026-11-29T10:11:00+08:00"
    }
  ]
}
```

- 没有地址返回 `data: []`。
- 错误：`401 + 40101`。

---

## A6 新增地址

`POST /api/v1/users/me/addresses`　鉴权：是

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| receiver_name | string | 是 | 1~20 字 |
| receiver_phone | string | 是 | 11 位手机号 |
| campus | string | 是 | 1~20 字 |
| building | string | 是 | 1~20 字 |
| room | string | 是 | 1~20 字 |
| detail | string | 否 | ≤50 字 |
| is_default | boolean | 否 | 默认 `false` |

请求：

```json
{
  "receiver_name": "郭同学",
  "receiver_phone": "13800138000",
  "campus": "东校区",
  "building": "6号楼",
  "room": "512",
  "detail": "菜鸟驿站旁",
  "is_default": true
}
```

响应（返回完整 Address 对象）：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": 503,
    "receiver_name": "郭同学",
    "receiver_phone": "13800138000",
    "campus": "东校区",
    "building": "6号楼",
    "room": "512",
    "detail": "菜鸟驿站旁",
    "is_default": true,
    "created_at": "2026-11-30T15:20:00+08:00",
    "updated_at": "2026-11-30T15:20:00+08:00"
  }
}
```

规则：

- 用户第一条地址自动设为默认，不管 `is_default` 传什么。
- `is_default: true` 时，事务内把该用户其余地址置为 `false`。
- 每个用户最多 20 条，超出 → `400 + 40003`。
- 错误：`40001` 参数不合法；`40101` 未登录；`40003` 地址数量上限。

---

## A7 编辑地址

`PUT /api/v1/users/me/addresses/{id}`　鉴权：是

Path：`id` 为地址 id。

Body 与新增一致（前端编辑页整表提交），但 `is_default` 可不传——不传表示「不改变默认状态」，传 `true` 则设为默认。

请求：

```json
{
  "receiver_name": "郭同学",
  "receiver_phone": "13800138000",
  "campus": "东校区",
  "building": "6号楼",
  "room": "513",
  "detail": null
}
```

响应：更新后的完整 Address 对象（`code/message` 同上）。

- 地址不属于当前用户 → `404 + 40401`，不区分「不存在」和「不是你的」。
- 错误：`40001`、`40101`、`40401`。

---

## A8 删除地址

`DELETE /api/v1/users/me/addresses/{id}`　鉴权：是

无 body。

响应：

```json
{
  "code": 0,
  "message": "ok",
  "data": null
}
```

规则：

- 删除的是默认地址且还有剩余地址：自动把 `updated_at` 最新的一条设为默认。
- 删完没有地址：不报错，只是不再有默认地址。
- 不属于当前用户 → `404 + 40401`。
- 错误：`40101`、`40401`。

---

## A9 设为默认地址

`PUT /api/v1/users/me/addresses/{id}/default`　鉴权：是

无 body。

响应：更新后的 Address 对象（`is_default: true`）。

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": 502,
    "receiver_name": "郭同学",
    "receiver_phone": "13800138000",
    "campus": "西校区",
    "building": "3号楼",
    "room": "208",
    "detail": null,
    "is_default": true,
    "created_at": "2026-11-29T10:11:00+08:00",
    "updated_at": "2026-11-30T15:25:00+08:00"
  }
}
```

- 同一事务内先清掉该用户其他地址的 `is_default`，再置当前这条。
- 不属于当前用户 → `404 + 40401`。
- 错误：`40101`、`40401`。
