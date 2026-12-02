package com.campus.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.campus.shop.common.BizException;
import com.campus.shop.common.ErrorCode;
import com.campus.shop.common.PageResult;
import com.campus.shop.dto.Dtos;
import com.campus.shop.entity.Category;
import com.campus.shop.entity.Product;
import com.campus.shop.entity.ProductImage;
import com.campus.shop.mapper.CategoryMapper;
import com.campus.shop.mapper.ProductImageMapper;
import com.campus.shop.mapper.ProductMapper;
import lombok.RequiredArgsConstructor;
import org.jsoup.Jsoup;
import org.jsoup.safety.Safelist;
import org.springframework.stereotype.Service;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class ProductServiceImpl implements ProductService {

    private final ProductMapper productMapper;
    private final ProductImageMapper productImageMapper;
    private final CategoryMapper categoryMapper;
    private final CategoryService categoryService;
    private final StockService stockService;

    @Override
    public PageResult<Dtos.ProductListVO> page(int page, int pageSize, Long categoryId, String keyword, String sort) {
        int current = normalizePage(page);
        int size = normalizeSize(pageSize);
        Set<Long> categoryIds = categoryId == null ? null : categoryService.descendantIds(categoryId);
        if (categoryIds != null && categoryIds.isEmpty()) {
            return PageResult.empty(current, size);
        }
        LambdaQueryWrapper<Product> wrapper = new LambdaQueryWrapper<Product>()
                .eq(Product::getStatus, "ON_SALE");
        applyFilters(wrapper, categoryIds, keyword);
        applySort(wrapper, sort);
        Page<Product> result = productMapper.selectPage(new Page<>(current, size), wrapper);
        List<Dtos.ProductListVO> list = result.getRecords().stream().map(this::toListVO).toList();
        return PageResult.of(list, result.getTotal(), current, size);
    }

    @Override
    public Dtos.ProductDetailVO detail(Long id) {
        Product product = productMapper.selectById(id);
        if (product == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "商品不存在");
        }
        Dtos.ProductDetailVO vo = new Dtos.ProductDetailVO();
        vo.setId(product.getId());
        vo.setName(product.getName());
        vo.setCategoryId(product.getCategoryId());
        Category category = categoryMapper.selectById(product.getCategoryId());
        vo.setCategoryName(category == null ? null : category.getName());
        vo.setCoverUrl(product.getCoverUrl());
        List<ProductImage> images = productImageMapper.selectList(new LambdaQueryWrapper<ProductImage>()
                .eq(ProductImage::getProductId, id)
                .orderByAsc(ProductImage::getSort)
                .orderByAsc(ProductImage::getId));
        for (ProductImage image : images) {
            vo.getImages().add(image.getUrl());
        }
        if (vo.getImages().isEmpty() && StringUtils.hasText(product.getCoverUrl())) {
            vo.getImages().add(product.getCoverUrl());
        }
        vo.setPriceCent(product.getPriceCent());
        vo.setOriginalPriceCent(product.getOriginalPriceCent());
        vo.setStockQuantity(product.getStockQuantity());
        vo.setSalesCount(product.getSalesCount());
        vo.setStatus(product.getStatus());
        vo.setDescription(sanitizeDescription(product.getDescription()));
        return vo;
    }

    @Override
    public PageResult<Dtos.ProductListVO> adminPage(int page, int pageSize, Long categoryId, String keyword, String status) {
        int current = normalizePage(page);
        int size = normalizeSize(pageSize);
        Set<Long> categoryIds = categoryId == null ? null : categoryService.descendantIds(categoryId);
        if (categoryIds != null && categoryIds.isEmpty()) {
            return PageResult.empty(current, size);
        }
        LambdaQueryWrapper<Product> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(status)) {
            wrapper.eq(Product::getStatus, status);
        }
        applyFilters(wrapper, categoryIds, keyword);
        wrapper.orderByDesc(Product::getCreatedAt).orderByDesc(Product::getId);
        Page<Product> result = productMapper.selectPage(new Page<>(current, size), wrapper);
        List<Dtos.ProductListVO> list = result.getRecords().stream().map(this::toListVO).toList();
        return PageResult.of(list, result.getTotal(), current, size);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public Long create(Dtos.ProductSaveRequest request) {
        if (!categoryService.exists(request.getCategoryId())) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "分类不存在");
        }
        Product product = new Product();
        product.setName(request.getName().trim());
        product.setCategoryId(request.getCategoryId());
        product.setCoverUrl(resolveCover(request));
        product.setPriceCent(request.getPriceCent());
        product.setOriginalPriceCent(request.getOriginalPriceCent());
        product.setStockQuantity(request.getStockQuantity() == null ? 0 : request.getStockQuantity());
        product.setSalesCount(0);
        product.setStatus(StringUtils.hasText(request.getStatus()) ? request.getStatus() : "ON_SALE");
        product.setDescription(sanitizeDescription(request.getDescription()));
        productMapper.insert(product);
        replaceImages(product.getId(), request.getImages());
        return product.getId();
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void update(Long id, Dtos.ProductSaveRequest request) {
        Product product = productMapper.selectById(id);
        if (product == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "商品不存在");
        }
        if (!categoryService.exists(request.getCategoryId())) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "分类不存在");
        }
        var update = new LambdaUpdateWrapper<Product>()
                .eq(Product::getId, id)
                .set(Product::getName, request.getName().trim())
                .set(Product::getCategoryId, request.getCategoryId())
                .set(Product::getPriceCent, request.getPriceCent())
                .set(Product::getOriginalPriceCent, request.getOriginalPriceCent())
                .set(Product::getDescription, sanitizeDescription(request.getDescription()));
        if (request.getCoverUrl() != null || request.getImages() != null) {
            update.set(Product::getCoverUrl, resolveCover(request));
        }
        if (StringUtils.hasText(request.getStatus())) {
            update.set(Product::getStatus, request.getStatus());
        }
        productMapper.update(null, update);
        replaceImages(id, request.getImages());
        if (request.getStockQuantity() != null) {
            stockService.adjust(id, request.getStockQuantity());
        }
    }

    @Override
    public void updateStatus(Long id, String status) {
        Product product = productMapper.selectById(id);
        if (product == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "商品不存在");
        }
        if (!"ON_SALE".equals(status) && !"OFF_SALE".equals(status)) {
            throw new BizException(ErrorCode.PARAM_INVALID, "状态只能是 ON_SALE/OFF_SALE");
        }
        productMapper.update(null, new LambdaUpdateWrapper<Product>()
                .eq(Product::getId, id)
                .set(Product::getStatus, status));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void delete(Long id) {
        Product product = productMapper.lockStockRow(id);
        if (product == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "商品不存在");
        }
        if ("ON_SALE".equals(product.getStatus())) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "请先下架商品再删除");
        }
        productImageMapper.delete(new LambdaQueryWrapper<ProductImage>()
                .eq(ProductImage::getProductId, id));
        try {
            productMapper.deleteById(id);
        } catch (DataIntegrityViolationException e) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "商品已被订单或购物车引用，请保留下架状态");
        }
    }

    @Override
    public List<Dtos.ProductListVO> lowStock(int threshold) {
        int max = Math.max(threshold, 0);
        List<Product> products = productMapper.selectList(new LambdaQueryWrapper<Product>()
                .eq(Product::getStatus, "ON_SALE")
                .le(Product::getStockQuantity, max)
                .orderByAsc(Product::getStockQuantity)
                .last("LIMIT 100"));
        return products.stream().map(this::toListVO).toList();
    }

    @Override
    public Dtos.ProductSnapshot getForOrder(Long productId) {
        Product product = productMapper.selectById(productId);
        if (product == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "商品不存在");
        }
        if ("OFF_SALE".equals(product.getStatus())) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "商品已下架：" + product.getName());
        }
        return toSnapshot(product);
    }

    @Override
    public List<Dtos.ProductSnapshot> listForCart(Collection<Long> productIds) {
        if (productIds == null || productIds.isEmpty()) {
            return List.of();
        }
        List<Product> products = productMapper.selectByIds(productIds);
        return products.stream().map(this::toSnapshot).toList();
    }

    private void applyFilters(LambdaQueryWrapper<Product> wrapper, Set<Long> categoryIds, String keyword) {
        if (categoryIds != null && !categoryIds.isEmpty()) {
            wrapper.in(Product::getCategoryId, categoryIds);
        }
        if (StringUtils.hasText(keyword)) {
            wrapper.like(Product::getName, keyword.trim());
        }
    }

    private void applySort(LambdaQueryWrapper<Product> wrapper, String sort) {
        String value = StringUtils.hasText(sort) ? sort : "default";
        switch (value) {
            case "sales_desc" -> wrapper.orderByDesc(Product::getSalesCount).orderByDesc(Product::getId);
            case "price_asc" -> wrapper.orderByAsc(Product::getPriceCent).orderByDesc(Product::getId);
            case "price_desc" -> wrapper.orderByDesc(Product::getPriceCent).orderByDesc(Product::getId);
            case "newest" -> wrapper.orderByDesc(Product::getCreatedAt).orderByDesc(Product::getId);
            default -> wrapper.orderByDesc(Product::getSalesCount).orderByDesc(Product::getCreatedAt);
        }
    }

    private void replaceImages(Long productId, List<String> images) {
        if (images == null) {
            return;
        }
        productImageMapper.delete(new LambdaQueryWrapper<ProductImage>()
                .eq(ProductImage::getProductId, productId));
        int sort = 0;
        for (String url : images) {
            if (!StringUtils.hasText(url)) {
                continue;
            }
            ProductImage image = new ProductImage();
            image.setProductId(productId);
            image.setUrl(url.trim());
            image.setSort(sort++);
            productImageMapper.insert(image);
        }
    }

    private String sanitizeDescription(String description) {
        return description == null ? null : Jsoup.clean(description, Safelist.basic());
    }

    private String resolveCover(Dtos.ProductSaveRequest request) {
        if (StringUtils.hasText(request.getCoverUrl())) {
            return request.getCoverUrl().trim();
        }
        List<String> images = request.getImages();
        if (images != null) {
            for (String url : images) {
                if (StringUtils.hasText(url)) {
                    return url.trim();
                }
            }
        }
        return null;
    }

    private Dtos.ProductListVO toListVO(Product product) {
        Dtos.ProductListVO vo = new Dtos.ProductListVO();
        vo.setId(product.getId());
        vo.setName(product.getName());
        vo.setCoverUrl(product.getCoverUrl());
        vo.setPriceCent(product.getPriceCent());
        vo.setOriginalPriceCent(product.getOriginalPriceCent());
        vo.setStockQuantity(product.getStockQuantity());
        vo.setSalesCount(product.getSalesCount());
        vo.setStatus(product.getStatus());
        vo.setCategoryId(product.getCategoryId());
        return vo;
    }

    private Dtos.ProductSnapshot toSnapshot(Product product) {
        Dtos.ProductSnapshot snapshot = new Dtos.ProductSnapshot();
        snapshot.setProductId(product.getId());
        snapshot.setName(product.getName());
        snapshot.setCoverUrl(product.getCoverUrl());
        snapshot.setPriceCent(product.getPriceCent());
        snapshot.setStatus(product.getStatus());
        snapshot.setStockQuantity(product.getStockQuantity());
        return snapshot;
    }

    private int normalizePage(int page) {
        return Math.max(page, 1);
    }

    private int normalizeSize(int pageSize) {
        return Math.min(Math.max(pageSize, 1), 50);
    }
}
