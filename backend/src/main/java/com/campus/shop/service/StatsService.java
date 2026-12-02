package com.campus.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.campus.shop.dto.Dtos;
import com.campus.shop.entity.Category;
import com.campus.shop.entity.Product;
import com.campus.shop.entity.SalesOrder;
import com.campus.shop.entity.User;
import com.campus.shop.mapper.CategoryMapper;
import com.campus.shop.mapper.ProductMapper;
import com.campus.shop.mapper.SalesOrderMapper;
import com.campus.shop.mapper.UserAddressMapper;
import com.campus.shop.mapper.UserMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class StatsService {

    private static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Shanghai");

    private final UserMapper userMapper;
    private final ProductMapper productMapper;
    private final CategoryMapper categoryMapper;
    private final UserAddressMapper addressMapper;
    private final SysConfigService sysConfigService;
    private final SalesOrderMapper orderMapper;

    @Transactional(readOnly = true)
    public Dtos.OverviewVO overview() {
        Dtos.OverviewVO vo = new Dtos.OverviewVO();
        vo.setUserCount(count(userMapper.selectCount(new LambdaQueryWrapper<User>().eq(User::getRole, "USER"))));
        LocalDateTime todayStart = LocalDate.now(BUSINESS_ZONE).atStartOfDay();
        LocalDateTime tomorrowStart = todayStart.plusDays(1);
        vo.setTodayNewUserCount(count(userMapper.selectCount(new LambdaQueryWrapper<User>()
                .eq(User::getRole, "USER").ge(User::getCreatedAt, todayStart).lt(User::getCreatedAt, tomorrowStart))));
        vo.setProductCount(count(productMapper.selectCount(null)));
        vo.setOnSaleCount(count(productMapper.selectCount(new LambdaQueryWrapper<Product>()
                .eq(Product::getStatus, "ON_SALE"))));
        vo.setOffSaleCount(count(productMapper.selectCount(new LambdaQueryWrapper<Product>()
                .eq(Product::getStatus, "OFF_SALE"))));
        int threshold = sysConfigService.getInt("low_stock_threshold", 10);
        vo.setLowStockCount(count(productMapper.selectCount(new LambdaQueryWrapper<Product>()
                .eq(Product::getStatus, "ON_SALE")
                .le(Product::getStockQuantity, threshold))));
        vo.setCategoryCount(count(categoryMapper.selectCount(null)));
        vo.setAddressCount(count(addressMapper.selectCount(null)));
        vo.setTodaySalesAmountCent(orderMapper.sumPaidAmountCent(todayStart, tomorrowStart));
        vo.setTodayOrderCount(count(orderMapper.selectCount(new LambdaQueryWrapper<SalesOrder>()
                .ge(SalesOrder::getCreatedAt, todayStart)
                .lt(SalesOrder::getCreatedAt, tomorrowStart))));
        return vo;
    }

    public List<Dtos.CategoryStatVO> categoryStats() {
        List<Category> categories = categoryMapper.selectList(new LambdaQueryWrapper<Category>()
                .orderByAsc(Category::getSort)
                .orderByAsc(Category::getId));
        List<Product> products = productMapper.selectList(new LambdaQueryWrapper<Product>()
                .eq(Product::getStatus, "ON_SALE"));
        Map<Long, Long> countMap = new HashMap<>();
        for (Product product : products) {
            countMap.merge(product.getCategoryId(), 1L, Long::sum);
        }
        List<Dtos.CategoryStatVO> list = new ArrayList<>();
        for (Category category : categories) {
            Dtos.CategoryStatVO vo = new Dtos.CategoryStatVO();
            vo.setCategoryId(category.getId());
            vo.setCategoryName(category.getName());
            vo.setProductCount(countMap.getOrDefault(category.getId(), 0L));
            list.add(vo);
        }
        return list;
    }

    private long count(Long value) {
        return value == null ? 0 : value;
    }
}
