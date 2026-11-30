<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import CoverThumb from './CoverThumb.vue'
import { formatCent, isSoldOut, PRODUCT_STATUS } from '@/config/api'

const props = defineProps({
  product: { type: Object, required: true }
})

const router = useRouter()

const offSale = computed(() => props.product.status === PRODUCT_STATUS.OFF_SALE)
const soldOut = computed(() => isSoldOut(props.product))

function open() {
  router.push(`/product/${props.product.id}`)
}
</script>

<template>
  <button class="card" type="button" @click="open">
    <CoverThumb :url="product.cover_url" :size="72" />
    <div class="card__body">
      <div class="card__name">{{ product.name }}</div>
      <div class="card__meta">
        <span class="card__price">¥{{ formatCent(product.price_cent) }}</span>
        <span class="card__stock">库存 {{ product.stock_quantity }}</span>
      </div>
      <div class="card__tags">
        <!-- 售罄看库存，不是新增 SOLD_OUT 状态（朱的口径） -->
        <span v-if="offSale" class="tag tag--off">已下架</span>
        <span v-else-if="soldOut" class="tag tag--sold">已售罄</span>
        <span v-else class="tag tag--on">在售</span>
      </div>
    </div>
  </button>
</template>

<style scoped>
.card {
  display: flex;
  gap: 12px;
  width: 100%;
  padding: 12px;
  border: 0;
  border-bottom: 1px solid #ebedf0;
  background: #fff;
  text-align: left;
  cursor: pointer;
}

.card__body {
  flex: 1;
  min-width: 0;
}

.card__name {
  font-size: 14px;
  font-weight: 500;
  color: #323233;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card__meta {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-top: 6px;
}

.card__price {
  color: #ee0a24;
  font-size: 15px;
  font-weight: 600;
}

.card__stock {
  font-size: 12px;
  color: #969799;
}

.card__tags {
  margin-top: 6px;
}

.tag {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
}

.tag--on {
  background: #e8f7ef;
  color: #07c160;
}

.tag--off {
  background: #f2f3f5;
  color: #969799;
}

.tag--sold {
  background: #fff1e8;
  color: #ff976a;
}
</style>
