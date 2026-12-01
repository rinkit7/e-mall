# 商品智能推荐

本模块提供混合商品推荐接口，公共约定见 [API v1](README.md)。

## 1. 接口定义

`GET /api/v1/recommendations`

### 鉴权规则

本接口支持可选身份认证，不接收任何客户端传入的用户标识参数（如 `user_id`）：

- **未携带 `Authorization` 请求头（或为空白）**：按游客处理，返回全站冷启动热门推荐。
- **携带有效 `USER` 角色 Bearer JWT**：解析当前登录用户标识，基于本人有效成交与购物车偏好生成个性化推荐。
- **携带无效、格式错误或过期的 `Authorization` 请求头**：由认证拦截器拒绝并返回 `401 / 40101`；携带非用户角色凭证返回 `403 / 40301`；禁用账号返回 `403 / 40302`。

### 查询参数

| 参数 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `limit` | 整数 | 否 | `10` | 返回推荐商品条数上限，合法范围 `1`–`50`；越界或格式非法返回 `400 / 40001`。 |

### 响应格式

成功响应 `data` 为推荐商品数组，字段复用商品列表数据结构并附加 `reason`（推荐理由）。当有效候选商品不足 `limit` 条时，返回实际可用商品数量；无可用商品时返回 `[]`。

```json
{
  "code": 0,
  "message": "ok",
  "data": [
    {
      "id": 2,
      "name": "B5 笔记本 3 本装",
      "category_id": 12,
      "cover_url": null,
      "price_cent": 899,
      "original_price_cent": null,
      "stock_quantity": 50,
      "sales_count": 64,
      "status": "ON_SALE",
      "reason": "根据你的购买偏好推荐"
    }
  ]
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id`、`name`、`category_id` | 数字 / 字符串 | 商品主键、名称与所属分类主键 |
| `cover_url` | 字符串 \| null | 封面图地址 |
| `price_cent`、`original_price_cent` | 整数 / 整数 \| null | 当前售价与划线价（单位：分） |
| `stock_quantity`、`sales_count` | 整数 | 可售库存与累计销量 |
| `status` | 字符串 | 恒为 `ON_SALE`（已过滤下架商品） |
| `reason` | 字符串 | 推荐理由：`根据你的购买偏好推荐`、`根据你的加购偏好推荐`、`高评分商品`、`热门商品`、`新品推荐` |

## 2. 算法原理与实现细节

### 2.1 候选商品过滤与有效成交口径

- **候选商品过滤**：仅保留 `status = 'ON_SALE'`、`stock_quantity > 0`，且自根分类（`parent_id = 0`）至当前分类链路均处于启用状态（`status = 1`）的商品；已下架、零库存及所属分类或父级分类被禁用的商品均被排除。
- **有效历史购买口径**：仅统计本人状态为 `PENDING_SHIPMENT`、`PENDING_RECEIPT`、`COMPLETED` 且未关联 `REFUNDED` 售后单的订单明细；`PENDING_PAYMENT` 与 `CANCELLED` 订单不计入购买偏好。

### 2.2 五维加权混合评分公式

混合组合引擎裁剪适配自开源实现 `Karnchoudhary-99/recommender-api`（MIT License），将各维度归一化至 `[0, 1]` 区间后线性加权求和：

$$\text{Score}(u, p) = 0.40\,S_{\text{buy}}(u, p) + 0.25\,S_{\text{sales}}(p) + 0.20\,S_{\text{cart}}(u, p) + 0.10\,S_{\text{review}}(p) + 0.05\,S_{\text{fresh}}(p)$$

