package com.campus.shop.service;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.campus.shop.dto.Dtos;
import com.campus.shop.entity.Product;
import com.campus.shop.mapper.CategoryMapper;
import com.campus.shop.mapper.ProductImageMapper;
import com.campus.shop.mapper.ProductMapper;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class ProductServiceImplTest {

    private ProductMapper productMapper;
    private ProductImageMapper productImageMapper;
    private CategoryMapper categoryMapper;
    private CategoryService categoryService;
    private StockService stockService;
    private ProductServiceImpl productService;

    @BeforeAll
    static void initMybatisPlusTableInfo() {
        MybatisConfiguration configuration = new MybatisConfiguration();
        TableInfoHelper.initTableInfo(new MapperBuilderAssistant(configuration, ""), Product.class);
    }

    @BeforeEach
    void setUp() {
        productMapper = mock(ProductMapper.class);
        productImageMapper = mock(ProductImageMapper.class);
        categoryMapper = mock(CategoryMapper.class);
        categoryService = mock(CategoryService.class);
        stockService = mock(StockService.class);
        productService = new ProductServiceImpl(
                productMapper,
                productImageMapper,
                categoryMapper,
                categoryService,
                stockService
        );

        Product existing = new Product();
        existing.setId(10L);
        existing.setCategoryId(2L);
        existing.setName("旧商品名");
        existing.setCoverUrl("https://img.example.com/old.png");
        existing.setPriceCent(1000);
        existing.setStockQuantity(7);
        existing.setStatus("ON_SALE");

        when(productMapper.selectById(10L)).thenReturn(existing);
        when(categoryService.exists(2L)).thenReturn(true);
    }

    @Test
    void updateOmitsCoverUrlAndImagesPreservesExistingCoverAndGallery() {
        Dtos.ProductSaveRequest request = baseRequest();
        request.setCoverUrl(null);
        request.setImages(null);

        productService.update(10L, request);

        LambdaUpdateWrapper<Product> wrapper = captureUpdateWrapper();
        assertThat(wrapper.getSqlSet()).doesNotContain("cover_url");
        assertThat(wrapper.getSqlSet()).doesNotContain("status");
        verify(productImageMapper, never()).delete(any());
        verifyNoInteractions(stockService);
    }

    @Test
    void updateWithEmptyCoverUrlExplicitlyClearsCoverWhilePreservingGallery() {
        Dtos.ProductSaveRequest request = baseRequest();
        request.setCoverUrl("");
        request.setImages(null);

        productService.update(10L, request);

        LambdaUpdateWrapper<Product> wrapper = captureUpdateWrapper();
        assertThat(wrapper.getSqlSet()).contains("cover_url=");
        assertThat(wrapper.getParamNameValuePairs().values()).contains((Object) null);
        verify(productImageMapper, never()).delete(any());
    }

    @Test
    void updateWithNewCoverUrlUpdatesCoverWhilePreservingGallery() {
        Dtos.ProductSaveRequest request = baseRequest();
        request.setCoverUrl("  https://img.example.com/new.png  ");
        request.setImages(null);

        productService.update(10L, request);

        LambdaUpdateWrapper<Product> wrapper = captureUpdateWrapper();
        assertThat(wrapper.getSqlSet()).contains("cover_url=");
        assertThat(wrapper.getParamNameValuePairs().values()).contains("https://img.example.com/new.png");
        verify(productImageMapper, never()).delete(any());
    }

    private Dtos.ProductSaveRequest baseRequest() {
        Dtos.ProductSaveRequest request = new Dtos.ProductSaveRequest();
        request.setName("新商品名");
        request.setCategoryId(2L);
        request.setPriceCent(1200);
        request.setOriginalPriceCent(1500);
        request.setDescription("商品描述");
        return request;
    }

    @SuppressWarnings("unchecked")
    private LambdaUpdateWrapper<Product> captureUpdateWrapper() {
        ArgumentCaptor<LambdaUpdateWrapper<Product>> captor = ArgumentCaptor.forClass(LambdaUpdateWrapper.class);
        verify(productMapper).update(isNull(), captor.capture());
        return captor.getValue();
    }
}
