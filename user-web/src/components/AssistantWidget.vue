<script setup>
import { nextTick, onBeforeUnmount, ref } from 'vue'
import { assistantRoutes, chatWithAssistant } from '@/api/assistant'
import { isMockToken } from '@/api/http'

const open = ref(false)
const suggestions = [
  '帮我注册一个账号',
  '怎么查订单物流？',
  '推荐几款热销文具',
  '怎么申请售后？'
]
const messages = ref([])
const draft = ref('')
const pending = ref(false)
const error = ref('')
const log = ref()
let request

function toggle(force) {
  open.value = typeof force === 'boolean' ? force : !open.value
  if (open.value) scrollToLatest()
}

defineExpose({ open: () => toggle(true), close: () => toggle(false) })

function scrollToLatest() {
  nextTick(() => {
    if (log.value) log.value.scrollTop = log.value.scrollHeight
  })
}

async function send(input = draft.value) {
  const content = input.trim()
  if (!content || pending.value || content.length > 600) return
  if (isMockToken()) {
    error.value = '请连接项目后端服务后再使用 AI 客服。'
    return
  }

  messages.value.push({ role: 'user', content })
  draft.value = ''
  error.value = ''
  pending.value = true
  request = new AbortController()
  const { signal } = request
  scrollToLatest()

  try {
    const history = messages.value.slice(-9).map(({ role, content: text }) => ({ role, content: text }))
    const result = await chatWithAssistant(history, signal)
    if (typeof result?.reply !== 'string' || !result.reply.trim()) {
      throw new Error('AI 客服暂时没有返回回答')
    }
    const routes = Array.isArray(result.route_ids) ? result.route_ids : []
    messages.value.push({
      role: 'assistant',
      content: result.reply,
      source: result.source === 'model' ? 'DeepSeek AI 客服' : '站内指南',
      routes: [...new Set(routes.filter((id) => assistantRoutes.has(id)))].slice(0, 3)
    })
    scrollToLatest()
  } catch (e) {
    if (signal.aborted) return
    messages.value.pop()
    if (!draft.value) draft.value = content
    error.value = e.message || '暂时无法发送，请重试。'
  } finally {
    pending.value = false
  }
}

function handleEnter(event) {
  if (event.shiftKey || event.isComposing) return
  event.preventDefault()
  send()
}

onBeforeUnmount(() => request?.abort())
</script>

<template>
  <button
    v-if="!open"
    class="ai-fab"
    type="button"
    aria-label="打开首页 AI 客服"
    @click="toggle(true)"
  >
    <span class="ai-fab__badge">AI</span>
    <span>客服</span>
  </button>

  <div v-if="open" class="ai-backdrop" @click.self="toggle(false)">
    <section class="ai-drawer" aria-label="首页 AI 客服">
      <header class="ai-drawer__head">
        <div>
          <h3>校园购物 AI 客服</h3>
          <p>支持项目问答、直接注册账号与商品加购</p>
        </div>
        <div class="ai-drawer__actions">
          <RouterLink :to="{ name: 'assistant' }" class="ai-drawer__full" @click="toggle(false)">
            全屏
          </RouterLink>
          <button type="button" class="ai-drawer__close" aria-label="关闭" @click="toggle(false)">
            ✕
          </button>
        </div>
      </header>

      <div ref="log" class="ai-drawer__log" role="log">
        <div class="ai-drawer__welcome">
          你好！我是校园购物系统专属 AI 客服，仅解答本项目相关问题。你可以问我怎么下单、查物流、申请售后，也可以让我直接帮你<strong>注册账号</strong>或<strong>搜索/加购商品</strong>。
        </div>

        <div v-if="!messages.length" class="ai-drawer__chips">
          <button v-for="q in suggestions" :key="q" type="button" @click="send(q)">
            {{ q }}
          </button>
        </div>

        <article
          v-for="(msg, idx) in messages"
          :key="idx"
          class="ai-msg"
          :class="{ 'ai-msg--user': msg.role === 'user' }"
        >
          <div class="ai-msg__role">{{ msg.role === 'user' ? '我' : msg.source }}</div>
          <p>{{ msg.content }}</p>
          <div v-if="msg.routes?.length" class="ai-msg__links">
            <RouterLink
              v-for="id in msg.routes"
              :key="id"
              :to="{ name: id }"
              @click="toggle(false)"
            >
              {{ assistantRoutes.get(id) }} →
            </RouterLink>
          </div>
        </article>
        <p v-if="pending" class="ai-drawer__status">AI 客服正在回复…</p>
      </div>

      <form class="ai-drawer__form" @submit.prevent="send()">
        <p v-if="error" class="ai-drawer__error">{{ error }}</p>
        <div class="ai-drawer__compose">
          <textarea
            v-model="draft"
            rows="2"
            maxlength="600"
            placeholder="输入校园购物问题，或说：帮我注册账号…"
            @keydown.enter="handleEnter"
          />
          <button type="submit" :disabled="pending || !draft.trim()">发送</button>
        </div>
      </form>
    </section>
  </div>
