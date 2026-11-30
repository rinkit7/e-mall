package com.emall.recommendation.web;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.campus.shop.config.WebMvcConfig;
import com.campus.shop.entity.User;
import com.campus.shop.mapper.UserMapper;
import com.campus.shop.security.AuthInterceptor;
import com.campus.shop.security.JwtService;
import com.campus.shop.security.UserContext;
import com.emall.common.GlobalExceptionHandler;
import com.emall.recommendation.repository.RecommendationRepository;
import com.emall.recommendation.service.RecommendationService;

import static org.hamcrest.Matchers.nullValue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 推荐控制器与可选 JWT 鉴权测试：验证游客、有效 JWT、无效/过期/错角色/禁用账号 JWT、参数校验与响应格式。
 */
class RecommendationControllerTest {

    private static final String URL = "/api/v1/recommendations";
    private static final String TEST_SECRET = "test-recommendation-jwt-secret-at-least-32-bytes";

    private JwtService jwtService;
    private UserMapper userMapper;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        jwtService = new JwtService(TEST_SECRET, 3600);
        userMapper = mock(UserMapper.class);

        User activeUser = new User();
        activeUser.setId(2L);
        activeUser.setRole("USER");
        activeUser.setStatus("ACTIVE");
        when(userMapper.selectById(2L)).thenReturn(activeUser);

        User disabledUser = new User();
        disabledUser.setId(3L);
        disabledUser.setRole("USER");
        disabledUser.setStatus("DISABLED");
        when(userMapper.selectById(3L)).thenReturn(disabledUser);

        RecommendationRepository repository = new RecommendationRepository() {
            @Override
            public List<CategoryNode> findAllCategories() {
                return List.of(new CategoryNode(1L, 0L, 1), new CategoryNode(2L, 0L, 1));
            }

            @Override
            public List<CandidateProduct> findCandidateProducts(Set<Long> enabledCategoryIds) {
                return List.of(
                        new CandidateProduct(1L, "中性笔", 1L, null, 1299, null, 100, 128,
                                "ON_SALE", LocalDateTime.of(2026, 11, 20, 10, 0), 0L, null),
                        new CandidateProduct(2L, "蓝牙耳机", 2L, "https://img.example.com/e.jpg", 12900, 15900,
                                20, 9, "ON_SALE", LocalDateTime.of(2026, 11, 20, 10, 0), 1L, 5.0));
            }

            @Override
            public Map<Long, Long> findPaidCategoryQuantities(long userId) {
                return userId == 2L ? Map.of(2L, 3L) : Map.of();
            }

            @Override
            public Map<Long, Long> findCartCategoryQuantities(long userId) {
                return Map.of();
            }
        };

        Clock clock = Clock.fixed(Instant.parse("2026-12-01T00:00:00Z"), ZoneOffset.ofHours(8));
        RecommendationService service = new RecommendationService(
                Optional.of(UserContext::currentUserId), repository, clock);
        AuthInterceptor authInterceptor = new AuthInterceptor(jwtService, userMapper);

        mvc = MockMvcBuilders.standaloneSetup(new RecommendationController(service))
                .addInterceptors(WebMvcConfig.optionalAuthInterceptor(authInterceptor))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @AfterEach
    void tearDown() {
        UserContext.clear();
    }

    @Test
    void guestAndBlankAuthUsePopularRecommendationsAndPreserveNullKeys() throws Exception {
        mvc.perform(get(URL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.message").value("ok"))
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].id").value(1))
                .andExpect(jsonPath("$.data[0].category_id").value(1))
                .andExpect(jsonPath("$.data[0].cover_url").value(nullValue()))
                .andExpect(jsonPath("$.data[0].price_cent").value(1299))
                .andExpect(jsonPath("$.data[0].original_price_cent").value(nullValue()))
                .andExpect(jsonPath("$.data[0].stock_quantity").value(100))
                .andExpect(jsonPath("$.data[0].sales_count").value(128))
                .andExpect(jsonPath("$.data[0].status").value("ON_SALE"))
                .andExpect(jsonPath("$.data[0].reason").value("热门商品"));

        mvc.perform(get(URL).header("Authorization", "   "))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value(1));
    }

    @Test
    void validJwtProducesPersonalizedOrderAndIgnoresUserIdQueryParam() throws Exception {
        String userToken = jwtService.createToken(2L, "USER");

        mvc.perform(get(URL).header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data[0].id").value(2))
                .andExpect(jsonPath("$.data[0].reason").value("根据你的购买偏好推荐"));

        // 传入其他 user_id 参数时必须忽略，游客请求不得读取用户 2 的偏好
        mvc.perform(get(URL).param("user_id", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value(1));
    }

    @Test
    void rejectsInvalidExpiredWrongRoleAndDisabledJwt() throws Exception {
        mvc.perform(get(URL).header("Authorization", "Bearer invalid.jwt.token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(40101))
                .andExpect(jsonPath("$.data").value(nullValue()));

        mvc.perform(get(URL).header("Authorization", "Basic dXNlcjpwYXNz"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(40101));

        JwtService expiredJwtService = new JwtService(TEST_SECRET, -10);
        String expiredToken = expiredJwtService.createToken(2L, "USER");
        mvc.perform(get(URL).header("Authorization", "Bearer " + expiredToken))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(40101));

        String adminToken = jwtService.createToken(1L, "ADMIN");
        mvc.perform(get(URL).header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(40301));

        String disabledToken = jwtService.createToken(3L, "USER");
        mvc.perform(get(URL).header("Authorization", "Bearer " + disabledToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(40302));
    }

    @Test
    void rejectsInvalidLimitParametersWith40001() throws Exception {
        mvc.perform(get(URL).param("limit", "0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(40001))
                .andExpect(jsonPath("$.data").value(nullValue()));

        mvc.perform(get(URL).param("limit", "51"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(40001));

        mvc.perform(get(URL).param("limit", "abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(40001));
    }
}
