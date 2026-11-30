package com.emall.review.service.port;

/** 商品读取端口，评价查询用于校验商品存在性。 */
public interface ProductReader {

    /**
     * 商品是否存在。下架商品按契约默认继续展示评价（B 契约 4.2 联调项，待朱确认），
     * 此处不过滤上下架状态。
     */
    boolean productExists(long productId);
}
