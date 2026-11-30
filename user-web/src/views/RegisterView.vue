<script setup>
import PagePlaceholder from '@/components/PagePlaceholder.vue'
</script>

<template>
  <PagePlaceholder
    title="注册"
    stage="阶段 2"
    note="学号、手机号、验证码、密码。开发环境验证码固定 123456。接口：POST /auth/sms-code、POST /auth/register"
  />
</template>
