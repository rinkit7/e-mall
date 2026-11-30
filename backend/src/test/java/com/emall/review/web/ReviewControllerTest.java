package com.emall.review.web;

import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.emall.common.GlobalExceptionHandler;
import com.emall.review.service.ReviewService;
import com.emall.review.service.port.OrderReader.OrderReviewInfo;
import com.emall.review.support.TestDoubles.FakeCurrentUserProvider;
import com.emall.review.support.TestDoubles.FakeOrderReader;
import com.emall.review.support.TestDoubles.FakeProductReader;
import com.emall.review.support.TestDoubles.FakeUserReader;
import com.emall.review.support.TestDoubles.InMemoryReviewRepository;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 接口层自测：独立 MockMvc + 真实服务与测试替身，验证 HTTP 状态码、统一响应包
 * 与 B 契约 4.1/4.2 的字段形状，不依赖数据库。
 */
class ReviewControllerTest {

    private static final String SUBMIT_URL = "/api/v1/order-items/{orderItemId}/review";
    private static final String LIST_URL = "/api/v1/products/{productId}/reviews";

    private FakeCurrentUserProvider currentUser;
    private InMemoryReviewRepository reviewRepository;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        currentUser = new FakeCurrentUserProvider();
        FakeOrderReader orderReader = new FakeOrderReader();
        orderReader.put(1L, new OrderReviewInfo(1L, "EM202611200001", 1L, "PENDING_PAYMENT", 1L, "中性笔 12 支装"));
        orderReader.put(3L, new OrderReviewInfo(2L, "EM202611210002", 2L, "COMPLETED", 2L, "B5 笔记本 3 本装"));
        orderReader.put(12L, new OrderReviewInfo(20L, "EM202611290003", 1L, "COMPLETED", 2L, "B5 笔记本 3 本装"));
        orderReader.put(13L, new OrderReviewInfo(21L, "EM202611290004", 2L, "COMPLETED", 2L, "B5 笔记本 3 本装"));
        FakeProductReader productReader = new FakeProductReader();
        productReader.add(2L);
        FakeUserReader userReader = new FakeUserReader();
        userReader.put(1L, "小明");
        userReader.put(2L, "小红");
        reviewRepository = new InMemoryReviewRepository(orderReader, Map.of(1L, "小明", 2L, "小红"));
        ReviewService service = new ReviewService(Optional.of(currentUser), orderReader, productReader, userReader, reviewRepository);
        mvc = MockMvcBuilders.standaloneSetup(new ReviewController(service))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    void submitReturns200WithContractFields() throws Exception {
        currentUser.login(2L);

        mvc.perform(post(SUBMIT_URL, 3L)
                        .contentType(APPLICATION_JSON)
                        .content("{\"rating\":5,\"content\":\"笔记本纸质顺滑，好评！\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.message").value("ok"))
                .andExpect(jsonPath("$.data.review_id").value(1))
                .andExpect(jsonPath("$.data.order_item_id").value(3))
                .andExpect(jsonPath("$.data.order_id").value(2))
                .andExpect(jsonPath("$.data.order_no").value("EM202611210002"))
                .andExpect(jsonPath("$.data.product_id").value(2))
                .andExpect(jsonPath("$.data.product_name").value("B5 笔记本 3 本装"))
                .andExpect(jsonPath("$.data.author_user_id").value(2))
                .andExpect(jsonPath("$.data.author_display_name").value("小红"))
                .andExpect(jsonPath("$.data.rating").value(5))
                .andExpect(jsonPath("$.data.content").value("笔记本纸质顺滑，好评！"))
                .andExpect(jsonPath("$.data.created_at").value(matchesPattern("\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\+08:00")));
    }

