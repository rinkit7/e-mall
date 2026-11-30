package com.campus.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.campus.shop.common.BizException;
import com.campus.shop.common.ErrorCode;
import com.campus.shop.dto.Dtos;
import com.campus.shop.entity.Category;
import com.campus.shop.entity.Product;
import com.campus.shop.mapper.CategoryMapper;
import com.campus.shop.mapper.ProductMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class CategoryService {

    private final CategoryMapper categoryMapper;
    private final ProductMapper productMapper;

    public List<Dtos.CategoryVO> tree(boolean onlyEnabled) {
        List<Category> all = categoryMapper.selectList(new LambdaQueryWrapper<Category>()
                .orderByAsc(Category::getSort)
                .orderByAsc(Category::getId));
        Map<Long, Dtos.CategoryVO> map = new LinkedHashMap<>();
        for (Category category : all) {
            if (onlyEnabled && !Integer.valueOf(1).equals(category.getStatus())) {
                continue;
            }
            map.put(category.getId(), toVO(category));
        }

        List<Dtos.CategoryVO> roots = new ArrayList<>();
        for (Dtos.CategoryVO vo : map.values()) {
            Long parentId = vo.getParentId();
            if (parentId == null || parentId == 0L) {
                roots.add(vo);
                continue;
            }
            Dtos.CategoryVO parent = map.get(parentId);
            if (parent != null) {
                parent.getChildren().add(vo);
            }
        }
        return roots;
    }

    public Long create(Dtos.CategorySaveRequest request) {
        validateParent(request.getParentId(), null);
        Category category = new Category();
        category.setParentId(request.getParentId());
        category.setName(request.getName().trim());
        category.setIconUrl(request.getIconUrl());
        category.setSort(request.getSort() == null ? 0 : request.getSort());
        category.setStatus(request.getStatus() == null ? 1 : request.getStatus());
        categoryMapper.insert(category);
        return category.getId();
    }

    public void update(Long id, Dtos.CategorySaveRequest request) {
        Category category = categoryMapper.selectById(id);
        if (category == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "分类不存在");
        }
        validateParent(request.getParentId(), id);
        category.setParentId(request.getParentId());
        category.setName(request.getName().trim());
        category.setIconUrl(request.getIconUrl());
        if (request.getSort() != null) {
            category.setSort(request.getSort());
        }
        if (request.getStatus() != null) {
            category.setStatus(request.getStatus());
        }
        categoryMapper.updateById(category);
    }

    public void delete(Long id) {
        Category category = categoryMapper.selectById(id);
        if (category == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "分类不存在");
        }
        Long childCount = categoryMapper.selectCount(new LambdaQueryWrapper<Category>()
                .eq(Category::getParentId, id));
        if (childCount != null && childCount > 0) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "请先删除子分类");
        }
        Long productCount = productMapper.selectCount(new LambdaQueryWrapper<Product>()
                .eq(Product::getCategoryId, id));
        if (productCount != null && productCount > 0) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "分类下还有商品，不能删除");
        }
        categoryMapper.deleteById(id);
    }

    public Set<Long> descendantIds(Long categoryId) {
        Set<Long> result = new HashSet<>();
        if (categoryId == null) {
            return result;
        }
        List<Category> all = categoryMapper.selectList(null);
        Map<Long, List<Long>> childrenMap = new HashMap<>();
        for (Category category : all) {
            childrenMap.computeIfAbsent(category.getParentId(), k -> new ArrayList<>()).add(category.getId());
        }
        Deque<Long> queue = new ArrayDeque<>();
        queue.add(categoryId);
        while (!queue.isEmpty()) {
            Long current = queue.poll();
            if (!result.add(current)) {
                continue;
            }
            List<Long> children = childrenMap.get(current);
            if (children != null) {
                queue.addAll(children);
            }
        }
        return result;
    }

    public boolean exists(Long id) {
        return id != null && categoryMapper.selectById(id) != null;
    }

    private void validateParent(Long parentId, Long selfId) {
        if (parentId == null || parentId == 0L) {
            return;
        }
        if (parentId.equals(selfId)) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "父分类不能是自己");
        }
        Category parent = categoryMapper.selectById(parentId);
        if (parent == null) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "父分类不存在");
        }
        if (selfId != null && descendantIds(selfId).contains(parentId)) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "不能把分类移动到自己的子分类下");
        }
    }

    private Dtos.CategoryVO toVO(Category category) {
        Dtos.CategoryVO vo = new Dtos.CategoryVO();
        vo.setId(category.getId());
        vo.setName(category.getName());
        vo.setParentId(category.getParentId());
        vo.setIconUrl(category.getIconUrl());
        vo.setSort(category.getSort());
        vo.setStatus(category.getStatus());
        return vo;
    }
}
