<script setup>
import { useRoute } from 'vue-router'
import PagePlaceholder from '@/components/PagePlaceholder.vue'

const route = useRoute()
</script>

<template>
  <PagePlaceholder
    :title="`商品详情（id=${route.params.id}）`"
    stage="阶段 2"
    note="价格按分展示（formatCent）、库存 stock_quantity、上下架 status；售罄看库存为 0，不新增 SOLD_OUT 状态。接口：GET /products/{id}"
  />
</template>
