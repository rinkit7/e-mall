<script setup>
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useToast } from '@/composables/useToast'
import { MOCK_FALLBACK } from '@/config/app'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const toast = useToast()

const form = reactive({ login_name: '', password: '' })
const submitting = ref(false)

const redirect = computed(() => String(route.query.redirect || '/'))

/** 演示账号：Mock 模式下密码任意，便于切换「小明 / 小红」验证消息与订单隔离 */
const demoAccounts = [
  { label: '小明（id=1）', login_name: 'xiaoming' },
  { label: '小红（id=2）', login_name: 'xiaohong' }
]

function fill(account) {
  form.login_name = account.login_name
  form.password = '123456'
}

async function submit() {
  if (!form.login_name.trim() || !form.password) {
    toast.error('请填写账号和密码')
    return
  }
  submitting.value = true
  try {
    await userStore.login({
      login_name: form.login_name.trim(),
      password: form.password
    })
    toast.success('登录成功')
    router.replace(redirect.value)
  } catch (error) {
    // 登录失败是 40002，走这里而不是全局 401 登出（朱强调的坑）
    toast.error(error?.message || '登录失败')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="auth">
    <div class="auth__brand">校园购物</div>
    <p class="auth__sub muted">智能化校园购物系统 · 用户端</p>

    <div class="auth__card">
      <div class="field">
        <label class="field__label">登录名</label>
        <input
          v-model="form.login_name"
          class="input"
          autocomplete="username"
          placeholder="注册时填写的登录名"
          @keyup.enter="submit"
        />
      </div>
      <div class="field">
        <label class="field__label">密码</label>
        <input
          v-model="form.password"
          class="input"
          type="password"
          autocomplete="current-password"
          placeholder="登录密码"
          @keyup.enter="submit"
        />
      </div>

      <button class="btn btn--primary btn--block" type="button" :disabled="submitting" @click="submit">
        {{ submitting ? '登录中…' : '登录' }}
      </button>

      <div class="auth__links">
        <button class="link" type="button" @click="router.push('/register')">没有账号？去注册</button>
        <button class="link" type="button" @click="router.push('/')">先逛逛</button>
      </div>
    </div>

    <div v-if="MOCK_FALLBACK" class="auth__demo">
      <div class="muted">演示账号（认证接口未交付，当前为本地 Mock，密码任意）</div>
      <div class="auth__demo-list">
        <button
          v-for="account in demoAccounts"
          :key="account.login_name"
          class="btn btn--plain btn--sm"
          type="button"
          @click="fill(account)"
        >
          {{ account.label }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth {
  min-height: 100vh;
  padding: 56px 24px 24px;
  background: #fff;
}

.auth__brand {
  font-size: 24px;
  font-weight: 700;
}

.auth__sub {
  margin: 6px 0 28px;
}

.auth__card {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.auth__links {
  display: flex;
  justify-content: space-between;
  margin-top: 12px;
}

.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: #646566;
  font-size: 12px;
  cursor: pointer;
}

.auth__demo {
  margin-top: 32px;
  padding-top: 16px;
  border-top: 1px dashed #ebedf0;
}

.auth__demo-list {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}
</style>
