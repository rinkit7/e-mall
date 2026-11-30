package com.campus.shop;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
@MapperScan("com.campus.shop.mapper")
public class CampusShopApplication {

    public static void main(String[] args) {
        SpringApplication.run(CampusShopApplication.class, args);
    }
}