| 维度 | 权重 | 归一化计算方式 |
| --- | --- | --- |
| 购买分类偏好 $S_{\text{buy}}$ | 40% | 本人有效订单在商品所属分类的购买件数除以本人最大单分类购买件数；无有效购买记录时为 `0` |
| 商品销量热度 $S_{\text{sales}}$ | 25% | 商品 `sales_count` 除以当前候选商品最高销量；全站候选最高销量为 `0` 时为 `0` |
| 购物车分类偏好 $S_{\text{cart}}$ | 20% | 本人购物车在商品所属分类的加购件数除以本人最大单分类加购件数；购物车为空时为 `0` |
| 商品评价质量 $S_{\text{review}}$ | 10% | 存在评价时取 `avg_rating / 5.0`；无评价商品取中性分 `0.6`（等效 3.0 分，避免除零并保护新品） |
| 商品上新时间 $S_{\text{fresh}}$ | 5% | $\max(0, 1 - \text{上架天数} / 30.0)$，上架满 30 天记为 `0` |

### 2.3 冷启动、去重与稳定排序

- **冷启动策略**：未登录游客、新注册用户及仅存在待支付或已取消订单且购物车为空的用户，其 $S_{\text{buy}}$ 与 $S_{\text{cart}}$ 均为 `0`，公式自然退化为销量热度、评价质量与上新时间的综合排序。
- **去重与稳定排序**：按商品主键去重；排序依次按「综合得分（精确至 $10^{-6}$）降序 → `sales_count` 降序 → 商品主键降序」比较，确保相同数据下结果确定可复现。
- **实现位置**：[RecommendationController](../../backend/src/main/java/com/emall/recommendation/web/RecommendationController.java)、[RecommendationService](../../backend/src/main/java/com/emall/recommendation/service/RecommendationService.java)、[HybridRecommender](../../backend/src/main/java/com/emall/recommendation/service/HybridRecommender.java)、[JdbcRecommendationRepository](../../backend/src/main/java/com/emall/recommendation/repository/JdbcRecommendationRepository.java)。

## 3. 前端联调说明（`user-web`）

用户端已按本契约接入：[recommendation.js](../../user-web/src/api/recommendation.js) 暴露 `fetchRecommendations(limit)`，经 `withFallback` 在真实接口不可用时降级到内存 Mock；[HomeView.vue](../../user-web/src/views/HomeView.vue) 的「猜你喜欢」按 `limit=6` 请求，并通过 [ProductCard.vue](../../user-web/src/components/ProductCard.vue) 的 `reason` 属性把推荐理由展示在卡片标签区。

```js
export const fetchRecommendations = (limit = RECOMMEND_LIMIT_DEFAULT) =>
  withFallback(
    () => http.get('/recommendations', { params: { limit } }),
    () => mock.listRecommendations(limit),
    { keepCodes: [CODE.PARAM_INVALID] }
  )
```

返回值已包含 `ProductCard.vue` 所需的全部 9 个商品字段。`limit` 越界（小于 `1` 或大于 `50`）按契约抛出 `40001` 由页面提示，前端不做静默截断，避免掩盖调用方传参错误。

Mock 实现见 [mock/service.js](../../user-web/src/mock/service.js) 的 `listRecommendations`：

- **候选过滤**：仅上架且库存大于 `0`，与 §2.1 一致。
- **有效成交口径**：仅统计待发货、待收货、已完成订单，与 §2.1 一致。
- **四维加权**：权重与 §2.2 一致，但 $S_{\text{buy}}$ 与 $S_{\text{cart}}$ 简化成「分类是否命中」的 `0/1`，不做件数归一化；$S_{\text{review}}$ 取平均评分除以 5，无评价取中性分 `0.6`。这只用于演示排序，**不代表真实算法的验证结果**，真实口径以 §2.2 为准。
- **$S_{\text{fresh}}$ 恒为 `0`**：夹具没有上架时间字段，因此演示模式不产出「新品推荐」理由。
- **身份口径**：仅本地演示会话（Mock 令牌）读取本人的购物车与订单；真实账号的接口不可用而降级到 Mock 时，本地没有该账号的数据，统一按游客热门推荐展示，避免把演示账号的偏好当成当前用户的偏好。真实联调时务必用 `VITE_USE_MOCK=false` 关闭降级，此时游客与登录用户的分流完全由后端按 `Authorization` 判定。
