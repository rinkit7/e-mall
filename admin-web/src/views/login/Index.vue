<template>
  <div class="login-page">
    <div class="login-card">
      <h2 class="title">校园购物系统 · 运营后台</h2>
      <p class="subtitle">ADMIN CONSOLE</p>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="0" @keyup.enter="onSubmit">
        <el-form-item prop="username">
          <el-input v-model="form.username" placeholder="请输入管理员账号" size="large" prefix-icon="User" />
        </el-form-item>
        <el-form-item prop="password">
          <el-input v-model="form.password" type="password" placeholder="请输入密码" size="large" prefix-icon="Lock" show-password />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" size="large" class="submit-btn" :loading="loading" @click="onSubmit">
            登录
          </el-button>
        </el-form-item>
      </el-form>
      <div class="tip">仅限运营人员登录，普通用户请使用用户端</div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { login } from '@/api/auth'
import { useAdminStore } from '@/stores/admin'

const route = useRoute()
const router = useRouter()
const store = useAdminStore()
const formRef = ref()
const loading = ref(false)
const form = reactive({ username: '', password: '' })

const rules = {
  username: [{ required: true, message: '请输入管理员账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

function safeRedirect(path) {
  return path && path.startsWith('/') && !path.startsWith('//') ? path : '/dashboard'
}

async function onSubmit() {
  await formRef.value.validate()
  loading.value = true
  try {
    // 后端成功响应经拦截器 returns data，形如 { token, admin }
    const data = await login({ username: form.username, password: form.password })
    store.setAuth(data.token, data.admin)
    ElMessage.success('登录成功')
    router.replace(safeRedirect(route.query.redirect))
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #1d3b5c 0%, #0f2027 100%);
}
.login-card {
  width: 380px;
  padding: 36px 32px;
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.25);
}
.title {
  margin: 0;
  text-align: center;
  font-size: 20px;
  color: #1d3b5c;
}
.subtitle {
  margin: 6px 0 24px;
  text-align: center;
  font-size: 12px;
  letter-spacing: 3px;
  color: #c0c4cc;
}
.submit-btn {
  width: 100%;
}
.tip {
  text-align: center;
  font-size: 12px;
  color: #909399;
  margin-top: 4px;
}
</style>
