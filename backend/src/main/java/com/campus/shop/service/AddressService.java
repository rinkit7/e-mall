package com.campus.shop.service;

import com.campus.shop.dto.Dtos;

import java.util.List;

public interface AddressService {

    List<Dtos.AddressVO> list(Long userId);

    Dtos.AddressVO create(Long userId, Dtos.AddressRequest request);

    Dtos.AddressVO update(Long userId, Long id, Dtos.AddressRequest request);

    void delete(Long userId, Long id);

    Dtos.AddressVO setDefault(Long userId, Long id);

    Dtos.AddressSnapshot getForOrder(Long userId, Long addressId);
}
