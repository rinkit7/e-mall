package com.campus.shop.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.campus.shop.entity.Product;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

public interface ProductMapper extends BaseMapper<Product> {

    @Select("SELECT id, status, stock_quantity FROM product WHERE id = #{id} FOR UPDATE")
    Product lockStockRow(@Param("id") Long id);

    @Update("UPDATE product SET stock_quantity = stock_quantity - #{quantity}, updated_at = NOW() " +
            "WHERE id = #{id} AND status = 'ON_SALE' AND stock_quantity >= #{quantity}")
    int deductStock(@Param("id") Long id, @Param("quantity") int quantity);

    @Update("UPDATE product SET stock_quantity = stock_quantity + #{quantity}, updated_at = NOW() " +
            "WHERE id = #{id}")
    int releaseStock(@Param("id") Long id, @Param("quantity") int quantity);

    @Update("UPDATE product SET sales_count = sales_count + #{quantity}, updated_at = NOW() " +
            "WHERE id = #{id}")
    int increaseSales(@Param("id") Long id, @Param("quantity") int quantity);

    @Update("UPDATE product SET stock_quantity = #{quantity}, updated_at = NOW() WHERE id = #{id}")
    int updateStock(@Param("id") Long id, @Param("quantity") int quantity);
}
