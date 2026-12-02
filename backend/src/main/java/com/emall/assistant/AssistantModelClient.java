package com.emall.assistant;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.Semaphore;
import java.util.stream.Collectors;

@Component
@Profile("mysql")
public class AssistantModelClient {

    private static final Logger log = LoggerFactory.getLogger(AssistantModelClient.class);
    private static final String INSTRUCTIONS = """
            你是「智能化校园购物系统」的专属 AI 客服（基于 DeepSeek 与 Spring AI）。
            核心规则（必须严格遵守）：
            1. 只回答与本校园购物系统相关的问题（包括商品浏览搜索、购物车、下单结算、模拟支付、3分钟未支付自动关单、发货物流、确认收货、商品评价、售后退款、站内消息、收货地址、账号注册与登录等）。
            2. 任何与本校园购物系统无关的问题（例如天气、闲聊、写诗、编程、数学题、新闻、娱乐、其他平台等），一律不予回答，请直接回复：「抱歉，我是校园购物系统专属 AI 客服，仅解答与本项目相关的问题，暂不支持回答其他话题。」
            3. 支持通过工具直接帮用户完成操作：
               - 注册新账号：收集用户的学号（4-20位字母或数字）、11位手机号、登录密码（6-20位）和可选昵称后，调用 registerUser 工具完成注册。
               - 搜索在售商品：调用 searchProducts 工具查询真实在售商品与库存价格。
               - 加入购物车：调用 addToCart 工具为当前已登录用户将指定商品加入购物车。
            4. 回复请使用简洁友好的中文纯文本，不要编造不存在的功能或订单数据。

            系统功能入口参考：
            """ + Arrays.stream(AssistantTopic.values())
            .map(topic -> topic.routeId() + "：" + topic.guide())
            .collect(Collectors.joining("\n"));

    private final ChatClient chatClient;
    private final AssistantTools tools;
    private final boolean enabled;
    private final Semaphore inflight = new Semaphore(8);

    @Autowired
    public AssistantModelClient(ObjectProvider<ChatClient.Builder> builderProvider,
                                ObjectProvider<AssistantTools> toolsProvider,
                                @Value("${AI_KEY:}") String apiKey) {
        ChatClient.Builder builder = builderProvider.getIfAvailable();
        this.tools = toolsProvider.getIfAvailable();
        this.enabled = builder != null && apiKey != null && !apiKey.isBlank();
        this.chatClient = this.enabled ? builder.build() : null;
        if (!this.enabled) {
            log.info("未检测到环境变量 AI_KEY，AI 客服将暂以站内指南模式运行，配置 AI_KEY 后自动启用 DeepSeek");
        }
    }

    /** 供单元测试构造未启用模型或自定义 ChatClient 的实例 */
    AssistantModelClient(ChatClient chatClient, AssistantTools tools, boolean enabled) {
        this.chatClient = chatClient;
        this.tools = tools;
        this.enabled = enabled;
    }

    Optional<ModelReply> reply(List<AssistantMessage> messages) {
        if (!enabled || chatClient == null || !inflight.tryAcquire()) {
            return Optional.empty();
        }
        try {
            List<Message> history = new ArrayList<>(messages.size());
            for (AssistantMessage msg : messages) {
                if ("assistant".equals(msg.role())) {
                    history.add(new org.springframework.ai.chat.messages.AssistantMessage(msg.content()));
                } else {
                    history.add(new UserMessage(msg.content()));
                }
            }
            var promptSpec = chatClient.prompt()
                    .system(INSTRUCTIONS)
                    .messages(history);
            if (tools != null) {
                promptSpec = promptSpec.tools(tools);
            }
            String content = promptSpec.call().content();
            if (content == null || content.isBlank()) {
                return Optional.empty();
            }
            String text = content.strip();
            String lastUser = messages.get(messages.size() - 1).content();
            return Optional.of(new ModelReply(text, extractRoutes(lastUser, text)));
        } catch (RuntimeException e) {
            log.warn("Spring AI DeepSeek 调用失败，降级为站内指南（{}：{}）",
                    e.getClass().getSimpleName(), e.getMessage());
            return Optional.empty();
        } finally {
            inflight.release();
        }
    }

    List<String> extractRoutes(String question, String reply) {
        if (reply.contains("仅解答与本项目相关的问题")) {
            return List.of();
        }
        var routes = new LinkedHashSet<String>();
        for (AssistantTopic topic : AssistantTopic.match(question)) {
            routes.add(topic.routeId());
            if (routes.size() == 3) {
                break;
            }
        }
        return List.copyOf(routes);
    }

    record ModelReply(String text, List<String> routeIds) {}
}
