<script setup>
import PagePlaceholder from '@/components/PagePlaceholder.vue'
</script>

<template>
  <PagePlaceholder
    title="结算"
    stage="阶段 3"
    note="选择收货地址 + 确认明细。前端只提交选中的购物车条目 ID 与 address_id，应付金额由后端计算并返回，单位分。"
  />
</template>
