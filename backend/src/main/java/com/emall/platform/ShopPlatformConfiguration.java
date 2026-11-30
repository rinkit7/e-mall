package com.emall.platform;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

@Configuration(proxyBeanMethods = false)
@Profile("mysql")
@ComponentScan("com.campus.shop")
@MapperScan("com.campus.shop.mapper")
public class ShopPlatformConfiguration {
}
