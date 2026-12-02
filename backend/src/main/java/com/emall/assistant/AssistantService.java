package com.emall.assistant;

import com.emall.common.ApiException;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
@Profile("mysql")
public class AssistantService {

    private final AssistantModelClient model;

    public AssistantService(AssistantModelClient model) {
        this.model = model;
    }

    public Reply chat(List<AssistantMessage> messages) {
        AssistantMessage current = messages.get(messages.size() - 1);
        if (!"user".equals(current.role())) {
            throw ApiException.badRequest("最后一条消息必须由用户发送");
        }

        return model.reply(messages)
                .map(reply -> new Reply(reply.text(), reply.routeIds(), "model"))
                .orElseGet(() -> guide(messages, current.content()));
    }

    private Reply guide(List<AssistantMessage> messages, String question) {
        List<AssistantTopic> topics = AssistantTopic.match(question);
        if (topics.isEmpty() && (question.startsWith("那") || question.startsWith("然后"))) {
            for (int i = messages.size() - 2; i >= 0 && topics.isEmpty(); i--) {
                AssistantMessage prior = messages.get(i);
                if ("user".equals(prior.role())) {
                    topics = AssistantTopic.match(prior.content());
                }
            }
        }
        if (topics.isEmpty()) {
            return new Reply("我可以介绍校园购物里的功能。你可以问我怎么找商品、查看物流、申请售后或修改收货地址。",
                    List.of(), "guide");
        }
        String text = topics.stream().map(AssistantTopic::guide).collect(Collectors.joining("\n"));
        return new Reply(text, topics.stream().map(AssistantTopic::routeId).toList(), "guide");
    }

    public record Reply(String reply, List<String> routeIds, String source) {}
}
