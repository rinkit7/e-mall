<script setup>
import PagePlaceholder from '@/components/PagePlaceholder.vue'
</script>

<template>
  <PagePlaceholder
    title="登录"
    stage="阶段 2"
    note="学号 + 密码登录。接口：POST /auth/login，成功返回 token 与 expires_in（7 天）。登录失败为 40002，不会触发全局 401 登出。"
  />
</template>
