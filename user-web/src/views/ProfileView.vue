<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useToast } from '@/composables/useToast'

const router = useRouter()
const userStore = useUserStore()
const toast = useToast()

const loading = ref(false)

/** 资料编辑：只提交改动过的字段，其余由后端保持原值（朱 A3） */
const editing = ref(false)
const saving = ref(false)
const form = ref({ nickname: '', avatar_url: '', gender: 'UNKNOWN' })
/** 头像加载失败时回退到首字母，避免裂图常驻 */
const avatarFailed = ref(false)

const GENDER_OPTIONS = [
  { value: 'MALE', label: '男' },
  { value: 'FEMALE', label: '女' },
  { value: 'UNKNOWN', label: '保密' }
]

const displayName = computed(
  () => userStore.profile?.nickname || userStore.profile?.display_name || '未登录'
)

const entries = [
  { label: '我的订单', path: '/orders' },
  { label: '收货地址', path: '/address' },
  { label: '售后申请', path: '/aftersale' },
  { label: '消息中心', path: '/messages' },
  { label: 'AI 助手', path: '/assistant' }
]

function startEdit() {
  const profile = userStore.profile || {}
  form.value = {
    nickname: profile.nickname || profile.display_name || '',
    avatar_url: profile.avatar_url || '',
    gender: profile.gender || 'UNKNOWN'
  }
  editing.value = true
}

async function save() {
  const nickname = String(form.value.nickname || '').trim()
  if (!nickname) {
    toast.error('昵称不能为空')
    return
  }
  if (nickname.length > 20) {
    toast.error('昵称最长 20 个字符')
    return
  }

  const avatar = String(form.value.avatar_url || '').trim()
  const originalAvatar = String(userStore.profile?.avatar_url || '').trim()
  // 按钮是 type="button"，不触发 input[type=url] 的原生校验，这里自己兜住
  if (avatar && !/^(https?:\/\/|\/)/i.test(avatar)) {
    toast.error('头像需为 http(s) 链接或站内路径')
    return
  }

  const payload = { nickname, gender: form.value.gender }
  // 后端按「字段 != null」判断是否更新，传空串会把库里的 NULL 覆写成 ""；
  // 所以仅在头像确有变化时才带上该字段（清空头像时传空串以生效）
  if (avatar !== originalAvatar) payload.avatar_url = avatar

  saving.value = true
  try {
    await userStore.updateProfile(payload)
    avatarFailed.value = false
    toast.success('资料已更新')
    editing.value = false
  } catch (error) {
    toast.error(error?.message || '保存失败')
  } finally {
    saving.value = false
  }
}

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
      <img
        v-if="userStore.profile?.avatar_url && !avatarFailed"
        class="avatar avatar--img"
        :src="userStore.profile.avatar_url"
        alt="头像"
        @error="avatarFailed = true"
      />
      <div v-else class="avatar">{{ displayName.slice(0, 1) }}</div>
      <div class="profile-head__info">
        <div class="profile-head__name">{{ displayName }}</div>
        <div class="muted">
          <template v-if="userStore.profile">
            学号 {{ userStore.profile.student_no }}<template v-if="userStore.profile.role"> · {{ userStore.profile.role }}</template>
          </template>
          <template v-else>登录后查看个人信息</template>
        </div>
      </div>
      <button
        v-if="userStore.profile"
        class="btn btn--plain btn--sm profile-head__edit"
        type="button"
        @click="startEdit"
      >
        {{ editing ? '编辑中' : '编辑资料' }}
      </button>
    </div>

    <!-- 资料编辑：只放后端支持的三个字段 -->
    <div v-if="editing" class="section">
      <div class="section__body form">
        <label class="form__row">
          <span class="form__label">昵称</span>
          <input v-model="form.nickname" class="form__input" type="text" maxlength="20" placeholder="1-20 个字符" />
        </label>
        <label class="form__row">
          <span class="form__label">性别</span>
          <select v-model="form.gender" class="form__input">
            <option v-for="option in GENDER_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </label>
        <label class="form__row">
          <span class="form__label">头像地址</span>
          <input
            v-model="form.avatar_url"
            class="form__input"
            type="url"
            maxlength="255"
            placeholder="留空则使用默认头像"
          />
        </label>
        <div class="form__actions">
          <button class="btn btn--plain btn--sm" type="button" :disabled="saving" @click="editing = false">
            取消
          </button>
          <button class="btn btn--primary btn--sm" type="button" :disabled="saving" @click="save">
            {{ saving ? '保存中…' : '保存' }}
          </button>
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
      资料修改走 PUT /users/me，只支持昵称、头像地址与性别三项；改密码与学号认证仍在后续批次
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
  background: var(--color-tint);
  color: var(--color-primary);
  font-size: 20px;
  font-weight: 600;
}

.profile-head__name {
  font-size: 16px;
  font-weight: 600;
}

.avatar--img {
  object-fit: cover;
  background: #f2f3f5;
}

.profile-head__edit {
  margin-left: auto;
  flex: none;
}

.form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.form__row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.form__label {
  flex: none;
  width: 64px;
  color: #646566;
  font-size: 13px;
}

.form__input {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid #ebedf0;
  border-radius: 6px;
  font-size: 14px;
  background: #fff;
  color: #323233;
}

.form__actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 2px;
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
