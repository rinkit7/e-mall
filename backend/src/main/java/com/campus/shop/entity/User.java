package com.campus.shop.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@TableName("user_account")
public class User {

    @TableId(type = IdType.AUTO)
    private Long id;

    private String loginName;
    private String role;

    private String studentNo;

    private String phone;

    @TableField("password_hash")
    private String password;

    @TableField("display_name")
    private String nickname;

    private String avatarUrl;

    private String gender;

    private Boolean isVerified;

    private Integer points;

    private String status;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updatedAt;
}
