<script setup>
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { sendSmsCode } from '@/api/auth'
import { useUserStore } from '@/stores/user'
import { DEV_SMS_CODE } from '@/config/api'
import { MOCK_FALLBACK } from '@/config/app'
import { useToast } from '@/composables/useToast'

const router = useRouter()
const userStore = useUserStore()
const toast = useToast()

const form = reactive({
  student_no: '',
  phone: '',
  sms_code: '',
  login_name: '',
  password: '',
  display_name: ''
})

const submitting = ref(false)
const sending = ref(false)
const countdown = ref(0)

const canSendCode = computed(() => /^1\d{10}$/.test(form.phone) && countdown.value === 0)

function validate() {
  if (!/^\d{6,20}$/.test(form.student_no.trim())) return '学号需为 6-20 位数字'
  if (!/^1\d{10}$/.test(form.phone.trim())) return '请填写 11 位手机号'
  if (!/^\d{6}$/.test(form.sms_code.trim())) return '请填写 6 位验证码'
  if (form.login_name.trim().length < 4) return '登录名至少 4 位'
  if (form.password.length < 6) return '密码至少 6 位'
  return ''
}

async function sendCode() {
  if (!canSendCode.value) {
    toast.error('请先填写正确的手机号')
    return
  }
  sending.value = true
  try {
    await sendSmsCode({ phone: form.phone.trim(), scene: 'register' })
    toast.success(MOCK_FALLBACK ? `验证码已发送（开发环境固定 ${DEV_SMS_CODE}）` : '验证码已发送')
    // 开发环境固定验证码，直接填好省一步
    if (MOCK_FALLBACK) form.sms_code = DEV_SMS_CODE
    countdown.value = 60
    const timer = setInterval(() => {
      countdown.value -= 1
      if (countdown.value <= 0) clearInterval(timer)
    }, 1000)
  } catch (error) {
    toast.error(error?.message || '验证码发送失败')
  } finally {
    sending.value = false
  }
}

async function submit() {
  const message = validate()
  if (message) {
    toast.error(message)
    return
  }
  submitting.value = true
  try {
    const data = await userStore.register({
      student_no: form.student_no.trim(),
      phone: form.phone.trim(),
      sms_code: form.sms_code.trim(),
      login_name: form.login_name.trim(),
      password: form.password,
      display_name: form.display_name.trim() || form.login_name.trim()
    })
    // 注册即登录，直接进首页
    if (data?.token) router.replace('/')
    else router.replace('/login')
    toast.success('注册成功')
  } catch (error) {
    // 40901 学号或手机号已注册、40003 验证码错误，直接用后端文案
    toast.error(error?.message || '注册失败')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="auth">
    <div class="auth__head">
      <button class="link" type="button" @click="router.push('/login')">‹ 返回登录</button>
    </div>
    <div class="auth__brand">注册账号</div>
    <p class="auth__sub muted">学号用于身份校验，手机号用于接收验证码</p>

    <div class="field">
      <label class="field__label">学号</label>
      <input v-model="form.student_no" class="input" inputmode="numeric" maxlength="20" placeholder="6-20 位数字" />
    </div>
    <div class="field">
      <label class="field__label">手机号</label>
      <input v-model="form.phone" class="input" inputmode="numeric" maxlength="11" placeholder="11 位手机号" />
    </div>
    <div class="field">
      <label class="field__label">验证码</label>
      <div class="code-row">
        <input v-model="form.sms_code" class="input" inputmode="numeric" maxlength="6" placeholder="6 位验证码" />
        <button class="btn btn--plain btn--sm" type="button" :disabled="sending || countdown > 0" @click="sendCode">
          {{ countdown > 0 ? `${countdown}s` : sending ? '发送中' : '获取验证码' }}
        </button>
      </div>
      <div v-if="MOCK_FALLBACK" class="field__hint">开发环境验证码固定 {{ DEV_SMS_CODE }}</div>
    </div>
    <div class="field">
      <label class="field__label">登录名</label>
      <input v-model="form.login_name" class="input" maxlength="32" placeholder="至少 4 位，登录时使用" />
    </div>
    <div class="field">
      <label class="field__label">昵称</label>
      <input v-model="form.display_name" class="input" maxlength="32" placeholder="展示给其他用户的名称（可选）" />
    </div>
    <div class="field">
      <label class="field__label">密码</label>
      <input v-model="form.password" class="input" type="password" maxlength="32" placeholder="至少 6 位" />
    </div>

    <button class="btn btn--primary btn--block" type="button" :disabled="submitting" @click="submit">
      {{ submitting ? '注册中…' : '注册并登录' }}
    </button>
  </div>
</template>

<style scoped>
.auth {
  min-height: 100vh;
  padding: 24px 24px 40px;
  background: #fff;
}

.auth__head {
  margin-bottom: 12px;
}

.auth__brand {
  font-size: 22px;
  font-weight: 700;
}

.auth__sub {
  margin: 6px 0 20px;
}

.code-row {
  display: flex;
  gap: 8px;
}

.code-row .input {
  flex: 1;
}

.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: #646566;
  font-size: 13px;
  cursor: pointer;
}
</style>
