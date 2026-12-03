<script setup>
import { computed } from 'vue'
import CoverThumb from './CoverThumb.vue'
import AddToCartButton from './AddToCartButton.vue'
import { formatCent, hasOriginalPrice } from '@/config/api'

const props = defineProps({
  product: { type: Object, required: true },
  reason: { type: String, default: '' }
})

const discountPercent = computed(() => {
  if (!hasOriginalPrice(props.product)) return 0
  return Math.round((1 - props.product.price_cent / props.product.original_price_cent) * 100)
})
</script>

<template>
  <article class="card">
    <RouterLink class="card__media" :to="`/product/${product.id}`">
      <div class="card__image">
        <CoverThumb :url="product.cover_url" fluid />
      </div>
      <span v-if="reason" class="card__reason">{{ reason }}</span>
      <span v-else-if="discountPercent >= 10" class="card__badge">立省 {{ discountPercent }}%</span>
    </RouterLink>

    <div class="card__content">
      <RouterLink class="card__title-link" :to="`/product/${product.id}`">
        <h3 class="card__name">{{ product.name }}</h3>
      </RouterLink>

      <div class="card__meta">
        <span>库存 {{ product.stock_quantity }}</span>
        <span v-if="product.sales_count"> · 已售 {{ product.sales_count }}</span>
      </div>

      <div class="card__footer">
        <div class="card__prices">
          <strong class="card__price">¥{{ formatCent(product.price_cent) }}</strong>
          <del v-if="hasOriginalPrice(product)" class="card__origin">¥{{ formatCent(product.original_price_cent) }}</del>
        </div>
        <AddToCartButton :product="product" />
      </div>
    </div>
  </article>
</template>

<style scoped>
.card {
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.card__media {
  position: relative;
  display: block;
  padding: 14px;
  border-radius: 24px;
  background: var(--color-surface);
  transition: background-color 0.2s ease, box-shadow 0.25s ease, transform 0.25s ease;
}

.card:hover .card__media {
  background: var(--color-surface-hover);
  box-shadow: 0 8px 24px rgba(60, 64, 67, 0.09);
  transform: translateY(-2px);
}

@media (prefers-reduced-motion: reduce) {
  .card__media,
  .card:hover .card__media,
  .card__image :deep(.cover__img) {
    transition: none;
    transform: none;
  }
}

.card__image {
  aspect-ratio: 4 / 3;
  border-radius: 16px;
  overflow: hidden;
  background: #fff;
}

.card__image :deep(.cover__img) {
  transition: transform 0.35s ease;
}

.card:hover .card__image :deep(.cover__img) {
  transform: scale(1.04);
}

.card__reason,
.card__badge {
  position: absolute;
  top: 22px;
  left: 22px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(6px);
  font-size: 11px;
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(32, 33, 36, 0.08);
}

.card__reason {
  color: var(--color-primary);
}

.card__badge {
  color: var(--color-success);
}

.card__content {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 14px 4px 2px;
}

.card__name {
  margin: 0;
  color: var(--color-text);
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  transition: color 0.16s ease;
}

.card__title-link:hover .card__name {
  color: var(--color-primary);
}

.card__meta {
  margin-top: 4px;
  color: var(--color-text-secondary);
  font-size: 12px;
}

.card__footer {
  margin-top: auto;
  padding-top: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.card__prices {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
}

.card__price {
  font-size: 17px;
  font-weight: 600;
  color: var(--color-text);
}

.card__origin {
  color: var(--color-text-muted);
  font-size: 12px;
}
</style>
