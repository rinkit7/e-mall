# 购物车

本模块接口均需用户端 JWT 鉴权，公共约定见 [API v1](README.md)。

| 方法与路径 | 参数 | 成功响应 `data` |
| --- | --- | --- |
| `GET /api/v1/cart/items` | 无 | 条目数组，空购物车返回 `[]` |
| `POST /api/v1/cart/items` | JSON：`product_id`、`quantity` | 加购后的单条对象；已存在同款商品时累加数量 |
| `PUT /api/v1/cart/items/{cart_item_id}` | 路径参数 `cart_item_id`；JSON：`quantity` | 更新后的单条对象（`quantity` 为目标总数量） |
| `DELETE /api/v1/cart/items/{cart_item_id}` | 路径参数 `cart_item_id` | `null` |

请求示例：加购 `{"product_id":101,"quantity":2}`，修改数量 `{"quantity":3}`。单次传入数量与同款累计上限均为 `1`–`9999` 的整数。加购与修改数量均实时校验商品上架状态与可售库存，购物车条目不预占库存。

列表响应示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": [
    {
      "cart_item_id": 17,
      "product_id": 101,
      "product_name": "中性笔",
      "cover_url": null,
      "price_cent": 1299,
      "quantity": 2,
      "stock_quantity": 10,
      "status": "ON_SALE",
      "available": true
    }
  ]
}
```

列表按 `cart_item_id` 倒序返回，保留已下架或库存不足的历史条目并将 `available` 置为 `false`；关联商品记录缺失时 `status` 为 `UNAVAILABLE`，名称、封面、单价与库存字段为 `null`。

| HTTP / 业务码 | 触发场景 |
| --- | --- |
| `400 / 40001` | 缺少必填字段、ID 格式非法或请求数量不在 `1`–`9999` 范围内 |
| `400 / 40003` | 商品已下架、可售库存不足（如 `库存不足：中性笔（剩余 2）`）或累计数量超过 `9999` |
| `404 / 40401` | 商品不存在，或购物车条目不存在、不属于当前用户 |

联调验收步骤见 [集成测试用例](../testing/integration-test-cases.md#购物主流程)。
