# B. 商品接口

> 通用约定（`/api/v1`、`{ code, message, data }`、snake_case、金额分、枚举大写）见 [README.md](./README.md)，这里只写本组接口。
> 共 3 个：分类树、商品列表、商品详情。三个都免登录。

---

## B1 商品分类树

`GET /api/v1/categories`　鉴权：否

无参数。一次返回完整树，最多两级；`children` 恒为数组，叶子节点为 `[]`。

响应：

```json
{
  "code": 0,
  "message": "ok",
  "data": [
    {
      "id": 1,
      "name": "零食饮料",
      "parent_id": 0,
      "icon_url": "https://cdn.example.com/cat/1.png",
      "sort": 1,
      "children": [
        {
          "id": 11,
          "name": "薯片膨化",
          "parent_id": 1,
          "icon_url": null,
          "sort": 1,
          "children": []
        },
        {
          "id": 12,
          "name": "方便速食",
          "parent_id": 1,
          "icon_url": null,
          "sort": 2,
          "children": []
        }
      ]
    },
    {
      "id": 2,
      "name": "日用百货",
      "parent_id": 0,
      "icon_url": "https://cdn.example.com/cat/2.png",
      "sort": 2,
      "children": []
    }
  ]
}
```

- `parent_id: 0` 表示一级分类。
- 只返回启用状态的分类；后台改名 / 排序后重新拉一次即可。
- 分类数据变化不频繁，前端可缓存 5 分钟；没有分类时返回 `[]`。
- 只有一级分类时 `children` 为 `[]`，前端不用报错。

---

## B2 商品列表

`GET /api/v1/products`　鉴权：否

Query 参数：

| 参数 | 类型 | 必填 | 默认 | 说明 |
| --- | --- | --- | --- | --- |
| page | number | 否 | 1 | 从 1 开始 |
| page_size | number | 否 | 10 | 1~50，超过 50 按 50 处理 |
| category_id | number | 否 | — | 一级分类会包含其下所有子分类；二级分类精确匹配 |
| keyword | string | 否 | — | ≤50 字，按商品名模糊匹配，前后空格忽略；空串视为不筛选 |
| sort | string | 否 | `default` | `default` 综合 / `sales_desc` 销量降序 / `price_asc` 价格升序 / `price_desc` 价格降序 / `newest` 最新 |

请求示例：

```
GET /api/v1/products?page=1&page_size=10&category_id=1&keyword=薯片&sort=sales_desc
```

响应：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "list": [
      {
        "id": 10001,
        "name": "乐事原味薯片 70g",
        "cover_url": "https://cdn.example.com/p/10001.jpg",
        "price_cent": 550,
        "original_price_cent": 650,
        "stock_quantity": 120,
        "sales_count": 302,
        "status": "ON_SALE",
        "category_id": 11
      },
      {
        "id": 10002,
        "name": "可比克烧烤味薯片 60g",
        "cover_url": "https://cdn.example.com/p/10002.jpg",
        "price_cent": 480,
        "original_price_cent": null,
        "stock_quantity": 0,
        "sales_count": 87,
        "status": "ON_SALE",
        "category_id": 11
      }
    ],
    "total": 2,
    "page": 1,
    "page_size": 10
  }
}
```

字段说明：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| price_cent | number | 售价，分；有 SKU 时取最低可售 SKU 价 |
| original_price_cent | number \| null | 划线价，分；没有促销时 `null` |
| stock_quantity | number | 可售库存；有 SKU 时为各 SKU 之和 |
| sales_count | number | 累计销量 |
| status | string | `ON_SALE` / `OFF_SALE`；列表只返回 `ON_SALE` |
| category_id | number | 商品所属**叶子**分类 id（即使按一级分类筛选） |

规则：

- 只返回上架商品；下架商品不出现在列表。
- `stock_quantity = 0` 仍然返回，前端自行标「售罄」；不要靠 status 判断售罄。
- `total` 是当前筛选条件下的总条数（不是全库）。
- 无结果：`data.list = []`、`total = 0`，不是 404。
- `sort` 非法值按 `default` 处理，不报错。
- 关键词搜索目前只匹配商品名；智能纠错 / 同义词后面由 E4 换到独立搜索接口，不改这个接口的字段。

---

## B3 商品详情

`GET /api/v1/products/{id}`　鉴权：否

Path：`id` 为商品 id。

响应：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": 10001,
    "name": "乐事原味薯片 70g",
    "category_id": 11,
    "category_name": "薯片膨化",
    "cover_url": "https://cdn.example.com/p/10001.jpg",
    "images": [
      "https://cdn.example.com/p/10001-1.jpg",
      "https://cdn.example.com/p/10001-2.jpg"
    ],
    "price_cent": 550,
    "original_price_cent": 650,
    "stock_quantity": 120,
    "sales_count": 302,
    "status": "ON_SALE",
    "description": "<p>原味薯片，70g/袋，校园超市现货。</p>",
    "skus": []
  }
}
```

有规格时的 `skus`（字段固定，没规格就是 `[]`）：

```json
{
  "skus": [
    {
      "id": 20001,
      "spec_name": "70g/袋",
      "price_cent": 550,
      "stock_quantity": 80
    },
    {
      "id": 20002,
      "spec_name": "135g/袋",
      "price_cent": 950,
      "stock_quantity": 40
    }
  ]
}
```

字段说明：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| category_name | string | 叶子分类名，省一次分类接口 |
| images | string[] | 详情轮播图，按 sort 升序；`cover_url` 通常等于 `images[0]` |
| description | string | 图文详情，HTML 片段；后端已做 XSS 白名单过滤，前端 `v-html` 渲染 |
| skus | array | 规格列表；`[]` 表示单规格，前端隐藏规格选择 |
| skus[].spec_name | string | 规格名，如「70g/袋」 |
| skus[].price_cent / stock_quantity | number | 该规格的价与库存 |

规则：

- 商品不存在 → `404 + 40401`。
- 商品已下架（`OFF_SALE`）仍返回 `200`，`data.status = "OFF_SALE"`：详情页正常展示，加购 / 购买按钮置灰并提示「商品已下架」。老链接、购物车里失效商品点进来都靠这个兜底。
- 有 SKU 时商品级 `price_cent` 取最低 SKU 价，`stock_quantity` 为各 SKU 之和；单规格时等于商品自身价格与库存。
- 加购需要传 `sku_id`，具体字段由 B1 购物车接口定义，本批不涉及。
