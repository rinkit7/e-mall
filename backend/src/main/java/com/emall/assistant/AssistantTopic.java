package com.emall.assistant;

import java.util.Arrays;
import java.util.List;

enum AssistantTopic {
    AFTER_SALE("aftersale", "已完成的订单可以申请一次整单售后。打开售后中心，选择订单并填写原因，也可以在这里查看审核结果和模拟退款金额。",
            "售后", "退款", "退货", "商品破损", "商品坏了", "有问题"),
    ADDRESS("address", "在收货地址页面可新增、编辑地址或设为默认地址。结算时选择这笔订单使用的地址。",
            "地址", "默认地址", "宿舍"),
    MESSAGES("messages", "在消息中心可以查看支付、发货以及售后处理通知，点开通知可查看关联订单。",
            "消息", "通知", "站内信"),
    ORDERS("orders", "打开我的订单并进入详情，可以查看状态和已发货订单的物流信息。待支付订单可模拟支付或取消，超过三分钟未支付会自动关闭。收到商品后可确认收货并评价。",
            "订单", "物流", "发货", "运单", "快递", "支付", "取消", "关单", "评价", "收货"),
    CART("cart", "打开购物车，勾选要购买的商品并进入结算。确认地址和金额后即可提交订单。",
            "购物车", "加购", "结算", "下单", "怎么买", "购买"),
    CATEGORY("category", "打开商品分类，选择分类后浏览该分类下的商品。",
            "商品分类", "分类", "类目"),
    SEARCH("search", "在搜索商品页面输入商品名称或关键词，就能查看匹配商品。",
            "搜索", "推荐", "找商品", "想买", "哪里买", "有什么卖"),
    PROFILE("profile", "在个人中心可以查看并编辑昵称、头像及性别。",
            "个人中心", "个人资料", "昵称", "头像", "账户", "账号");

    private final String routeId;
    private final String guide;
    private final List<String> keywords;

    AssistantTopic(String routeId, String guide, String... keywords) {
        this.routeId = routeId;
        this.guide = guide;
        this.keywords = List.of(keywords);
    }

    String routeId() { return routeId; }
    String guide() { return guide; }

    static List<AssistantTopic> match(String text) {
        return Arrays.stream(values())
                .filter(topic -> topic.keywords.stream().anyMatch(text::contains))
                .limit(3)
                .toList();
    }

    static boolean validRoute(String routeId) {
        return Arrays.stream(values()).anyMatch(topic -> topic.routeId.equals(routeId));
    }
}
