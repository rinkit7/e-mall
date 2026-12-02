# 用户端 AI 客服

`POST /api/v1/assistant/chat` 支持可选用户端 Bearer JWT（游客与已登录用户均可访问，便于未登录用户在首页直接通过 AI 客服完成注册；携带有效用户凭证时可自动关联当前用户完成加购）。前端在首页内嵌「AI 客服」悬浮抽屉，同时保留 `/assistant` 全屏页，发送当前问题及最多八条前序消息。消息按时间顺序传递，每条包括 `role`（`user` 或 `assistant`）和 `content`（1–600 字符），最后一条必须来自用户。

请求示例

```json
{
  "messages": [
    {"role":"user","content":"我想查快递"}
  ]
}
```

未配置模型时的成功响应示例

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "reply": "打开我的订单并进入详情，可以查看状态和已发货订单的物流信息。待支付订单可模拟支付或取消，超过三分钟未支付会自动关闭。收到商品后可确认收货并评价。",
    "route_ids": ["orders"],
    "source": "guide"
  }
}
```

`source=model` 表示模型回答，`source=guide` 表示站内指南。每条回复最多附带三个入口。前端将 `search`、`category`、`cart`、`orders`、`aftersale`、`messages`、`address`、`profile` 映射为 Vue Router 命名路由。回答正文以纯文本呈现，跳转由入口映射生成。

后端基于 Spring AI 2.0（DeepSeek）实现，通过环境变量 `AI_KEY` 启用模型问答，系统提示词严格限定仅解答本校园购物系统相关问题，其他话题不予回答；同时通过 Spring AI `@Tool`（Function Calling）支持对话直接注册新账号、检索在售商品与已登录用户加购。未配置 `AI_KEY` 或模型暂不可用时自动降级为「站内指南」。配置说明见[后端环境](../../README.md#2-构建与启动后端)。

| HTTP / 业务码 | 触发场景 |
| --- | --- |
| `400 / 40001` | 消息为空、超过九条、角色非法、单条超长或最后一条来自助手 |
| `401 / 40101` | 携带了无效或过期的 Authorization 凭证 |
| `403 / 40301` | 使用管理端凭证 |
