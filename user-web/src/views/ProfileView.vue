<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useToast } from '@/composables/useToast'

const router = useRouter()
const userStore = useUserStore()
const toast = useToast()

const loading = ref(false)

const entries = [
  { label: '我的订单', path: '/orders' },
  { label: '收货地址', path: '/address' },
  { label: '售后申请', path: '/aftersale' },
  { label: '消息中心', path: '/messages' }
]

async function load() {
  loading.value = true
  try {
    await userStore.loadProfile()
  } catch (error) {
    toast.error(error?.message || '个人信息加载失败')
  } finally {
    loading.value = false
  }
}

function logout() {
  userStore.logout()
  toast.success('已退出登录')
  router.replace('/login')
}

onMounted(() => {
  if (!userStore.profile) load()
})
</script>

<template>
  <div class="page">
    <div class="profile-head">
      <div class="avatar">{{ (userStore.profile?.nickname || userStore.profile?.display_name || '游').slice(0, 1) }}</div>
      <div class="profile-head__info">
        <div class="profile-head__name">
          {{ userStore.profile?.nickname || userStore.profile?.display_name || '未登录' }}
        </div>
        <div class="muted">
          <template v-if="userStore.profile">
            学号 {{ userStore.profile.student_no }}<template v-if="userStore.profile.role"> · {{ userStore.profile.role }}</template>
          </template>
          <template v-else>登录后查看个人信息</template>
        </div>
      </div>
    </div>

    <div class="section">
      <button
        v-for="entry in entries"
        :key="entry.path"
        class="entry"
        type="button"
        @click="router.push(entry.path)"
      >
        <span>{{ entry.label }}</span>
        <span class="entry__arrow">›</span>
      </button>
    </div>

    <div class="section">
      <div class="section__body">
        <button class="btn btn--block btn--plain" type="button" @click="logout">退出登录</button>
      </div>
    </div>

    <p class="muted foot-note">
      个人中心首版只做展示与入口；修改资料、改密码、学号认证朱列为后续批次，未纳入本版
    </p>
  </div>
</template>

<style scoped>
.profile-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 20px 16px;
  background: #fff;
}

.avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: #ffecee;
  color: #ee0a24;
  font-size: 20px;
  font-weight: 600;
}

.profile-head__name {
  font-size: 16px;
  font-weight: 600;
}

.entry {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 14px 16px;
  border: 0;
  border-bottom: 1px solid #f2f3f5;
  background: #fff;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
}

.entry:last-child {
  border-bottom: 0;
}

.entry__arrow {
  color: #c8c9cc;
  font-size: 18px;
  line-height: 1;
}

.foot-note {
  padding: 12px 16px;
  line-height: 1.6;
}
</style>
