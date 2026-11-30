<script setup>
import PagePlaceholder from '@/components/PagePlaceholder.vue'
</script>

<template>
  <PagePlaceholder
    title="我的订单"
    stage="阶段 3"
    note="按状态筛选 + 分页，响应结构 { list, total, page, page_size }。状态：待支付 / 待发货 / 待收货 / 已完成 / 已取消。"
  />
</template>
