package com.campus.shop.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

public final class Dtos {

    private Dtos() {
    }

    @Data
    public static class SmsCodeRequest {
        @NotBlank(message = "手机号不能为空")
        @Pattern(regexp = "^1[3-9]\\d{9}$", message = "手机号格式不正确")
        private String phone;

        @NotBlank(message = "场景不能为空")
        private String scene;
    }

    @Data
    public static class RegisterRequest {
        @NotBlank(message = "学号不能为空")
        @Pattern(regexp = "^[A-Za-z0-9]{4,20}$", message = "学号需为 4~20 位字母数字")
        private String studentNo;

        @NotBlank(message = "手机号不能为空")
        @Pattern(regexp = "^1[3-9]\\d{9}$", message = "手机号格式不正确")
        private String phone;

        @NotBlank(message = "密码不能为空")
        @Size(min = 6, max = 20, message = "密码长度需为 6~20 位")
        @Pattern(regexp = "^\\S+$", message = "密码不能包含空白字符")
        private String password;

        @Size(max = 20, message = "昵称不能超过 20 字")
        private String nickname;

        @NotBlank(message = "验证码不能为空")
        @Pattern(regexp = "^\\d{6}$", message = "验证码为 6 位数字")
        private String verifyCode;
    }

    @Data
    public static class LoginRequest {
        @NotBlank(message = "账号不能为空")
        @Size(min = 4, max = 20, message = "账号长度需为 4~20 位")
        private String account;

        @NotBlank(message = "密码不能为空")
        private String password;
    }

    @Data
    public static class AuthResponse {
        private String token;
        private String tokenType;
        private long expiresIn;
        private UserVO user;
    }

    @Data
    public static class UserVO {
        private Long id;
        private String studentNo;
        private String nickname;
        private String phone;
        private String avatarUrl;
        private String gender;
        private Boolean isVerified;
        private Integer points;
        private String status;
        @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ss'+08:00'")
        private LocalDateTime createdAt;
    }

    @Data
    public static class UpdateProfileRequest {
        @Size(min = 1, max = 20, message = "昵称长度需为 1~20 字")
        private String nickname;

        @Size(max = 255, message = "头像地址过长")
        private String avatarUrl;

        @Pattern(regexp = "MALE|FEMALE|UNKNOWN", message = "性别只能是 MALE/FEMALE/UNKNOWN")
        private String gender;
    }

    @Data
    public static class AddressRequest {
        @NotBlank(message = "收货人不能为空")
        @Size(max = 20, message = "收货人不能超过 20 字")
        private String receiverName;

        @NotBlank(message = "收货手机号不能为空")
        @Pattern(regexp = "^1[3-9]\\d{9}$", message = "收货手机号格式不正确")
        private String receiverPhone;

        @NotBlank(message = "校区不能为空")
        @Size(max = 20, message = "校区不能超过 20 字")
        private String campus;

        @NotBlank(message = "楼栋不能为空")
        @Size(max = 20, message = "楼栋不能超过 20 字")
        private String building;

        @NotBlank(message = "房间号不能为空")
        @Size(max = 20, message = "房间号不能超过 20 字")
        private String room;

        @Size(max = 50, message = "补充说明不能超过 50 字")
        private String detail;

        private Boolean isDefault;
    }

    @Data
    public static class AddressVO {
        private String addressLine;
        private Long id;
        private String receiverName;
        private String receiverPhone;
        private String campus;
        private String building;
        private String room;
        private String detail;
        private Boolean isDefault;
        @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ss'+08:00'")
        private LocalDateTime createdAt;
        @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ss'+08:00'")
        private LocalDateTime updatedAt;
    }

    @Data
    public static class AddressSnapshot {
        private Long addressId;
        private String receiverName;
        private String receiverPhone;
        private String campus;
        private String building;
        private String room;
        private String detail;
        private String fullAddress;
    }

    @Data
    public static class CategoryVO {
        private Long id;
        private String name;
        private Long parentId;
        private String iconUrl;
        private Integer sort;
        private Integer status;
        private List<CategoryVO> children = new ArrayList<>();
    }

    @Data
    public static class CategorySaveRequest {
        @NotNull(message = "父分类不能为空")
        private Long parentId;

        @NotBlank(message = "分类名不能为空")
        @Size(max = 20, message = "分类名不能超过 20 字")
        private String name;

