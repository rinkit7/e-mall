# 分类与商品

三个接口均公开，公共约定见 [API v1](README.md)。

## 分类树

`GET /api/v1/categories` 无参数。`data` 为分类节点数组，每个节点含 `id`、`name`、`parent_id`、`icon_url`、`sort`、`status`、`children`。根节点的 `parent_id` 为 `0`，叶子节点的 `children` 为 `[]`。

后端按 `sort`、`id` 升序返回启用节点。禁用分类不会出现在公开树中，其下的节点也不会挂载。当前种子数据和用户端分类导航使用两级，后端可返回更深的树。

## 商品列表

`GET /api/v1/products` 只返回已上架商品。库存为 0 的商品仍返回，由用户端标记售罄。

| 查询参数 | 含义 |
| --- | --- |
| `page`、`page_size` | 默认 1 和 10。数字越界时 `page` 最小取 1，`page_size` 限制到 1–50。 |
| `category_id` | 可选，包含指定分类及所有后代分类的商品。 |
| `keyword` | 可选，按商品名模糊匹配，去掉前后空白。 |
| `sort` | 可选，`default` 综合、`sales_desc` 销量降序、`price_asc` 或 `price_desc` 价格排序、`newest` 最新。未知值按综合排序。 |

`data` 使用公共分页结构，`total` 统计当前筛选结果，超页或没有结果时返回空列表。每条商品包含下列字段。

| 字段 | 含义 |
| --- | --- |
| `id`、`name`、`category_id` | 商品 ID、名称和所属分类 ID |
| `cover_url` | 封面，可空 |
| `price_cent`、`original_price_cent` | 售价、划线价，划线价可空 |
| `stock_quantity`、`sales_count` | 可售库存、累计销量 |
| `status` | `ON_SALE` 或 `OFF_SALE`，本列表仅返回 `ON_SALE` |

## 商品详情

`GET /api/v1/products/{id}`。`data` 在列表字段基础上增加 `category_name`、`images`、`description` 和 `skus`。

- `images` 为图片地址数组，按图片顺序返回。无详情图时可用非空封面填充。
- `description` 为经过后端白名单清理的 HTML，可空。
- 首版 `skus` 固定为 `[]`。售价和库存按商品维度，加入购物车使用 [购物车契约](user-web-cart.md) 中的 `product_id` 和 `quantity`。
- 不存在的商品返回 `40401`。已下架商品仍可打开详情，返回 `OFF_SALE`，前端据此禁用加购。
