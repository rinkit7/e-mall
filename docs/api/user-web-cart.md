# 用户端购物车接口

所有接口需要用户端 Bearer JWT。金额单位为整数分，成功返回 HTTP 200 和 `{ "code": 0, "message": "ok", "data": ... }`。

| 方法 | 路径 | 参数 | 成功 data |
| --- | --- | --- | --- |
| GET | `/api/v1/cart/items` | 无 | 条目数组，空购物车返回 `[]` |
| POST | `/api/v1/cart/items` | JSON：`product_id`、`quantity` | 加购后的条目。已有同款则累加数量。 |
| PUT | `/api/v1/cart/items/{cart_item_id}` | 路径中的条目 ID；JSON：`quantity` | 更新后的条目。数量为更新后的总数。 |
| DELETE | `/api/v1/cart/items/{cart_item_id}` | 路径中的条目 ID | `null` |

例如，加购请求为 `{"product_id":101,"quantity":2}`，改数量请求为 `{"quantity":3}`。单次传入数量为 1 到 9999 的整数，同一商品累计上限为 9999。加购和改数量会检查商品状态及库存，购物车里的数量不预占库存。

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

加购或改数量时，`data` 为上例数组中的单条对象。删除成功返回 `{"code":0,"message":"ok","data":null}`。列表保留已下架或库存不足的条目，`available` 为 `false`；商品信息缺失时，`status` 为 `UNAVAILABLE`，商品名称、封面、价格及库存字段为 `null`。列表按条目 ID 倒序。首版勾选由用户端保存。

| HTTP / 业务码 | 场景 |
| --- | --- |
| `400 / 40001` | 缺少字段、ID 格式错误或数量超出请求取值范围 |
| `400 / 40003` | 商品下架、库存不足或累计超过单品数量上限 |
| `401 / 40101` | 未登录，或者凭证无效、过期 |
| `404 / 40401` | 商品不存在，或购物车条目不存在或不属于当前用户 |

库存不足示例：

```json
{"code":40003,"message":"库存不足：中性笔（剩余 2）","data":null}
```

联调时启用 `mysql` profile，使用仓库的建表和种子脚本。用两名用户验证加购后同一商品只有一条记录、累计超过库存后原数量保持不变、另一用户更新或删除该条目时返回 `40401`。
