package com.emall.assistant;

import com.campus.shop.common.BizException;
import com.campus.shop.dto.Dtos;
import com.campus.shop.security.UserContext;
import com.campus.shop.service.AuthService;
import com.campus.shop.service.CartService;
import com.campus.shop.service.ProductService;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.stream.Collectors;

@Component
@Profile("mysql")
public class AssistantTools {

    private final AuthService authService;
    private final ProductService productService;
    private final CartService cartService;

    public AssistantTools(AuthService authService, ProductService productService, CartService cartService) {
        this.authService = authService;
        this.productService = productService;
        this.cartService = cartService;
    }

    @Tool(description = "在校园购物系统中注册新用户账号。必须在用户提供学号、手机号和密码后调用。")
    public String registerUser(
            @ToolParam(description = "学号，4到20位字母或数字") String studentNo,
            @ToolParam(description = "11位中国大陆手机号") String phone,
            @ToolParam(description = "登录密码，6到20位字符") String password,
            @ToolParam(description = "用户昵称，可选，不超过20字", required = false) String nickname) {
        try {
            Dtos.AuthResponse response = authService.registerByAssistant(studentNo, phone, password, nickname);
            Dtos.UserVO user = response.getUser();
            return "注册成功！用户ID：" + user.getId()
                    + "，学号：" + user.getStudentNo()
                    + "，昵称：" + user.getNickname()
                    + "，现在可以使用学号或手机号和密码登录。";
        } catch (BizException e) {
            return "注册失败：" + e.getMessage();
        }
    }

    @Tool(description = "按关键词搜索校园购物系统中的在售商品，返回商品ID、名称、价格和库存。")
    public String searchProducts(
            @ToolParam(description = "搜索关键词，留空则返回热门在售商品", required = false) String keyword) {
        var page = productService.page(1, 5, null, keyword, "default");
        if (page.getList() == null || page.getList().isEmpty()) {
            return "未找到匹配的在售商品。";
        }
        return page.getList().stream()
                .map(p -> String.format("商品ID=%d，名称=%s，价格=¥%s，库存=%d",
                        p.getId(), p.getName(), formatCent(p.getPriceCent()), p.getStockQuantity()))
                .collect(Collectors.joining("\n"));
    }

    @Tool(description = "为当前已登录用户将指定商品加入购物车。若用户未登录会提示先登录或注册。")
    public String addToCart(
            @ToolParam(description = "商品ID（正整数）") Long productId,
            @ToolParam(description = "购买数量（正整数，默认1）", required = false) Integer quantity) {
        Long userId = UserContext.getUserId();
        if (userId == null) {
            return "您当前未登录，请先登录后再加入购物车，或告诉我学号、手机号和密码由我为您直接注册。";
        }
        if (productId == null || productId <= 0) {
            return "加购失败：请提供有效的商品ID。";
        }
        int qty = (quantity == null || quantity <= 0) ? 1 : quantity;
        try {
            CartService.Item item = cartService.add(userId, productId, qty);
            return String.format("已将「%s」加入购物车，当前购物车该商品数量为 %d 件。",
                    item.productName(), item.quantity());
        } catch (BizException e) {
            return "加入购物车失败：" + e.getMessage();
        }
    }

    private static String formatCent(Integer cent) {
        if (cent == null) {
            return "0.00";
        }
        return BigDecimal.valueOf(cent).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP).toPlainString();
    }
}
