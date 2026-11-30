<script setup>
import { computed, ref } from 'vue'
import RatingStars from './RatingStars.vue'
import { submitReview } from '@/api/review'
import { CODE } from '@/config/api'
import { useToast } from '@/composables/useToast'

/**
 * 提交评价（契约 4.1）
 * 错误码分工：40001 参数非法 / 40401 明细不存在或非本人 / 40003 未收货或重复评价
 * 40003 有两种 message，直接展示后端文案，不在前端写死。
 */
const props = defineProps({
  orderItemId: { type: Number, required: true },
  productName: { type: String, default: '' }
})

const emit = defineEmits(['submitted', 'cancel'])

const toast = useToast()
const rating = ref(0)
const content = ref('')
const submitting = ref(false)

const contentLength = computed(() => content.value.trim().length)
const canSubmit = computed(() => rating.value >= 1 && contentLength.value >= 1 && contentLength.value <= 500)

async function onSubmit() {
  if (submitting.value) return

  // 前端先拦，避免发出必然失败的请求（契约 4.1 场景 2）
  if (rating.value < 1) {
    toast.error('请先选择评分')
    return
  }
  if (!contentLength.value) {
    toast.error('请填写评价内容')
    return
  }
  if (contentLength.value > 500) {
    toast.error('评价内容不能超过 500 字')
    return
  }

  submitting.value = true
  try {
    const data = await submitReview(props.orderItemId, {
      rating: rating.value,
      content: content.value.trim()
    })
    toast.success('评价已提交')
    emit('submitted', data)
  } catch (error) {
    // message 直接用后端返回的文案（含 40003 的两种情形）
    toast.error(error?.message || '提交失败，请稍后再试')
    if (error?.code === CODE.NOT_FOUND) emit('cancel')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="review-form">
    <div class="review-form__title">
      评价「{{ productName }}」
    </div>

    <div class="review-form__row">
      <span class="review-form__label">评分</span>
      <RatingStars v-model="rating" :size="22" />
      <span class="review-form__value">{{ rating ? `${rating} 分` : '未选择' }}</span>
    </div>

    <div class="review-form__row review-form__row--column">
      <span class="review-form__label">内容</span>
      <textarea
        v-model="content"
        class="review-form__textarea"
        rows="4"
        maxlength="500"
        placeholder="说说商品的使用感受（1-500 字）"
      />
      <div class="review-form__counter" :class="{ 'is-over': contentLength > 500 }">
        {{ contentLength }} / 500
      </div>
    </div>

    <div class="review-form__actions">
      <button class="btn btn--plain" type="button" @click="emit('cancel')">取消</button>
      <button
        class="btn btn--primary"
        type="button"
        :disabled="!canSubmit || submitting"
        @click="onSubmit"
      >
        {{ submitting ? '提交中…' : '提交评价' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.review-form {
  padding: 12px;
  background: #fff;
}

.review-form__title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
}

.review-form__row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.review-form__row--column {
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
}

.review-form__label {
  font-size: 13px;
  color: #646566;
}

.review-form__value {
  font-size: 12px;
  color: #969799;
}

.review-form__textarea {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid #ebedf0;
  border-radius: 8px;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.6;
  resize: vertical;
}

.review-form__counter {
  align-self: flex-end;
  font-size: 12px;
  color: #969799;
}

.review-form__counter.is-over {
  color: #ee0a24;
}

.review-form__actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
}

.btn {
  padding: 7px 16px;
  border-radius: 999px;
  border: 1px solid transparent;
  font-size: 13px;
  cursor: pointer;
}

.btn--plain {
  border-color: #ebedf0;
  background: #fff;
  color: #646566;
}

.btn--primary {
  background: #ee0a24;
  color: #fff;
}

.btn--primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
