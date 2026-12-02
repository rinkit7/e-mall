package com.emall.assistant;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.Semaphore;
import java.util.stream.Collectors;

@Component
@Profile("mysql")
public class AssistantModelClient {

    private static final Logger log = LoggerFactory.getLogger(AssistantModelClient.class);
    private static final String INSTRUCTIONS = """
            你是校园购物系统的中文助手。回答用户怎样使用项目功能，优先给简短的操作步骤。
            你没有订单、账户、库存等实时数据，也不能操作系统。遇到相关查询，引导用户打开对应页面。
            遇到无关问题，请引导用户提问购物系统功能。只介绍下方支持的功能，不编造功能、路径或订单信息。
            仅输出 JSON 对象，键为 reply（简短纯文本，最多 600 字符）和 route_ids（最多三个入口标识）。
            只选择下方列出的入口标识。不要在正文中放网址、Markdown 链接或 HTML。

            功能与入口：
            """ + Arrays.stream(AssistantTopic.values())
            .map(topic -> topic.routeId() + "：" + topic.guide())
            .collect(Collectors.joining("\n"));

    private final ObjectMapper mapper;
    private final URI endpoint;
    private final String model;
    private final String apiKey;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();
    private final Semaphore inflight = new Semaphore(8);

    public AssistantModelClient(ObjectMapper mapper,
                                @Value("${EMALL_ASSISTANT_API_URL:}") String url,
                                @Value("${EMALL_ASSISTANT_MODEL:}") String model,
                                @Value("${EMALL_ASSISTANT_API_KEY:}") String apiKey) {
        this.mapper = mapper;
        this.endpoint = model.isBlank() || url.isBlank() ? null : parseEndpoint(url);
        this.model = model.strip();
        this.apiKey = apiKey.strip();
    }

    Optional<ModelReply> reply(List<AssistantMessage> messages) {
        if (endpoint == null || !inflight.tryAcquire()) {
            return Optional.empty();
        }
        try {
            List<AssistantMessage> prompt = new ArrayList<>();
            prompt.add(new AssistantMessage("system", INSTRUCTIONS));
            prompt.addAll(messages);
            String body = mapper.writeValueAsString(Map.of(
                    "model", model, "messages", prompt, "max_completion_tokens", 450,
                    "response_format", Map.of("type", "json_object")));
            var request = HttpRequest.newBuilder(endpoint)
                    .timeout(Duration.ofSeconds(7))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body));
            if (!apiKey.isEmpty()) {
                request.header("Authorization", "Bearer " + apiKey);
            }
            var response = http.send(request.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() != 200) {
                log.warn("购物助手模型返回 HTTP {}，使用站内指南", response.statusCode());
                return Optional.empty();
            }
            return parseReply(response.body());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return Optional.empty();
        } catch (IOException | RuntimeException e) {
            log.warn("购物助手模型请求失败，使用站内指南（{}）", e.getClass().getSimpleName());
            return Optional.empty();
        } finally {
            inflight.release();
        }
    }

    Optional<ModelReply> parseReply(String response) {
        String content = mapper.readTree(response).path("choices").path(0).path("message").path("content").asString("");
        if (content.isBlank()) {
            return Optional.empty();
        }
        JsonNode answer = mapper.readTree(content);
        String reply = answer.path("reply").asString("").strip();
        if (reply.isEmpty() || reply.length() > 600) {
            return Optional.empty();
        }
        var routes = new LinkedHashSet<String>();
        for (JsonNode node : answer.path("route_ids")) {
            String id = node.asString("");
            if (AssistantTopic.validRoute(id)) {
                routes.add(id);
            }
            if (routes.size() == 3) {
                break;
            }
        }
        return Optional.of(new ModelReply(reply, List.copyOf(routes)));
    }

    private static URI parseEndpoint(String url) {
        try {
            URI uri = URI.create(url.strip());
            if (uri.getHost() != null && ("https".equalsIgnoreCase(uri.getScheme())
                    || "http".equalsIgnoreCase(uri.getScheme()))) {
                return uri;
            }
        } catch (IllegalArgumentException ignored) {
            // 启动时保留站内指南，等待修正模型配置。
        }
        log.warn("购物助手模型地址无效，使用站内指南");
        return null;
    }

    record ModelReply(String text, List<String> routeIds) {}
}
