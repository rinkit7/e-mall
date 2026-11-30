package com.emall.review.web;

/** 提交评价请求体（B 契约 4.1）：评分 1–5，正文 1–500 字符，必填校验在服务层按契约顺序执行。 */
public record SubmitReviewRequest(Integer rating, String content) {
}
