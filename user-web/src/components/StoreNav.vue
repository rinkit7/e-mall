<script setup>
import ShopIcon from './ShopIcon.vue'
</script>

<template>
  <header class="masthead">
    <nav class="masthead__inner" aria-label="商城导航">
      <RouterLink to="/" class="brand">
        <span class="brand__mark"><ShopIcon name="bag" :size="24" /></span>校园购物
      </RouterLink>
      <RouterLink to="/" class="nav-link">首页</RouterLink>
      <RouterLink to="/category" class="nav-link">商品分类</RouterLink>
      <RouterLink to="/search" class="nav-link"><ShopIcon name="search" :size="16" />搜索</RouterLink>
      <div class="account-links">
        <RouterLink to="/messages" class="nav-link"><ShopIcon name="message" :size="16" />消息</RouterLink>
        <RouterLink to="/profile" class="nav-link"><ShopIcon name="user" :size="16" />我的</RouterLink>
        <RouterLink to="/cart" class="cart-link"><ShopIcon name="cart" :size="18" />购物车</RouterLink>
      </div>
    </nav>
  </header>
</template>

<style scoped>
.masthead { background: rgba(250,250,252,.95); border-bottom: 1px solid #e6e6eb; }
.masthead__inner { max-width: 1240px; margin: auto; padding: 0 32px; min-height: 50px; display: flex; align-items: center; gap: 32px; }
.brand, .nav-link, .cart-link, .account-links { display: inline-flex; align-items: center; gap: 7px; white-space: nowrap; }
.brand { margin-right: 14px; font-size: 16px; font-weight: 650; letter-spacing: -.04em; }
.brand__mark { display: grid; place-items: center; }
.nav-link, .cart-link { padding: 12px 0; color: #515154; font-size: 13px; }
.nav-link:hover, .cart-link:hover, .router-link-exact-active { color: #000; }
.nav-link.router-link-exact-active, .cart-link.router-link-exact-active { box-shadow: inset 0 -1px #1d1d1f; }
.account-links { margin-left: auto; gap: 27px; }
</style>
