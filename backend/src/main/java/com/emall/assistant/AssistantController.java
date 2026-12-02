package com.emall.assistant;

import com.emall.common.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@Profile("mysql")
@RequestMapping("/api/v1/assistant")
public class AssistantController {

    private final AssistantService assistant;

    public AssistantController(AssistantService assistant) {
        this.assistant = assistant;
    }

    @PostMapping("/chat")
    public ApiResponse<AssistantService.Reply> chat(@Valid @RequestBody ChatRequest request) {
        return ApiResponse.ok(assistant.chat(request.messages()));
    }

    public record ChatRequest(
            @NotEmpty @Size(max = 9) List<@NotNull @Valid AssistantMessage> messages) {
    }
}
