package com.emall.assistant;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class AssistantServiceTest {

    private final JsonMapper mapper = JsonMapper.builder().build();
    private final AssistantModelClient client = new AssistantModelClient(mapper, "", "", "");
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
    void acceptsOnlyAllowlistedAndDistinctModelRoutes() {
        String answer = mapper.writeValueAsString(Map.of("reply", "请打开订单",
                "route_ids", List.of("https://example.com", "/api/v1/admin", "orders", "orders",
                        "messages", "cart", "profile")));
        String response = mapper.writeValueAsString(Map.of(
                "choices", List.of(Map.of("message", Map.of("content", answer)))));

        var reply = client.parseReply(response).orElseThrow();

        assertThat(reply.text()).isEqualTo("请打开订单");
        assertThat(reply.routeIds()).containsExactly("orders", "messages", "cart");
    }
}
