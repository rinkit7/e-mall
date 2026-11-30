package com.campus.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.campus.shop.common.BizException;
import com.campus.shop.common.ErrorCode;
import com.campus.shop.dto.Dtos;
import com.campus.shop.entity.UserAddress;
import com.campus.shop.mapper.UserAddressMapper;
import com.campus.shop.mapper.UserMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AddressServiceImpl implements AddressService {

    private static final int MAX_ADDRESS_COUNT = 20;

    private final UserAddressMapper addressMapper;
    private final UserMapper userMapper;

    @Override
    public List<Dtos.AddressVO> list(Long userId) {
        List<UserAddress> addresses = addressMapper.selectList(new LambdaQueryWrapper<UserAddress>()
                .eq(UserAddress::getUserId, userId)
                .orderByDesc(UserAddress::getIsDefault)
                .orderByDesc(UserAddress::getUpdatedAt));
        return addresses.stream().map(this::toVO).toList();
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public Dtos.AddressVO create(Long userId, Dtos.AddressRequest request) {
        if (userMapper.lockAccount(userId) == null) {
            throw new BizException(ErrorCode.UNAUTHORIZED, "账号不存在");
        }
        Long count = addressMapper.selectCount(new LambdaQueryWrapper<UserAddress>()
                .eq(UserAddress::getUserId, userId));
        long current = count == null ? 0 : count;
        if (current >= MAX_ADDRESS_COUNT) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "最多保存 20 个收货地址");
        }
        boolean makeDefault = current == 0 || Boolean.TRUE.equals(request.getIsDefault());
        if (makeDefault) {
            clearDefault(userId);
        }
        UserAddress address = new UserAddress();
        copy(request, address);
        address.setUserId(userId);
        address.setIsDefault(makeDefault);
        addressMapper.insert(address);
        return toVO(address);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public Dtos.AddressVO update(Long userId, Long id, Dtos.AddressRequest request) {
        if (userMapper.lockAccount(userId) == null) {
            throw new BizException(ErrorCode.UNAUTHORIZED, "账号不存在");
        }
        UserAddress address = findOwned(userId, id);
        if (address == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "地址不存在");
        }
        copy(request, address);
        if (Boolean.TRUE.equals(request.getIsDefault())) {
            clearDefault(userId);
            address.setIsDefault(true);
        }
        addressMapper.update(null, new LambdaUpdateWrapper<UserAddress>()
                .eq(UserAddress::getId, id)
                .eq(UserAddress::getUserId, userId)
                .set(UserAddress::getReceiverName, address.getReceiverName())
                .set(UserAddress::getReceiverPhone, address.getReceiverPhone())
                .set(UserAddress::getCampus, address.getCampus())
                .set(UserAddress::getBuilding, address.getBuilding())
                .set(UserAddress::getRoom, address.getRoom())
                .set(UserAddress::getDetail, address.getDetail())
                .set(UserAddress::getAddressLine, address.getAddressLine())
                .set(UserAddress::getIsDefault, address.getIsDefault())
                .set(UserAddress::getUpdatedAt, LocalDateTime.now(ZoneOffset.ofHours(8)).withNano(0)));
        return toVO(findOwned(userId, id));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void delete(Long userId, Long id) {
        if (userMapper.lockAccount(userId) == null) {
            throw new BizException(ErrorCode.UNAUTHORIZED, "账号不存在");
        }
        UserAddress address = findOwned(userId, id);
        if (address == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "地址不存在");
        }
        boolean wasDefault = Boolean.TRUE.equals(address.getIsDefault());
        addressMapper.deleteById(id);
        if (wasDefault) {
            UserAddress next = addressMapper.selectOne(new LambdaQueryWrapper<UserAddress>()
                    .eq(UserAddress::getUserId, userId)
                    .orderByDesc(UserAddress::getUpdatedAt)
                    .last("LIMIT 1"));
            if (next != null) {
                next.setIsDefault(true);
                addressMapper.updateById(next);
            }
        }
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public Dtos.AddressVO setDefault(Long userId, Long id) {
        if (userMapper.lockAccount(userId) == null) {
            throw new BizException(ErrorCode.UNAUTHORIZED, "账号不存在");
        }
        UserAddress address = findOwned(userId, id);
        if (address == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "地址不存在");
        }
        clearDefault(userId);
        address.setIsDefault(true);
        addressMapper.updateById(address);
        return toVO(address);
    }

    @Override
    public Dtos.AddressSnapshot getForOrder(Long userId, Long addressId) {
        UserAddress address = findOwned(userId, addressId);
        if (address == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "地址不存在");
        }
        Dtos.AddressSnapshot snapshot = new Dtos.AddressSnapshot();
        snapshot.setAddressId(address.getId());
        snapshot.setReceiverName(address.getReceiverName());
        snapshot.setReceiverPhone(address.getReceiverPhone());
        snapshot.setCampus(address.getCampus());
        snapshot.setBuilding(address.getBuilding());
        snapshot.setRoom(address.getRoom());
        snapshot.setDetail(address.getDetail());
        snapshot.setFullAddress(address.getAddressLine());
        return snapshot;
    }

    private UserAddress findOwned(Long userId, Long id) {
        return addressMapper.selectOne(new LambdaQueryWrapper<UserAddress>()
                .eq(UserAddress::getId, id)
                .eq(UserAddress::getUserId, userId)
                .last("LIMIT 1"));
    }

    private void clearDefault(Long userId) {
        UserAddress update = new UserAddress();
        update.setIsDefault(false);
        addressMapper.update(update, new LambdaUpdateWrapper<UserAddress>()
                .eq(UserAddress::getUserId, userId)
                .eq(UserAddress::getIsDefault, true));
    }

    private void copy(Dtos.AddressRequest request, UserAddress address) {
        address.setReceiverName(request.getReceiverName().trim());
        address.setReceiverPhone(request.getReceiverPhone());
        address.setCampus(request.getCampus().trim());
        address.setBuilding(request.getBuilding().trim());
        address.setRoom(request.getRoom().trim());
        address.setDetail(request.getDetail());
        String addressLine = String.join(" ", address.getCampus(), address.getBuilding(), address.getRoom());
        if (StringUtils.hasText(address.getDetail())) {
            addressLine += " " + address.getDetail().trim();
        }
        address.setAddressLine(addressLine);
    }

    private Dtos.AddressVO toVO(UserAddress address) {
        Dtos.AddressVO vo = new Dtos.AddressVO();
        vo.setId(address.getId());
        vo.setAddressLine(address.getAddressLine());
        vo.setReceiverName(address.getReceiverName());
        vo.setReceiverPhone(address.getReceiverPhone());
        vo.setCampus(address.getCampus());
        vo.setBuilding(address.getBuilding());
        vo.setRoom(address.getRoom());
        vo.setDetail(address.getDetail());
        vo.setIsDefault(address.getIsDefault());
        vo.setCreatedAt(address.getCreatedAt());
        vo.setUpdatedAt(address.getUpdatedAt());
        return vo;
    }
}
