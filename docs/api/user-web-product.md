# 分类与商品

本模块三个接口均公开只读，公共约定见 [API v1](README.md)。

## 分类树

`GET /api/v1/categories` 无查询参数。`data` 为分类节点数组，节点包含 `id`、`name`、`parent_id`、`icon_url`、`sort`、`status`、`children`。一级分类 `parent_id` 为 `0`，叶子节点 `children` 为 `[]`。

服务端按 `sort`、`id` 升序返回启用状态（`status=1`）的分类节点；禁用分类及其下级节点不在公开分类树中返回。当前种子数据与用户端导航采用两级分类，接口结构支持多级树。

## 商品列表

`GET /api/v1/products` 仅返回上架商品（`ON_SALE`）。`stock_quantity` 为 `0` 的上架商品正常返回，由客户端根据库存展示售罄状态。

| 查询参数 | 说明 |
| --- | --- |
| `page`、`page_size` | 默认 `1` 与 `10`；数值越界时自动收敛至 `page >= 1`、`1 <= page_size <= 50`。 |
| `category_id` | 可选，匹配指定分类及其全部后代子分类下的商品。 |
| `keyword` | 可选，按商品名称模糊匹配，自动去除首尾空白；空白字符串视为不筛选。 |
| `sort` | 可选：`default`（按销量、创建时间降序）、`sales_desc`（销量降序）、`price_asc`（价格升序）、`price_desc`（价格降序）、`newest`（创建时间降序）。未识别取值按 `default` 处理。 |

`data` 采用公共分页结构，`total` 统计当前筛选条件下的记录总数，超出末页或无匹配记录时 `list` 返回 `[]`。列表项字段如下：

| 字段 | 说明 |
| --- | --- |
| `id`、`name`、`category_id` | 商品 ID、名称与所属分类 ID |
| `cover_url` | 封面图地址，可空 |
| `price_cent`、`original_price_cent` | 当前售价与划线价，划线价可空 |
| `stock_quantity`、`sales_count` | 可售库存与累计销量 |
| `status` | 商品状态，列表接口恒为 `ON_SALE` |

## 商品详情

`GET /api/v1/products/{id}` 在列表项字段基础上增加 `category_name`、`images`、`description`、`skus`。

- `images` 按排序值与主键升序返回商品图片 URL 数组；未配置详情图片且 `cover_url` 非空时，回退为 `[cover_url]`。
- `description` 为经服务端 HTML 白名单过滤后的富文本片段，可空。
- 首版按商品维度管理价格与库存，`skus` 固定返回 `[]`，加购参数见 [购物车契约](user-web-cart.md)。
- 商品不存在返回 `40401`；已下架商品正常返回详情且 `status` 为 `OFF_SALE`，客户端据此禁用加购与购买入口。
