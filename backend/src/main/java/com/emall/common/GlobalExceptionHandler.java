package com.emall.common;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * 统一异常转换：业务异常与参数类型错误均按契约 2.3 的 {code, message, data:null} 结构返回。
 * 评价与消息模块共用本处理器，业务异常一律抛 {@link ApiException}，避免出现多个
 * 竞争的 @RestControllerAdvice 导致兜底捕获其他模块的业务异常。
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<ApiResponse<Void>> handleApiException(ApiException e) {
        return ResponseEntity.status(e.getStatus())
                .body(new ApiResponse<>(e.getCode(), e.getMessage(), null));
    }

    /** 路径或查询参数类型不合法（如 page=abc），与参数校验失败同为 400 / 40001。 */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiResponse<Void>> handleTypeMismatch(MethodArgumentTypeMismatchException e) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(new ApiResponse<>(40001, "参数不合法", null));
    }

    /** 请求体缺失、格式损坏或使用了不支持的媒体类型时，统一返回 400 / 40001。 */
    @ExceptionHandler({HttpMessageNotReadableException.class, HttpMediaTypeNotSupportedException.class})
    public ResponseEntity<ApiResponse<Void>> handleUnreadableBody() {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(new ApiResponse<>(40001, "参数不合法或请求体格式错误", null));
    }

    /** 未匹配任何接口的路径（落到静态资源处理器）按资源不存在处理，避免兜底转成 500。 */
    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ApiResponse<Void>> handleNoResourceFound(NoResourceFoundException e) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(new ApiResponse<>(40401, "资源不存在", null));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiResponse<Void>> handleInvalidArguments(MethodArgumentNotValidException e) {
        var field = e.getBindingResult().getFieldError();
        return handleApiException(ApiException.badRequest(field == null ? "参数不合法" : field.getDefaultMessage()));
    }

    /** 兜底：未预期异常统一按服务器内部错误返回，详情只记录日志不外发。 */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<Void>> handleUnexpected(Exception e) {
        log.error("未处理异常", e);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(new ApiResponse<>(50001, "服务器内部错误", null));
    }
}
