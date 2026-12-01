package com.campus.shop.controller;

import com.campus.shop.common.PageResult;
import com.campus.shop.common.Result;
import com.campus.shop.dto.OrderResponse;
import com.campus.shop.service.OrderActionService;
import com.campus.shop.service.OrderQueryService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/orders")
@RequiredArgsConstructor
public class AdminOrderController {

    private final OrderQueryService queries;
    private final OrderActionService actions;

    @GetMapping
    public Result<PageResult<OrderResponse.Summary>> list(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String status,
            @RequestParam(name = "user_id", required = false) Long userId,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(name = "page_size", defaultValue = "10") int pageSize) {
        return Result.ok(queries.adminList(keyword, status, userId, page, pageSize));
    }

    @GetMapping("/{id}")
    public Result<OrderResponse.AdminDetail> detail(@PathVariable long id) {
        return Result.ok(queries.adminDetail(id));
    }

    @PostMapping("/{id}/ship")
    public Result<OrderResponse.AdminDetail> ship(@PathVariable long id, @Valid @RequestBody ShipOrder request) {
        return Result.ok(actions.ship(id, request.carrierName(), request.trackingNo()));
    }

    public record ShipOrder(
            @NotBlank(message = "请填写承运方") @Size(max = 64, message = "承运方不能超过 64 个字符")
            String carrierName,
            @NotBlank(message = "请填写运单号") @Size(max = 64, message = "运单号不能超过 64 个字符")
            String trackingNo) {

        public ShipOrder {
            carrierName = carrierName == null ? null : carrierName.strip();
            trackingNo = trackingNo == null ? null : trackingNo.strip();
        }
    }
}
