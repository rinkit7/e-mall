package com.campus.shop.controller;

import com.campus.shop.common.Result;
import com.campus.shop.dto.Dtos;
import com.campus.shop.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/auth/sms-code")
    public Result<Dtos.SmsCodeVO> smsCode(@Valid @RequestBody Dtos.SmsCodeRequest request) {
        Dtos.SmsCodeVO vo = new Dtos.SmsCodeVO();
        vo.setExpiresIn(authService.sendSmsCode(request));
        return Result.ok(vo);
    }

    @PostMapping("/auth/register")
    public Result<Dtos.AuthResponse> register(@Valid @RequestBody Dtos.RegisterRequest request) {
        return Result.ok(authService.register(request));
    }

    @PostMapping("/auth/login")
    public Result<Dtos.AuthResponse> login(@Valid @RequestBody Dtos.LoginRequest request) {
        return Result.ok(authService.login(request));
    }

    @PostMapping("/admin/auth/login")
    public Result<Dtos.AdminLoginResponse> adminLogin(@Valid @RequestBody Dtos.AdminLoginRequest request) {
        return Result.ok(authService.adminLogin(request));
    }

    @GetMapping("/users/me")
    public Result<Dtos.UserVO> me() {
        return Result.ok(authService.me());
    }

    @PutMapping("/users/me")
    public Result<Dtos.UserVO> updateProfile(@Valid @RequestBody Dtos.UpdateProfileRequest request) {
        return Result.ok(authService.updateProfile(request));
    }
}
