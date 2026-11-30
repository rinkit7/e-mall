package com.campus.shop.security;

import com.auth0.jwt.JWT;
import com.auth0.jwt.JWTVerifier;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.exceptions.JWTVerificationException;
import com.auth0.jwt.interfaces.DecodedJWT;
import com.campus.shop.common.BizException;
import com.campus.shop.common.ErrorCode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

@Service
public class JwtService {

    private final Algorithm algorithm;
    private final JWTVerifier verifier;
    private final long expireSeconds;

    public JwtService(@Value("${app.jwt.secret}") String secret,
                      @Value("${app.jwt.expire-seconds}") long expireSeconds) {
        if (secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("mysql 环境需要设置至少 32 字节的 EMALL_JWT_SECRET");
        }
        this.algorithm = Algorithm.HMAC256(secret);
        this.verifier = JWT.require(algorithm).withIssuer("e-mall").build();
        this.expireSeconds = expireSeconds;
    }

    public String createToken(Long id, String role) {
        Instant now = Instant.now();
        return JWT.create().withIssuer("e-mall")
                .withSubject(String.valueOf(id))
                .withClaim("role", role)
                .withIssuedAt(Date.from(now))
                .withExpiresAt(Date.from(now.plusSeconds(expireSeconds)))
                .sign(algorithm);
    }

    public long requireSubject(String header, String role) {
        if (header == null || !header.regionMatches(true, 0, "Bearer ", 0, 7) || header.length() <= 7) {
            throw new BizException(ErrorCode.UNAUTHORIZED, "未登录");
        }
        try {
            DecodedJWT jwt = verify(header.substring(7).trim());
            if (!role.equals(jwt.getClaim("role").asString())) {
                throw new BizException(ErrorCode.FORBIDDEN, "无权限");
            }
            long id = Long.parseLong(jwt.getSubject());
            if (id > 0) {
                return id;
            }
        } catch (JWTVerificationException | IllegalArgumentException exception) {
            throw new BizException(ErrorCode.UNAUTHORIZED, "登录凭证无效或已过期");
        }
        throw new BizException(ErrorCode.UNAUTHORIZED, "登录凭证无效");
    }

    private DecodedJWT verify(String token) {
        return verifier.verify(token);
    }

    public long getExpireSeconds() {
        return expireSeconds;
    }
}
