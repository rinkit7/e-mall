package com.emall.assistant;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class AssistantServiceTest {

    private final AssistantModelClient client = new AssistantModelClient(null, null, false);
    private final AssistantService assistant = new AssistantService(client);

    @Test
    void givesOnSiteInstructionsAndAnExistingRouteWithoutAModel() {
        var reply = assistant.chat(List.of(new AssistantMessage("user", "我的快递在哪里？")));

        assertThat(reply.source()).isEqualTo("guide");
        assertThat(reply.reply()).contains("物流信息");
        assertThat(reply.routeIds()).containsExactly("orders");
    }

    @Test
    void usesRecentUserQuestionForAFollowUp() {
        var reply = assistant.chat(List.of(
                new AssistantMessage("user", "商品坏了"),
                new AssistantMessage("assistant", "可以申请一次整单售后"),
                new AssistantMessage("user", "那怎么做？")));

        assertThat(reply.routeIds()).containsExactly("aftersale");
        assertThat(reply.reply()).contains("选择订单");
    }

    @Test
    void omitsRoutesWhenModelRefusesOffTopicQuestion() {
        List<String> routes = client.extractRoutes(
                "今天天气怎么样，顺便看看订单",
                "抱歉，我是校园购物系统专属 AI 客服，仅解答与本项目相关的问题，暂不支持回答其他话题。");

        assertThat(routes).isEmpty();
    }
}
