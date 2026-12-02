<script setup>
import CoverThumb from './CoverThumb.vue'
import AddToCartButton from './AddToCartButton.vue'
import { formatCent, hasOriginalPrice } from '@/config/api'

defineProps({
  product: { type: Object, required: true },
  reason: { type: String, default: '' }
})
</script>

<template>
  <article class="card">
    <RouterLink class="card__link" :to="`/product/${product.id}`">
      <div class="card__heading">
        <span v-if="reason" class="card__reason">{{ reason }}</span>
        <div class="card__name">{{ product.name }}</div>
      </div>
      <div class="card__image"><CoverThumb :url="product.cover_url" fluid /></div>
    </RouterLink>
    <div class="card__body">
      <div class="card__prices">
        <strong class="card__price">¥{{ formatCent(product.price_cent) }}</strong>
        <del v-if="hasOriginalPrice(product)" class="card__origin">¥{{ formatCent(product.original_price_cent) }}</del>
      </div>
      <AddToCartButton :product="product" />
      <div class="card__meta">库存 {{ product.stock_quantity }}<span v-if="product.sales_count"> · 已售 {{ product.sales_count }}</span></div>
    </div>
  </article>
</template>

<style scoped>
.card { min-width: 0; display: flex; flex-direction: column; padding: 20px; background: white; border-radius: 22px; box-shadow: 0 2px 12px #0000000c; transition: transform .2s, box-shadow .2s; }
.card:hover { transform: translateY(-3px); box-shadow: 0 8px 24px #00000012; }
@media (prefers-reduced-motion: reduce) { .card, .card:hover { transition: none; transform: none; } }
.card__heading { margin-bottom: 14px; }
.card__reason { display: block; color: #865020; font-size: 12px; font-weight: 600; margin-bottom: 5px; }
.card__name { color: var(--color-text); font-size: 20px; line-height: 1.3; letter-spacing: -.035em; font-weight: 650; overflow-wrap: anywhere; }
.card__link:hover .card__name { color: var(--color-primary); }
.card__image { aspect-ratio: 1.65; border-radius: 12px; overflow: hidden; background: #f5f5f7; }
.card__body { margin-top: auto; padding-top: 16px; display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 5px; }
.card__prices { display: flex; align-items: baseline; flex-wrap: wrap; gap: 5px; }
.card__price { font-size: 18px; letter-spacing: -.035em; font-weight: 600; color: var(--color-text); }
.card__origin, .card__meta { color: var(--color-text-secondary); font-size: 12px; }
.card__meta { grid-column: 1 / -1; }
</style>