    @Test
    void submitWithoutAuthReturns401() throws Exception {
        mvc.perform(post(SUBMIT_URL, 3L).contentType(APPLICATION_JSON)
                        .content("{\"rating\":5,\"content\":\"未登录\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(40101))
                .andExpect(jsonPath("$.data").value(nullValue()));
    }

    @Test
    void submitForeignAndMissingItemReturn404() throws Exception {
        currentUser.login(1L);
        mvc.perform(post(SUBMIT_URL, 3L).contentType(APPLICATION_JSON)
                        .content("{\"rating\":5,\"content\":\"他人明细按不存在处理\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(40401));

        currentUser.login(2L);
        mvc.perform(post(SUBMIT_URL, 999L).contentType(APPLICATION_JSON)
                        .content("{\"rating\":5,\"content\":\"不存在的明细\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(40401));
    }

    @Test
    void submitPendingOrderReturns40003() throws Exception {
        currentUser.login(1L);

        mvc.perform(post(SUBMIT_URL, 1L).contentType(APPLICATION_JSON)
                        .content("{\"rating\":5,\"content\":\"待支付订单不能评价\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(40003))
                .andExpect(jsonPath("$.message").value(containsString("确认收货")));
    }

    @Test
    void submitDuplicateReviewReturns40003() throws Exception {
        currentUser.login(2L);
        mvc.perform(post(SUBMIT_URL, 3L).contentType(APPLICATION_JSON)
                        .content("{\"rating\":5,\"content\":\"第一次\"}"))
                .andExpect(status().isOk());

        mvc.perform(post(SUBMIT_URL, 3L).contentType(APPLICATION_JSON)
                        .content("{\"rating\":4,\"content\":\"第二次\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(40003))
                .andExpect(jsonPath("$.message").value(containsString("已评价过")));
    }

    @Test
    void submitUniqueKeyConflictReturns40003() throws Exception {
        currentUser.login(2L);
        reviewRepository.markConflictOnNextInsert();

        mvc.perform(post(SUBMIT_URL, 3L).contentType(APPLICATION_JSON)
                        .content("{\"rating\":5,\"content\":\"并发兜底\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(40003));
    }

    @Test
    void submitInvalidParamsReturn400() throws Exception {
        currentUser.login(2L);

        mvc.perform(post(SUBMIT_URL, 3L).contentType(APPLICATION_JSON)
                        .content("{\"rating\":6,\"content\":\"评分越界\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(40001));

        mvc.perform(post(SUBMIT_URL, 3L).contentType(APPLICATION_JSON)
                        .content("{\"rating\":5}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(40001));

        mvc.perform(post(SUBMIT_URL, 3L).contentType(APPLICATION_JSON)
                        .content("不是JSON"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(40001));
    }

    @Test
    void listReturnsPagedReviewsWithSummary() throws Exception {
        currentUser.login(2L);
        mvc.perform(post(SUBMIT_URL, 3L).contentType(APPLICATION_JSON)
                        .content("{\"rating\":5,\"content\":\"笔记本纸质顺滑，好评！\"}"))
                .andExpect(status().isOk());
        currentUser.logout();

        mvc.perform(get(LIST_URL, 2L))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.page").value(1))
                .andExpect(jsonPath("$.data.page_size").value(10))
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.pages").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.data.summary.average_rating").value(5.0))
                .andExpect(jsonPath("$.data.summary.review_count").value(1))
                .andExpect(jsonPath("$.data.list[0].review_id").value(1))
                .andExpect(jsonPath("$.data.list[0].product_id").value(2))
                .andExpect(jsonPath("$.data.list[0].rating").value(5))
                .andExpect(jsonPath("$.data.list[0].author_display_name").value("小红"))
                .andExpect(jsonPath("$.data.list[0].created_at").value(matchesPattern("\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\+08:00")));
    }

    @Test
    void listFilteredByRatingKeepsFullSummary() throws Exception {
        currentUser.login(2L);
        mvc.perform(post(SUBMIT_URL, 3L).contentType(APPLICATION_JSON)
                        .content("{\"rating\":5,\"content\":\"好评\"}"))
                .andExpect(status().isOk());
        // 补充两条 4 分评价（明细 12、13 属于商品 2 的其他订单明细）。
        reviewRepository.insert(new com.emall.review.repository.ReviewRepository.NewReview(12L, 4, "还行", java.time.LocalDateTime.of(2026, 11, 29, 12, 0)));
        reviewRepository.insert(new com.emall.review.repository.ReviewRepository.NewReview(13L, 4, "可以", java.time.LocalDateTime.of(2026, 11, 29, 13, 0)));
        currentUser.logout();

        mvc.perform(get(LIST_URL, 2L).param("rating", "4").param("page_size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(2))
                .andExpect(jsonPath("$.data.page_size").value(1))
                .andExpect(jsonPath("$.data.list.length()").value(1))
                .andExpect(jsonPath("$.data.summary.review_count").value(3))
                .andExpect(jsonPath("$.data.summary.average_rating").value(4.3));
    }

    @Test
    void listUnknownProductReturns404() throws Exception {
        mvc.perform(get(LIST_URL, 999L))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(40401));
    }

    @Test
    void listInvalidParamsReturn400() throws Exception {
        mvc.perform(get(LIST_URL, 2L).param("page_size", "51"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(40001));

        mvc.perform(get(LIST_URL, 2L).param("page", "0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(40001));

        mvc.perform(get(LIST_URL, 2L).param("rating", "0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(40001));
    }
}
