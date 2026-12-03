<script setup>
import { nextTick, onBeforeUnmount, ref } from 'vue'
import { assistantRoutes, chatWithAssistant } from '@/api/assistant'
import { isMockToken } from '@/api/http'

const suggestions = ['帮我注册一个账号', '怎么查订单物流？', '推荐几款热销文具', '怎么申请售后？']
const messages = ref([])
const draft = ref('')
const pending = ref(false)
const error = ref('')
const log = ref()
let request

function scrollToLatest() {
  nextTick(() => {
    if (log.value) log.value.scrollTop = log.value.scrollHeight
  })
}

async function send(input = draft.value) {
  const content = input.trim()
  if (!content || pending.value || content.length > 600) return
  if (isMockToken()) {
    error.value = '请连接项目后端并使用真实账号登录后发送消息。'
    return
  }

  const userMessage = { role: 'user', content }
  messages.value.push(userMessage)
  draft.value = ''
  error.value = ''
  pending.value = true
  request = new AbortController()
  const { signal } = request
  scrollToLatest()

  try {
    const history = messages.value.slice(-9).map(({ role, content }) => ({ role, content }))
    const result = await chatWithAssistant(history, signal)
    if (typeof result?.reply !== 'string' || !result.reply.trim()) {
      throw new Error('助手暂时没有返回回答')
    }
    const routes = Array.isArray(result.route_ids) ? result.route_ids : []
    messages.value.push({
      role: 'assistant',
      content: result.reply,
      source: result.source === 'model' ? 'AI 回复' : '站内指南',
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
  <div class="assistant-page">
    <header class="assistant-header">
      <div class="assistant-header__inner">
        <RouterLink :to="{ name: 'home' }" class="assistant-back">‹ 返回首页</RouterLink>
        <h1>AI 助手</h1>
      </div>
    </header>

    <section class="assistant-chat" aria-label="校园购物对话">
      <div ref="log" class="assistant-log" role="log" aria-label="对话记录">
        <div class="assistant-intro">
          <div class="assistant-avatar" aria-hidden="true">AI</div>
          <div>
            <h2>你好，想在校园购物做什么？</h2>
            <p>可以问我怎么找商品、查物流或申请售后，我会给出操作步骤和页面入口。</p>
          </div>
        </div>

        <div v-if="!messages.length" class="assistant-suggestions">
          <button v-for="question in suggestions" :key="question" type="button" @click="send(question)">
            {{ question }}
          </button>
        </div>

        <article
          v-for="(message, index) in messages"
          :key="index"
          class="assistant-message"
          :class="{ 'assistant-message--user': message.role === 'user' }"
        >
          <div class="assistant-message__author">{{ message.role === 'user' ? '我' : message.source }}</div>
          <p>{{ message.content }}</p>
          <div v-if="message.routes?.length" class="assistant-links">
            <RouterLink v-for="id in message.routes" :key="id" :to="{ name: id }">
              {{ assistantRoutes.get(id) }} <span aria-hidden="true">→</span>
            </RouterLink>
          </div>
        </article>
        <p v-if="pending" class="assistant-status" role="status">正在回复…</p>
      </div>

      <form class="assistant-form" @submit.prevent="send()">
        <p v-if="error" class="assistant-error" role="alert">{{ error }}</p>
        <div class="assistant-compose">
          <textarea
            v-model="draft"
            aria-label="输入购物问题"
            placeholder="例如：我想看看我的订单"
            maxlength="600"
            rows="2"
            @keydown.enter="handleEnter"
          />
          <button type="submit" :disabled="pending || !draft.trim()">发送</button>
        </div>
        <p class="assistant-hint">请输入购物相关问题，请勿发送密码、验证码或完整收货信息。</p>
      </form>
    </section>
  </div>
</template>

<style scoped>
.assistant-page {
  min-height: 100dvh;
  background: var(--color-bg);
}

.assistant-header {
  border-bottom: 1px solid #f0e3e3;
  background: #fff;
}

.assistant-header__inner {
  display: flex;
  align-items: center;
  gap: 18px;
  max-width: 840px;
  margin: auto;
  padding: 12px 20px;
}

.assistant-header h1 {
  margin: 0;
  font-size: 17px;
}

.assistant-back {
  color: var(--color-text-secondary);
  white-space: nowrap;
}

.assistant-chat {
  display: flex;
  flex-direction: column;
  width: min(calc(100% - 32px), 800px);
  height: calc(100dvh - 88px);
  min-height: 320px;
  margin: 18px auto;
  overflow: hidden;
  border: 1px solid #eedfdf;
  border-radius: 22px;
  background: #fff;
}

.assistant-log {
  flex: 1;
  overflow: auto;
  padding: clamp(16px, 4vw, 32px);
}

.assistant-intro {
  display: flex;
  gap: 13px;
  align-items: flex-start;
  margin-bottom: 18px;
}

.assistant-avatar {
  display: grid;
  flex: 0 0 42px;
  height: 42px;
  place-items: center;
  border-radius: 13px;
  background: var(--color-tint);
  color: var(--color-primary);
  font-weight: 700;
}

.assistant-intro h2 {
  margin: 0 0 4px;
  font-size: clamp(17px, 3vw, 23px);
}

.assistant-intro p,
.assistant-status,
.assistant-hint {
  margin: 0;
  color: var(--color-text-secondary);
}

.assistant-suggestions,
.assistant-links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.assistant-suggestions button,
.assistant-links a {
  padding: 6px 11px;
  border: 1px solid #ebc8cf;
  border-radius: 9px;
  background: #fff;
  color: var(--color-primary);
  font-size: 13px;
  cursor: pointer;
}

.assistant-suggestions button:hover,
.assistant-links a:hover {
  background: var(--color-bg);
}

.assistant-message {
  width: fit-content;
  max-width: min(90%, 560px);
  margin-bottom: 12px;
  padding: 9px 13px 11px;
  border: 1px solid #f0e3e3;
  border-radius: 3px 14px 14px;
  background: var(--color-bg);
}

.assistant-message--user {
  margin-left: auto;
  border-color: var(--color-border);
  border-radius: 14px 3px 14px 14px;
  background: var(--color-tint);
}

.assistant-message__author {
  color: var(--color-text-secondary);
  font-size: 12px;
}

.assistant-message p {
  margin: 4px 0 0;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.assistant-links {
  margin-top: 9px;
}

.assistant-form {
  padding: 12px clamp(12px, 3vw, 22px);
  border-top: 1px solid #f0e3e3;
}

.assistant-compose {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.assistant-compose textarea {
  flex: 1;
  min-width: 0;
  padding: 9px 11px;
  resize: vertical;
  max-height: 120px;
  border: 1px solid #ddccd1;
  border-radius: 11px;
  color: inherit;
  font: inherit;
}

.assistant-compose button {
  min-height: 40px;
  padding: 0 17px;
  border: 0;
  border-radius: 10px;
  background: var(--color-primary);
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}

.assistant-compose button:disabled {
  opacity: .55;
  cursor: default;
}

.assistant-error {
  margin: 0 0 8px;
  color: #a41934;
}

.assistant-hint {
  margin-top: 6px;
  font-size: 12px;
}

@media (max-width: 520px) {
  .assistant-header__inner {
    padding-inline: 12px;
  }

  .assistant-chat {
    width: 100%;
    height: calc(100dvh - 51px);
    margin: 0;
    border: 0;
    border-radius: 0;
  }

  .assistant-form {
    padding-bottom: max(12px, env(safe-area-inset-bottom));
  }
}
</style>