</template>

<style scoped>
.ai-fab {
  position: fixed;
  right: 22px;
  bottom: 24px;
  z-index: 120;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: #fff;
  color: var(--color-text);
  font-size: 13px;
  font-weight: 600;
  box-shadow: 0 6px 20px rgba(32, 33, 36, 0.12);
  cursor: pointer;
  transition: box-shadow 0.18s ease, transform 0.18s ease, border-color 0.18s ease;
}

.ai-fab:hover {
  border-color: var(--color-primary);
  box-shadow: 0 10px 26px rgba(26, 115, 232, 0.18);
  transform: translateY(-1px);
}

.ai-fab__badge {
  display: inline-grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: linear-gradient(135deg, #4285f4, #1a73e8);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
}

.ai-backdrop {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: flex-end;
  justify-content: flex-end;
  padding: 18px;
  background: rgba(32, 33, 36, 0.36);
  backdrop-filter: blur(2px);
}

.ai-drawer {
  display: flex;
  flex-direction: column;
  width: min(100%, 400px);
  height: min(76dvh, 560px);
  border-radius: 24px;
  background: #fff;
  border: 1px solid var(--color-border-subtle);
  overflow: hidden;
  box-shadow: 0 20px 48px rgba(32, 33, 36, 0.22);
}

.ai-drawer__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border-subtle);
}

.ai-drawer__head h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text);
}

.ai-drawer__head p {
  margin: 2px 0 0;
  font-size: 11px;
  color: var(--color-text-secondary);
}

.ai-drawer__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ai-drawer__full {
  padding: 4px 10px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  color: var(--color-primary);
  background: #fff;
}

.ai-drawer__full:hover {
  background: var(--color-tint);
  border-color: var(--color-primary);
}

.ai-drawer__close {
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 15px;
  cursor: pointer;
}

.ai-drawer__close:hover {
  background: var(--color-surface-hover);
  color: var(--color-text);
}

.ai-drawer__log {
  flex: 1;
  overflow-y: auto;
  padding: 14px;
  background: #fff;
}

.ai-drawer__welcome {
  margin-bottom: 12px;
  padding: 12px 14px;
  border-radius: 16px;
  background: var(--color-surface);
  border: 1px solid var(--color-border-subtle);
  font-size: 12px;
  line-height: 1.65;
  color: var(--color-text);
}

.ai-drawer__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}

.ai-drawer__chips button {
  padding: 6px 12px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: #fff;
  color: var(--color-primary);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.ai-drawer__chips button:hover {
  background: var(--color-tint);
  border-color: var(--color-primary);
}

.ai-msg {
  max-width: 88%;
  margin-bottom: 10px;
  padding: 10px 13px;
  border-radius: 6px 16px 16px 16px;
  border: 1px solid var(--color-border-subtle);
  background: var(--color-surface);
  font-size: 13px;
}

.ai-msg--user {
  margin-left: auto;
  border-radius: 16px 6px 16px 16px;
  background: var(--color-tint);
  border-color: transparent;
}

.ai-msg__role {
  font-size: 11px;
  color: var(--color-text-secondary);
}

.ai-msg p {
  margin: 4px 0 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.55;
}

.ai-msg__links {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.ai-msg__links a {
  padding: 4px 10px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  color: var(--color-primary);
  font-size: 12px;
  background: #fff;
}

.ai-drawer__status {
  margin: 4px 0;
  font-size: 12px;
  color: var(--color-text-secondary);
}

.ai-drawer__form {
  padding: 10px 14px 12px;
  border-top: 1px solid var(--color-border-subtle);
  background: #fff;
}

.ai-drawer__error {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--color-danger);
}

.ai-drawer__compose {
  display: flex;
  gap: 8px;
  align-items: flex-end;
}

.ai-drawer__compose textarea {
  flex: 1;
  min-width: 0;
  padding: 8px 12px;
  border: 1px solid var(--color-border);
  border-radius: 14px;
  background: var(--color-surface);
  font: inherit;
  font-size: 13px;
  resize: none;
}

.ai-drawer__compose textarea:focus {
  outline: none;
  background: #fff;
  border-color: var(--color-primary);
}

.ai-drawer__compose button {
  height: 36px;
  padding: 0 16px;
  border: 0;
  border-radius: 999px;
  background: var(--color-primary);
  color: #fff;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}

.ai-drawer__compose button:hover:not(:disabled) {
  background: var(--color-primary-hover);
}

.ai-drawer__compose button:disabled {
  opacity: 0.45;
  cursor: default;
}
</style>
