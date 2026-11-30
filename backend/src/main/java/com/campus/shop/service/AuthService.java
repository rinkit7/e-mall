package com.campus.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.campus.shop.common.BizException;
import com.campus.shop.common.ErrorCode;
import com.campus.shop.dto.Dtos;
import com.campus.shop.entity.Admin;
import com.campus.shop.entity.User;
import com.campus.shop.mapper.AdminMapper;
import com.campus.shop.mapper.UserMapper;
import com.campus.shop.security.JwtService;
import com.campus.shop.security.UserContext;
import lombok.RequiredArgsConstructor;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserMapper userMapper;
    private final AdminMapper adminMapper;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final SmsCodeService smsCodeService;

    public int sendSmsCode(Dtos.SmsCodeRequest request) {
        return smsCodeService.send(request.getPhone(), request.getScene());
    }

    public Dtos.AuthResponse register(Dtos.RegisterRequest request) {
        smsCodeService.verify(request.getPhone(), request.getVerifyCode());

        Long studentCount = userMapper.selectCount(new LambdaQueryWrapper<User>()
                .eq(User::getStudentNo, request.getStudentNo()));
        if (studentCount != null && studentCount > 0) {
            throw new BizException(ErrorCode.CONFLICT, "学号已注册");
        }
        Long phoneCount = userMapper.selectCount(new LambdaQueryWrapper<User>()
                .eq(User::getPhone, request.getPhone()));
        if (phoneCount != null && phoneCount > 0) {
            throw new BizException(ErrorCode.CONFLICT, "手机号已注册");
        }

        User user = new User();
        user.setLoginName("student:" + request.getStudentNo());
        user.setRole("USER");
        user.setStudentNo(request.getStudentNo());
        user.setPhone(request.getPhone());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setNickname(StringUtils.hasText(request.getNickname())
                ? request.getNickname().trim()
                : "同学" + request.getStudentNo().substring(Math.max(0, request.getStudentNo().length() - 4)));
        user.setGender("UNKNOWN");
        user.setIsVerified(false);
        user.setPoints(0);
        user.setStatus("ACTIVE");
        try {
            userMapper.insert(user);
        } catch (DuplicateKeyException exception) {
            throw new BizException(ErrorCode.CONFLICT, "学号或手机号已注册");
        }
        return authResponse(user);
    }

    public Dtos.AuthResponse login(Dtos.LoginRequest request) {
        var matches = userMapper.selectList(new LambdaQueryWrapper<User>()
                .eq(User::getRole, "USER")
                .and(w -> w.eq(User::getStudentNo, request.getAccount())
                        .or()
                        .eq(User::getPhone, request.getAccount()))
                .last("LIMIT 2"));
        User user = matches.size() == 1 ? matches.get(0) : null;
        if (user == null || !passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new BizException(ErrorCode.LOGIN_FAILED, "学号/手机号或密码错误");
        }
        if ("DISABLED".equals(user.getStatus())) {
            throw new BizException(ErrorCode.ACCOUNT_DISABLED, "账号已被禁用，请联系管理员");
        }
        return authResponse(user);
    }

    public Dtos.AdminLoginResponse adminLogin(Dtos.AdminLoginRequest request) {
        Admin admin = adminMapper.selectOne(new LambdaQueryWrapper<Admin>()
                .eq(Admin::getUsername, request.getUsername())
                .eq(Admin::getRole, "ADMIN")
                .last("LIMIT 1"));
        if (admin == null || !passwordEncoder.matches(request.getPassword(), admin.getPassword())) {
            throw new BizException(ErrorCode.LOGIN_FAILED, "账号或密码错误");
        }
        if ("DISABLED".equals(admin.getStatus())) {
            throw new BizException(ErrorCode.ACCOUNT_DISABLED, "账号已被禁用");
        }
        Dtos.AdminLoginResponse response = new Dtos.AdminLoginResponse();
        response.setToken(jwtService.createToken(admin.getId(), "ADMIN"));
        response.setTokenType("Bearer");
        response.setExpiresIn(jwtService.getExpireSeconds());
        response.setAdmin(toAdminVO(admin));
        return response;
    }

    public Dtos.UserVO me() {
        User user = userMapper.selectById(UserContext.getUserId());
        if (user == null) {
            throw new BizException(ErrorCode.UNAUTHORIZED, "用户不存在，请重新登录");
        }
        if ("DISABLED".equals(user.getStatus())) {
            throw new BizException(ErrorCode.ACCOUNT_DISABLED, "账号已被禁用");
        }
        return toUserVO(user);
    }

    public Dtos.UserVO updateProfile(Dtos.UpdateProfileRequest request) {
        User user = userMapper.selectById(UserContext.getUserId());
        if (user == null) {
            throw new BizException(ErrorCode.UNAUTHORIZED, "用户不存在，请重新登录");
        }
        var update = new LambdaUpdateWrapper<User>().eq(User::getId, user.getId());
        boolean changeNickname = StringUtils.hasText(request.getNickname());
        boolean changeAvatar = request.getAvatarUrl() != null;
        boolean changeGender = request.getGender() != null;
        if (changeNickname || changeAvatar || changeGender) {
            update.set(changeNickname, User::getNickname, changeNickname ? request.getNickname().trim() : null)
                    .set(changeAvatar, User::getAvatarUrl, request.getAvatarUrl())
                    .set(changeGender, User::getGender, request.getGender());
            userMapper.update(null, update);
            user = userMapper.selectById(user.getId());
        }
        return toUserVO(user);
    }

    private Dtos.AuthResponse authResponse(User user) {
        Dtos.AuthResponse response = new Dtos.AuthResponse();
        response.setToken(jwtService.createToken(user.getId(), "USER"));
        response.setTokenType("Bearer");
        response.setExpiresIn(jwtService.getExpireSeconds());
        response.setUser(toUserVO(user));
        return response;
    }

    private Dtos.UserVO toUserVO(User user) {
        Dtos.UserVO vo = new Dtos.UserVO();
        vo.setId(user.getId());
        vo.setStudentNo(user.getStudentNo());
        vo.setNickname(user.getNickname());
        vo.setPhone(user.getPhone());
        vo.setAvatarUrl(user.getAvatarUrl());
        vo.setGender(user.getGender());
        vo.setIsVerified(user.getIsVerified());
        vo.setPoints(user.getPoints());
        vo.setStatus(user.getStatus());
        vo.setCreatedAt(user.getCreatedAt());
        return vo;
    }

    private Dtos.AdminVO toAdminVO(Admin admin) {
        Dtos.AdminVO vo = new Dtos.AdminVO();
        vo.setId(admin.getId());
        vo.setUsername(admin.getUsername());
        vo.setNickname(admin.getNickname());
        vo.setRole(admin.getRole());
        return vo;
    }
}
