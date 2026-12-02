package com.emall.platform;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.EnableScheduling;

@Configuration(proxyBeanMethods = false)
@Profile("mysql")
@EnableScheduling
@ComponentScan("com.campus.shop")
@MapperScan("com.campus.shop.mapper")
public class ShopPlatformConfiguration {
}
