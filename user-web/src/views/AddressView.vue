<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import EmptyState from '@/components/EmptyState.vue'
import {
  createAddress,
  deleteAddress,
  fetchAddresses,
  setDefaultAddress,
  updateAddress
} from '@/api/auth'
import { useToast } from '@/composables/useToast'

const router = useRouter()
const toast = useToast()

const list = ref([])
const loading = ref(false)
const editingId = ref(null)
const showForm = ref(false)
const saving = ref(false)

/** 字段与朱 A6/A7 一致：receiver_* + 校区/楼栋/房间（各 ≤20 字），detail 可选 */
const form = reactive({
  receiver_name: '',
  receiver_phone: '',
  campus: '',
  building: '',
  room: '',
  detail: '',
  is_default: false
})

function resetForm() {
  editingId.value = null
  Object.assign(form, {
    receiver_name: '',
    receiver_phone: '',
    campus: '',
    building: '',
    room: '',
    detail: '',
    is_default: false
  })
}

function openCreate() {
  resetForm()
  showForm.value = true
}

function openEdit(address) {
  resetForm()
  editingId.value = address.id
  Object.assign(form, {
    receiver_name: address.receiver_name ?? address.recipient_name ?? '',
    receiver_phone: address.receiver_phone ?? address.recipient_phone ?? '',
    // 旧夹具只有 address_line 时，把它放进校区栏，保证能通过必填校验
    campus: address.campus || address.address_line || '',
    building: address.building || '',
    room: address.room || '',
    detail: address.detail || '',
    is_default: Boolean(address.is_default)
  })
  showForm.value = true
}

async function load() {
  loading.value = true
  try {
    list.value = (await fetchAddresses()) || []
  } catch (error) {
    toast.error(error?.message || '地址加载失败')
  } finally {
    loading.value = false
  }
}

async function save() {
  // 前端先校验，避免发必然 40001 的请求
  if (!form.receiver_name.trim()) return toast.error('请填写收货人')
  if (form.receiver_name.trim().length > 20) return toast.error('收货人不能超过 20 字')
  if (!/^1[3-9]\d{9}$/.test(form.receiver_phone.trim())) return toast.error('请填写 11 位手机号')
  if (!form.campus.trim()) return toast.error('请填写校区')
  if (!form.building.trim()) return toast.error('请填写楼栋')
  if (!form.room.trim()) return toast.error('请填写房间号')
  if (form.detail.trim().length > 50) return toast.error('补充说明不能超过 50 字')

  saving.value = true
  try {
    const payload = {
      receiver_name: form.receiver_name.trim(),
      receiver_phone: form.receiver_phone.trim(),
      campus: form.campus.trim(),
      building: form.building.trim(),
      room: form.room.trim(),
      detail: form.detail.trim() || null,
      is_default: form.is_default
    }
    if (editingId.value) {
      await updateAddress(editingId.value, payload)
      toast.success('地址已更新')
    } else {
      await createAddress(payload)
      toast.success('地址已添加')
    }
    showForm.value = false
    resetForm()
    await load()
  } catch (error) {
    // 40003：地址超过 20 条
    toast.error(error?.message || '保存失败')
  } finally {
    saving.value = false
  }
}

async function makeDefault(address) {
  if (address.is_default) return
  try {
    await setDefaultAddress(address.id)
    await load()
    toast.success('已设为默认地址')
  } catch (error) {
    toast.error(error?.message || '设置失败')
  }
}

async function remove(address) {
  try {
    await deleteAddress(address.id)
    toast.success('地址已删除')
    await load()
  } catch (error) {
    toast.error(error?.message || '删除失败')
  }
}

onMounted(load)
</script>

<template>
  <div class="page">
    <div class="page-header">
      <button class="btn btn--plain btn--sm" type="button" @click="router.back()">返回</button>
      <div class="page-header__title">收货地址</div>
      <button class="btn btn--primary btn--sm" type="button" @click="openCreate">新增</button>
    </div>

    <EmptyState v-if="!loading && !list.length" text="还没有收货地址" hint="点右上角「新增」添加一条" />

    <div v-for="address in list" :key="address.id" class="address">
      <div class="address__head">
        <span class="address__name">{{ address.receiver_name ?? address.recipient_name }}</span>
        <span class="muted">{{ address.receiver_phone ?? address.recipient_phone }}</span>
        <span v-if="address.is_default" class="tag tag--info">默认</span>
      </div>
      <div class="address__line">{{ address.address_line }}</div>
      <div class="address__actions">
        <button v-if="!address.is_default" class="link" type="button" @click="makeDefault(address)">
          设为默认
        </button>
        <button class="link" type="button" @click="openEdit(address)">编辑</button>
        <button class="link link--danger" type="button" @click="remove(address)">删除</button>
      </div>
    </div>

    <div v-if="showForm" class="form-mask" @click.self="showForm = false">
      <div class="form-panel">
        <div class="form-panel__title">{{ editingId ? '编辑地址' : '新增地址' }}</div>
        <div class="field">
          <label class="field__label">收货人</label>
          <input v-model="form.receiver_name" class="input" maxlength="20" placeholder="姓名" />
        </div>
        <div class="field">
          <label class="field__label">手机号</label>
          <input
            v-model="form.receiver_phone"
            class="input"
            maxlength="11"
            inputmode="numeric"
            placeholder="11 位手机号"
          />
        </div>
        <div class="field-row">
          <div class="field">
            <label class="field__label">校区</label>
            <input v-model="form.campus" class="input" maxlength="20" placeholder="如：南区" />
          </div>
          <div class="field">
            <label class="field__label">楼栋</label>
            <input v-model="form.building" class="input" maxlength="20" placeholder="如：6 栋" />
          </div>
          <div class="field">
            <label class="field__label">房间号</label>
            <input v-model="form.room" class="input" maxlength="20" placeholder="如：302" />
          </div>
        </div>
        <div class="field">
          <label class="field__label">补充说明（可选）</label>
          <input v-model="form.detail" class="input" maxlength="50" placeholder="如：菜鸟驿站旁" />
        </div>
        <label class="checkbox">
          <input v-model="form.is_default" type="checkbox" />
          设为默认地址
        </label>
        <div class="form-panel__actions">
          <button class="btn btn--plain" type="button" @click="showForm = false">取消</button>
          <button class="btn btn--primary" type="button" :disabled="saving" @click="save">
            {{ saving ? '保存中…' : '保存' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.address {
  margin-top: 10px;
  padding: 12px;
  background: #fff;
}

.address__head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.address__name {
  font-size: 14px;
  font-weight: 600;
}

.address__line {
  margin-top: 6px;
  font-size: 13px;
  color: #646566;
}

.address__actions {
  display: flex;
  gap: 14px;
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid #f2f3f5;
}

.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: #646566;
  font-size: 12px;
  cursor: pointer;
}

.link--danger {
  color: #ee0a24;
}

.form-mask {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: flex-end;
  background: rgba(0, 0, 0, 0.35);
}

.form-panel {
  width: 100%;
  max-height: 82vh;
  padding: 16px;
  overflow-y: auto;
  border-radius: 14px 14px 0 0;
  background: #fff;
}

.form-panel__title {
  margin-bottom: 14px;
  font-size: 15px;
  font-weight: 600;
}

.form-panel__actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 8px;
}

.field-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.checkbox {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #646566;
}
</style>
