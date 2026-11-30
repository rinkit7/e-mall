# 认证、个人资料与收货地址

公共约定见 [API v1](README.md)。本页路径已包含 `/api/v1`。

## 验证码、注册和登录

| 方法与路径 | JSON 请求 | 成功响应的 `data` |
| --- | --- | --- |
| `POST /api/v1/auth/sms-code` | `phone`、`scene`，注册用 `REGISTER` | `{expires_in:300}` |
| `POST /api/v1/auth/register` | `student_no`、`phone`、`password`、`verify_code`，可选 `nickname` | `{token,token_type,expires_in,user}` |
| `POST /api/v1/auth/login` | `account`、`password` | 与注册相同 |

三个入口均免登录。`token_type` 为 `Bearer`，`expires_in` 默认为 604800 秒，注册成功直接返回会话。

- 手机号为 11 位，首两位为 `13` 至 `19`。学号或工号为 4–20 位字母数字，手机号与学号各自唯一。注册密码为 6–20 位且无空白。验证码为 6 位数字，5 分钟内有效，验证成功后消费一次。昵称最长 20 字，缺省时用「同学 + 学号后四位」。
- `mysql,dev` 本地开发按 [启动说明](../../README.md#本地运行) 发送验证码。相同手机号 60 秒内重发返回 `42901`。当前仅支持 `REGISTER`，其他场景或短信服务未启用时返回 `40003`。
- 登录的 `account` 为 4–20 位的学号或手机号。账号密码错误返回 `40002`，账号禁用返回 `40302`。
- 注册参数非法返回 `40001`，验证码错误、过期或已消费返回 `40003`，学号或手机号已注册返回 `40901`。验证码校验先于账号唯一性检查。

## 个人资料

| 方法与路径 | 请求 | 成功响应的 `data` |
| --- | --- | --- |
| `GET /api/v1/users/me` | 无 | User |
| `PUT /api/v1/users/me` | 可更新 `nickname`、`avatar_url`、`gender` | 更新后的 User |

两个接口均需登录。编辑时昵称 1–20 字，头像地址最长 255 字，`gender` 可取 `MALE`、`FEMALE`、`UNKNOWN`。省略字段保留原值。

User 字段为 `id`、`student_no`、`nickname`、`phone`、`avatar_url`、`gender`、`is_verified`、`points`、`status`、`created_at`。`is_verified` 是学号认证状态，`points` 是积分余额，`status` 为 `ACTIVE` 或 `DISABLED`。旧账号的学号、手机号以及未设置的头像可为 `null`。

## 收货地址

| 方法与路径 | 请求 | 成功响应的 `data` |
| --- | --- | --- |
| `GET /api/v1/users/me/addresses` | 无 | Address 数组，默认地址优先，其余按更新时间倒序 |
| `POST /api/v1/users/me/addresses` | 地址表单 | 新增 Address |
| `PUT /api/v1/users/me/addresses/{id}` | 完整地址表单 | 更新后的 Address |
| `DELETE /api/v1/users/me/addresses/{id}` | 无 | `null` |
| `PUT /api/v1/users/me/addresses/{id}/default` | 无 | 设为默认后的 Address |

表单字段如下，所有操作均需登录。

| 字段 | 要求 |
| --- | --- |
| `receiver_name` | 必填，1–20 字 |
| `receiver_phone` | 必填，手机号格式同注册 |
| `campus`、`building`、`room` | 必填，各 1–20 字 |
| `detail` | 可空，最长 50 字 |
| `is_default` | 可省略。编辑时仅 `true` 会改默认设置。 |

Address 返回上述字段和 `id`、`address_line`、`created_at`、`updated_at`。旧地址的结构化字段可为 `null`，完整地址仍可用 `address_line` 展示。

每人最多 20 条地址，超出返回 `40003`。第一条地址自动设为默认。设为默认会清除本人其他地址的默认标记，删除默认地址后选最近更新的剩余地址。不存在或非本人的地址返回 `40401`。
