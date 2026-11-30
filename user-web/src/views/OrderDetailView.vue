<script setup>
import { useRoute } from 'vue-router'
import PagePlaceholder from '@/components/PagePlaceholder.vue'

const route = useRoute()
</script>

<template>
  <PagePlaceholder
    :title="`订单详情（id=${route.params.id}）`"
    stage="阶段 3"
    note="明细、金额、状态时间线、物流信息、确认收货、未支付取消。售后状态以标签形式附加展示，不改变订单状态。"
  />
</template>