        @Size(max = 255, message = "图标地址过长")
        private String iconUrl;

        private Integer sort;

        private Integer status;
    }

    @Data
    public static class ProductSaveRequest {
        @NotBlank(message = "商品名不能为空")
        @Size(max = 100, message = "商品名不能超过 100 字")
        private String name;

        @NotNull(message = "分类不能为空")
        private Long categoryId;

        @Size(max = 255, message = "封面地址过长")
        private String coverUrl;

        @NotNull(message = "价格不能为空")
        @Min(value = 0, message = "价格不能为负")
        private Integer priceCent;

        @Min(value = 0, message = "划线价不能为负")
        private Integer originalPriceCent;

        @Min(value = 0, message = "库存不能为负")
        private Integer stockQuantity;

        @Pattern(regexp = "ON_SALE|OFF_SALE", message = "状态只能是 ON_SALE/OFF_SALE")
        private String status;

        private String description;

        private List<String> images;
    }

    @Data
    public static class ProductListVO {
        private Long id;
        private String name;
        private String coverUrl;
        private Integer priceCent;
        private Integer originalPriceCent;
        private Integer stockQuantity;
        private Integer salesCount;
        private String status;
        private Long categoryId;
    }

    @Data
    public static class ProductDetailVO {
        private Long id;
        private String name;
        private Long categoryId;
        private String categoryName;
        private String coverUrl;
        private List<String> images = new ArrayList<>();
        private Integer priceCent;
        private Integer originalPriceCent;
        private Integer stockQuantity;
        private Integer salesCount;
        private String status;
        private String description;
        private List<Object> skus = new ArrayList<>();
    }

    @Data
    public static class ProductSnapshot {
        private Long productId;
        private String name;
        private String coverUrl;
        private Integer priceCent;
        private String status;
        private Integer stockQuantity;
    }

    @Data
    public static class StockItem {
        @NotNull(message = "商品不能为空")
        private Long productId;

        @NotNull(message = "数量不能为空")
        @Min(value = 1, message = "数量至少为 1")
        private Integer quantity;
    }

    @Data
    public static class ProductStatusRequest {
        @NotBlank(message = "状态不能为空")
        @Pattern(regexp = "ON_SALE|OFF_SALE", message = "状态只能是 ON_SALE/OFF_SALE")
        private String status;
    }

    @Data
    public static class StockAdjustRequest {
        @NotNull(message = "库存不能为空")
        @Min(value = 0, message = "库存不能为负")
        private Integer stockQuantity;
    }

    @Data
    public static class AdminLoginRequest {
        @NotBlank(message = "账号不能为空")
        private String username;

        @NotBlank(message = "密码不能为空")
        private String password;
    }

    @Data
    public static class AdminVO {
        private Long id;
        private String username;
        private String nickname;
        private String role;
    }

    @Data
    public static class UserStatusRequest {
        @NotBlank(message = "状态不能为空")
        @Pattern(regexp = "ACTIVE|DISABLED", message = "状态只能是 ACTIVE/DISABLED")
        private String status;
    }

    @Data
    public static class ConfigUpdateRequest {
        @NotNull(message = "配置值不能为空")
        private String value;
    }

    @Data
    public static class OverviewVO {
        private long userCount;
        private long todayNewUserCount;
        private long productCount;
        private long onSaleCount;
        private long offSaleCount;
        private long lowStockCount;
        private long categoryCount;
        private long addressCount;
        private long todaySalesAmountCent;
        private long todayOrderCount;
    }

    @Data
    public static class CategoryStatVO {
        private Long categoryId;
        private String categoryName;
        private long productCount;
    }

    @Data
    public static class AdminUserVO {
        private Long id;
        private String studentNo;
        private String nickname;
        private String phone;
        private String gender;
        private Boolean isVerified;
        private Integer points;
        private String status;
        @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ss'+08:00'")
        private LocalDateTime createdAt;
    }

    @Data
    public static class AdminConfigVO {
        private String configKey;
        private String configValue;
        private String remark;
    }

    @Data
    public static class AdminLoginResponse {
        private String token;
        private String tokenType;
        private long expiresIn;
        private AdminVO admin;
    }

    @Data
    public static class SmsCodeVO {
        private int expiresIn;
    }
}
