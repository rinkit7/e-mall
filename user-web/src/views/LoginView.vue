<script setup>
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useToast } from '@/composables/useToast'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const toast = useToast()

/** 朱 A3：account 为学号或手机号（4~20 位），不按 login_name 登录 */
const form = reactive({ account: '', password: '' })
const submitting = ref(false)

const redirect = computed(() => String(route.query.redirect || '/'))

/** 与 docs/database/sql/seed.sql 保持一致；真实后端密码为 123456，Mock 模式不校验密码 */
const demoAccounts = [
  { label: '小明（2023001）', account: '2023001' },
  { label: '小红（2023002）', account: '2023002' }
]

function fill(account) {
  form.account = account.account
  form.password = '123456'
}

async function submit() {
  if (!form.account.trim() || !form.password) {
    toast.error('请填写账号和密码')
    return
  }
  submitting.value = true
  try {
    await userStore.login({
      account: form.account.trim(),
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
        <label class="field__label">学号 / 手机号</label>
        <input
          v-model="form.account"
          class="input"
          autocomplete="username"
          placeholder="注册时填写的学号或手机号"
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

    <div class="auth__demo">
      <div class="muted">种子账号（与 seed.sql 一致，密码 123456；Mock 模式不校验密码）</div>
      <div class="auth__demo-list">
        <button
          v-for="account in demoAccounts"
          :key="account.account"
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
