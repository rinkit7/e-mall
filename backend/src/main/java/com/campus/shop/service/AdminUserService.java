package com.campus.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.campus.shop.common.BizException;
import com.campus.shop.common.ErrorCode;
import com.campus.shop.common.PageResult;
import com.campus.shop.dto.Dtos;
import com.campus.shop.entity.User;
import com.campus.shop.mapper.UserMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AdminUserService {

    private final UserMapper userMapper;

    public PageResult<Dtos.AdminUserVO> page(int page, int pageSize, String keyword, String status) {
        int current = Math.max(page, 1);
        int size = Math.min(Math.max(pageSize, 1), 50);
        LambdaQueryWrapper<User> wrapper = new LambdaQueryWrapper<User>().eq(User::getRole, "USER");
        if (StringUtils.hasText(status)) {
            wrapper.eq(User::getStatus, status);
        }
        if (StringUtils.hasText(keyword)) {
            String kw = keyword.trim();
            wrapper.and(w -> w.like(User::getStudentNo, kw)
                    .or()
                    .like(User::getNickname, kw)
                    .or()
                    .like(User::getPhone, kw));
        }
        wrapper.orderByDesc(User::getCreatedAt);
        Page<User> result = userMapper.selectPage(new Page<>(current, size), wrapper);
        List<Dtos.AdminUserVO> list = result.getRecords().stream().map(this::toVO).toList();
        return PageResult.of(list, result.getTotal(), current, size);
    }

    public void updateStatus(Long id, String status) {
        User user = userMapper.selectById(id);
        if (user == null || !"USER".equals(user.getRole())) {
            throw new BizException(ErrorCode.NOT_FOUND, "用户不存在");
        }
        if (!"ACTIVE".equals(status) && !"DISABLED".equals(status)) {
            throw new BizException(ErrorCode.PARAM_INVALID, "状态只能是 ACTIVE/DISABLED");
        }
        userMapper.update(null, new LambdaUpdateWrapper<User>()
                .eq(User::getId, id)
                .eq(User::getRole, "USER")
                .set(User::getStatus, status));
    }

    private Dtos.AdminUserVO toVO(User user) {
        Dtos.AdminUserVO vo = new Dtos.AdminUserVO();
        vo.setId(user.getId());
        vo.setStudentNo(user.getStudentNo());
        vo.setNickname(user.getNickname());
        vo.setPhone(user.getPhone());
        vo.setGender(user.getGender());
        vo.setIsVerified(user.getIsVerified());
        vo.setPoints(user.getPoints());
        vo.setStatus(user.getStatus());
        vo.setCreatedAt(user.getCreatedAt());
        return vo;
    }
}
