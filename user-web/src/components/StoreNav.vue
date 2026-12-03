<script setup>
import ShopIcon from './ShopIcon.vue'
</script>

<template>
  <header class="masthead">
    <nav class="masthead__inner" aria-label="商城导航">
      <RouterLink to="/" class="brand">
        <span class="brand__dots" aria-hidden="true">
          <i style="background: #4285f4" />
          <i style="background: #ea4335" />
          <i style="background: #fbbc05" />
          <i style="background: #34a853" />
        </span>
        <span class="brand__name">校园商店</span>
      </RouterLink>

      <div class="nav-primary">
        <RouterLink to="/" class="nav-link">首页</RouterLink>
        <RouterLink to="/category" class="nav-link">商品分类</RouterLink>
        <RouterLink to="/search" class="nav-link">
          <ShopIcon name="search" :size="15" />搜索
        </RouterLink>
      </div>

      <div class="account-links">
        <RouterLink to="/messages" class="nav-icon-link">
          <ShopIcon name="message" :size="16" />
          <span>消息</span>
        </RouterLink>
        <RouterLink to="/profile" class="nav-icon-link">
          <ShopIcon name="user" :size="16" />
          <span>我的</span>
        </RouterLink>
        <RouterLink to="/cart" class="cart-pill">
          <ShopIcon name="cart" :size="16" />
          <span>购物车</span>
        </RouterLink>
      </div>
    </nav>
  </header>
</template>

<style scoped>
.masthead {
  position: sticky;
  top: 0;
  z-index: 40;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--color-border-subtle);
}

.masthead__inner {
  max-width: 1280px;
  margin: 0 auto;
  padding: 0 28px;
  height: 60px;
  display: flex;
  align-items: center;
  gap: 28px;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
  flex: none;
}

.brand__dots {
  display: grid;
  grid-template-columns: repeat(2, 7px);
  gap: 3px;
}

.brand__dots i {
  display: block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.brand__name {
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text);
  letter-spacing: 0.01em;
}

.nav-primary {
  display: flex;
  align-items: center;
  gap: 6px;
}

.nav-link,
.nav-icon-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border-radius: 999px;
  color: var(--color-text-secondary);
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  transition: background-color 0.16s ease, color 0.16s ease;
}

.nav-link:hover,
.nav-icon-link:hover {
  background: var(--color-surface-hover);
  color: var(--color-text);
}

.nav-link.router-link-exact-active,
.nav-icon-link.router-link-exact-active {
  background: var(--color-tint);
  color: var(--color-primary);
  font-weight: 600;
}

.account-links {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 6px;
}

.cart-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: 6px;
  padding: 8px 16px;
  border-radius: 999px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text);
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}

.cart-pill:hover {
  background: var(--color-tint);
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.cart-pill.router-link-exact-active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #fff;
}

@media (max-width: 720px) {
  .masthead__inner {
    padding: 0 14px;
    gap: 10px;
  }

  .nav-link,
  .nav-icon-link {
    padding: 6px 10px;
  }

  .nav-icon-link span {
    display: none;
  }
}
</style>
