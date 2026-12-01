# 认证、个人资料与收货地址

公共约定见 [API v1](README.md)。本文所列路径均包含 `/api/v1` 前缀。

## 验证码、注册与登录

| 方法与路径 | JSON 请求字段 | 成功响应 `data` |
| --- | --- | --- |
| `POST /api/v1/auth/sms-code` | `phone`、`scene`（注册传 `REGISTER`） | `{expires_in:300}` |
| `POST /api/v1/auth/register` | `student_no`、`phone`、`password`、`verify_code`，可选 `nickname` | `{token,token_type,expires_in,user}` |
| `POST /api/v1/auth/login` | `account`、`password` | `{token,token_type,expires_in,user}` |

三个接口均无需鉴权。`token_type` 为 `Bearer`，`expires_in` 默认 `604800` 秒，注册成功后直接签发登录凭证。

- `phone` 为 `13`–`19` 开头的 11 位数字；`student_no` 为 4–20 位字母数字，学号与手机号均全局唯一。注册密码为 6–20 位非空白字符串。`verify_code` 为 6 位数字，有效期 5 分钟且单次有效。`nickname` 最长 20 字符，省略或空白时默认为「同学」加学号末 4 位。
- 开发环境验证码用法见 [本地运行](../../README.md#本地运行)。同一手机号 60 秒内重复发送返回 `42901`；非 `REGISTER` 场景或未启用短信服务时返回 `40003`。
- 登录参数 `account` 为 4–20 位学号或手机号。凭证错误返回 `40002`，账号禁用返回 `40302`。
- 注册参数校验失败返回 `40001`；验证码错误、过期或已消费返回 `40003`；学号或手机号已存在返回 `40901`。验证码校验先于唯一性校验。

## 个人资料

| 方法与路径 | 请求 | 成功响应 `data` |
| --- | --- | --- |
| `GET /api/v1/users/me` | 无 | `User` 对象（账号禁用返回 `40302`） |
| `PUT /api/v1/users/me` | JSON：可选 `nickname`、`avatar_url`、`gender` | 更新后的 `User` 对象 |

两个接口均需登录。更新时 `nickname` 为 1–20 字符（空白或省略保留原值），`avatar_url` 最长 255 字符，`gender` 取值 `MALE`、`FEMALE`、`UNKNOWN`。未传入的字段保持原值。

`User` 包含 `id`、`student_no`、`nickname`、`phone`、`avatar_url`、`gender`、`is_verified`（学号认证状态）、`points`（积分余额）、`status`（`ACTIVE` / `DISABLED`）、`created_at`。历史迁移账号的 `student_no`、`phone` 及未设置的 `avatar_url` 可为 `null`。

## 收货地址

| 方法与路径 | 请求 | 成功响应 `data` |
| --- | --- | --- |
| `GET /api/v1/users/me/addresses` | 无 | `Address` 数组（默认地址居首，其余按 `updated_at` 倒序） |
| `POST /api/v1/users/me/addresses` | 地址请求体 | 新增的 `Address` 对象 |
| `PUT /api/v1/users/me/addresses/{id}` | 完整地址请求体 | 更新后的 `Address` 对象 |
| `DELETE /api/v1/users/me/addresses/{id}` | 无 | `null` |
| `PUT /api/v1/users/me/addresses/{id}/default` | 无 | 设为默认后的 `Address` 对象 |

收货地址接口均需登录，请求体字段约束如下：

| 字段 | 约束 |
| --- | --- |
| `receiver_name` | 必填，1–20 字符 |
| `receiver_phone` | 必填，格式同注册手机号 |
| `campus`、`building`、`room` | 必填，各 1–20 字符 |
| `detail` | 可空，最长 50 字符 |
| `is_default` | 可省略；编辑时仅传 `true` 会将该地址切换为默认地址 |

`Address` 除上述字段外还返回 `id`、`address_line`、`created_at`、`updated_at`。写入时服务端自动拼接 `address_line`；历史地址的结构化字段可为 `null`，前端可直接使用 `address_line` 展示完整地址。

单个用户最多保存 20 条地址，超出上限返回 `40003`。首条新增地址自动设为默认；设置默认地址会在同一事务内清除该用户其余地址的默认标记；删除默认地址后自动将最近更新的剩余地址设为默认。目标地址不存在或不属于当前用户返回 `40401`。
