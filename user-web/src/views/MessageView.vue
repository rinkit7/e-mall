<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import EmptyState from '@/components/EmptyState.vue'
import { listMessages, markMessageRead } from '@/api/message'
import { PAGE_SIZE_DEFAULT } from '@/config/api'
import { useToast } from '@/composables/useToast'

const router = useRouter()
const toast = useToast()

const TABS = [
  { key: 'all', label: '全部' },
  { key: 'unread', label: '未读' },
  { key: 'read', label: '已读' }
]

const activeTab = ref('all')
const messages = ref([])
const total = ref(0)
const unread = ref(0)
const page = ref(1)
const loading = ref(false)

const hasMore = computed(() => messages.value.length < total.value)

/**
 * 拉列表；未读数用 read_state=unread 的 total（契约 4.3，不新增接口）
 * 只在「全部 / 未读」标签下顺带取，避免多余请求。
 */
async function load(reset = false) {
  loading.value = true
  try {
    if (reset) {
      page.value = 1
      messages.value = []
    }
    const data = await listMessages({
      page: page.value,
      page_size: PAGE_SIZE_DEFAULT,
      read_state: activeTab.value
    })
    messages.value = reset ? data.list : [...messages.value, ...data.list]
    total.value = data.total
    if (activeTab.value === 'all') {
      const unreadData = await listMessages({ page: 1, page_size: 1, read_state: 'unread' })
      unread.value = unreadData.total
    } else if (activeTab.value === 'unread') {
      unread.value = data.total
    }
  } catch (error) {
    toast.error(error?.message || '消息加载失败')
  } finally {
    loading.value = false
  }
}

function switchTab(key) {
  if (activeTab.value === key) return
  activeTab.value = key
  load(true)
}

async function open(message) {
  // 幂等：已读消息重复点击不发请求，read_at 不刷新
  if (!message.read) {
    try {
      const data = await markMessageRead(message.message_id)
      message.read = data.read
      message.read_at = data.read_at
      unread.value = Math.max(0, unread.value - 1)
    } catch (error) {
      toast.error(error?.message || '标记已读失败')
      return
    }
  }
  if (message.order_id) {
    router.push(`/orders/${message.order_id}`)
  }
}

function loadMore() {
  page.value += 1
  load()
}

onMounted(() => load(true))
</script>

<template>
  <div class="page">
    <div class="page-header">
      <div class="page-header__title">消息</div>
      <span v-if="unread" class="tag tag--danger">未读 {{ unread }}</span>
    </div>

    <div class="tabs">
      <button
        v-for="tab in TABS"
        :key="tab.key"
        class="tabs__item"
        :class="{ 'is-active': activeTab === tab.key }"
        type="button"
        @click="switchTab(tab.key)"
      >
        {{ tab.label }}
      </button>
    </div>

    <EmptyState
      v-if="!loading && !messages.length"
      :text="activeTab === 'unread' ? '没有未读消息' : '暂无消息'"
    />

    <button
      v-for="message in messages"
      :key="message.message_id"
      class="message"
      :class="{ 'is-unread': !message.read }"
      type="button"
      @click="open(message)"
    >
      <div class="message__head">
        <span class="message__dot" :class="{ 'is-on': !message.read }" />
        <span class="message__title">{{ message.title }}</span>
        <span class="muted">{{ message.created_at?.replace('T', ' ').slice(5, 16) }}</span>
      </div>
      <p class="message__content">{{ message.content }}</p>
      <div class="message__foot">
        <span v-if="message.order_id" class="tag tag--info">关联订单</span>
        <span v-if="message.read_at" class="muted">
          {{ message.read_at.replace('T', ' ').slice(5, 16) }} 已读
        </span>
      </div>
    </button>

    <div v-if="hasMore" class="more">
      <button class="btn btn--plain btn--sm" type="button" :disabled="loading" @click="loadMore">
        {{ loading ? '加载中…' : '加载更多' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.tabs {
  display: flex;
  gap: 4px;
  padding: 8px 12px;
  background: #fff;
  border-bottom: 1px solid #ebedf0;
}

.tabs__item {
  flex: none;
  padding: 4px 12px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: #646566;
  font-size: 12px;
  cursor: pointer;
}

.tabs__item.is-active {
  background: var(--color-tint);
  color: var(--color-primary);
  font-weight: 600;
}

.message {
  display: block;
  width: 100%;
  padding: 12px;
  border: 0;
  border-bottom: 1px solid #f2f3f5;
  background: #fff;
  text-align: left;
  cursor: pointer;
}

.message.is-unread {
  background: #fffafa;
}

.message__head {
  display: flex;
  align-items: center;
  gap: 6px;
}

.message__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: transparent;
}

.message__dot.is-on {
  background: var(--color-primary);
}

.message__title {
  flex: 1;
  font-size: 14px;
  font-weight: 500;
}

.message__content {
  margin: 6px 0;
  color: #646566;
  font-size: 13px;
  line-height: 1.6;
}

.message__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.more {
  padding: 14px;
  text-align: center;
}
</style>
