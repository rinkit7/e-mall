<script setup>
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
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
  verify_code: '',
  password: '',
  nickname: ''
})

const submitting = ref(false)
const sending = ref(false)
const countdown = ref(0)
let countdownTimer = null

const canSendCode = computed(() => /^1[3-9]\d{9}$/.test(form.phone.trim()) && countdown.value === 0)

function validate() {
  if (!/^[A-Za-z0-9]{4,20}$/.test(form.student_no.trim())) return '学号需为 4-20 位字母或数字'
  if (!/^1[3-9]\d{9}$/.test(form.phone.trim())) return '请填写正确的 11 位手机号'
  if (!/^\d{6}$/.test(form.verify_code.trim())) return '请填写 6 位验证码'
  if (form.password.length < 6 || form.password.length > 20) return '密码需为 6-20 位'
  if (form.nickname.trim().length > 20) return '昵称不能超过 20 字'
  return ''
}

function clearCountdown() {
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
}

onBeforeUnmount(clearCountdown)

async function sendCode() {
  if (!canSendCode.value) {
    toast.error('请先填写正确的手机号')
    return
  }
  sending.value = true
  try {
    await sendSmsCode({ phone: form.phone.trim(), scene: 'REGISTER' })
    toast.success(MOCK_FALLBACK ? `验证码已发送（开发环境固定 ${DEV_SMS_CODE}）` : '验证码已发送')
    // 开发环境固定验证码，直接填好省一步
    if (MOCK_FALLBACK) form.verify_code = DEV_SMS_CODE
    clearCountdown()
    countdown.value = 60
    countdownTimer = setInterval(() => {
      countdown.value -= 1
      if (countdown.value <= 0) clearCountdown()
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
      verify_code: form.verify_code.trim(),
      password: form.password,
      nickname: form.nickname.trim() || undefined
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
        <input v-model="form.verify_code" class="input" inputmode="numeric" maxlength="6" placeholder="6 位验证码" />
        <button class="btn btn--plain btn--sm" type="button" :disabled="sending || countdown > 0" @click="sendCode">
          {{ countdown > 0 ? `${countdown}s` : sending ? '发送中' : '获取验证码' }}
        </button>
      </div>
      <div v-if="MOCK_FALLBACK" class="field__hint">开发环境验证码固定 {{ DEV_SMS_CODE }}</div>
    </div>
    <div class="field">
      <label class="field__label">昵称</label>
      <input v-model="form.nickname" class="input" maxlength="20" placeholder="展示给其他用户的名称（可选）" />
    </div>
    <div class="field">
      <label class="field__label">密码</label>
      <input v-model="form.password" class="input" type="password" maxlength="20" placeholder="6-20 位，注册后用学号或手机号登录" />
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
