<template>
  <HukouServiceShell business-title="新生儿落户" progress-service-type="NEWBORN_REGISTRATION">
    <template #business>
      <p v-if="flowError" class="error-banner">{{ flowError }}</p>

      <section class="card form-card">
        <div class="card-header">
          <span class="card-title">1. 预填信息</span>
        </div>
        <div class="form-grid">
          <label class="field">
            <span class="label">新生儿姓名</span>
            <input v-model="babyName" class="input" type="text" maxlength="50" placeholder="与出生医学证明一致" />
          </label>
          <label class="field">
            <span class="label">出生日期</span>
            <input v-model="babyBirthDate" class="input" type="date" />
          </label>
          <label class="field">
            <span class="label">性别</span>
            <select v-model="babyGender" class="input">
              <option value="">请选择</option>
              <option value="MALE">男</option>
              <option value="FEMALE">女</option>
            </select>
          </label>
          <label class="field full">
            <span class="label">出生医学证明编号</span>
            <input v-model="birthCertNo" class="input" type="text" maxlength="40" />
          </label>
          <label class="field">
            <span class="label">父亲姓名</span>
            <input v-model="fatherName" class="input" type="text" maxlength="50" />
          </label>
          <label class="field">
            <span class="label">父亲身份证号</span>
            <input v-model="fatherIdNumber" class="input" type="text" maxlength="18" />
          </label>
          <label class="field">
            <span class="label">母亲姓名</span>
            <input v-model="motherName" class="input" type="text" maxlength="50" />
          </label>
          <label class="field">
            <span class="label">母亲身份证号</span>
            <input v-model="motherIdNumber" class="input" type="text" maxlength="18" />
          </label>
          <label class="field full">
            <span class="label">拟落户地址</span>
            <input v-model="intendedHouseholdAddress" class="input" type="text" maxlength="200" />
          </label>
        </div>
        <div class="actions actions-row">
          <button type="button" class="secondary-btn" :disabled="loading" @click="resetPrefill">
            重置
          </button>
          <button type="button" class="primary-btn" :disabled="loading" @click="onPrefill">
            {{ loading && !application ? '提交中…' : '提交预填' }}
          </button>
        </div>
      </section>

      <section v-if="application" class="card form-card">
        <div class="card-header">
          <span class="card-title">2. 线上预约</span>
        </div>
        <p class="hint-line">
          预受理号：<strong>{{ application.applicationNo || `ID-${application.id}` }}</strong>
          · 状态：{{ hukouStatusLabel(application.status) }}
        </p>
        <HukouAppointmentPicker
          v-model:appointment-date="appointmentDate"
          v-model:appointment-time-slot="appointmentTimeSlot"
          v-model:appointment-office="appointmentOffice"
          variant="household"
        />
        <div class="actions">
          <button type="button" class="primary-btn" :disabled="loading" @click="onAppointment">
            {{ loading ? '提交中…' : '提交预约' }}
          </button>
        </div>
      </section>

      <section class="tip-section">
        线上仅收集信息与预约，窗口审核以现场材料为准。可点击左侧「进度查询」查看办件状态。
      </section>
    </template>
  </HukouServiceShell>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HttpError } from '@/api/client'
import HukouAppointmentPicker from '@/components/hukou/HukouAppointmentPicker.vue'
import {
  getAvailableSlotsForYmd,
  getMockOffices,
  getSuggestedAppointmentDateYmd,
  validateHukouMockAppointment,
} from '@/constants/hukouAppointmentMock'
import { hukouStatusLabel } from '@/api/hukouImmigration'
import { useHukouApplicationFlow } from '@/composables/useHukouApplicationFlow'
import { useAuth } from '@/composables/useAuth'
import HukouServiceShell from './HukouServiceShell.vue'

const router = useRouter()
const route = useRoute()
const { logout } = useAuth()

const { application, loading, error: flowError, submitPrefill, submitAppointment } =
  useHukouApplicationFlow('NEWBORN_REGISTRATION')

const babyName = ref('')
const babyBirthDate = ref('')
const babyGender = ref('')
const birthCertNo = ref('')
const fatherName = ref('')
const fatherIdNumber = ref('')
const motherName = ref('')
const motherIdNumber = ref('')
const intendedHouseholdAddress = ref('')
const appointmentDate = ref('')
const appointmentTimeSlot = ref('')
const appointmentOffice = ref(getMockOffices('household')[0] ?? '')

function validatePrefill(): string | null {
  if (!babyName.value.trim()) return '请填写新生儿姓名'
  if (!babyBirthDate.value) return '请选择出生日期'
  if (!babyGender.value) return '请选择性别'
  if (!birthCertNo.value.trim()) return '请填写出生医学证明编号'
  if (!fatherName.value.trim() || !fatherIdNumber.value.trim()) return '请完整填写父亲信息'
  if (!motherName.value.trim() || !motherIdNumber.value.trim()) return '请完整填写母亲信息'
  if (!intendedHouseholdAddress.value.trim()) return '请填写拟落户地址'
  return null
}

function resetPrefill() {
  babyName.value = ''
  babyBirthDate.value = ''
  babyGender.value = ''
  birthCertNo.value = ''
  fatherName.value = ''
  fatherIdNumber.value = ''
  motherName.value = ''
  motherIdNumber.value = ''
  intendedHouseholdAddress.value = ''
  flowError.value = ''
}

async function onPrefill() {
  const msg = validatePrefill()
  if (msg) {
    flowError.value = msg
    return
  }
  flowError.value = ''
  try {
    await submitPrefill({
      babyName: babyName.value.trim(),
      babyBirthDate: babyBirthDate.value,
      babyGender: babyGender.value,
      birthCertNo: birthCertNo.value.trim(),
      fatherName: fatherName.value.trim(),
      fatherIdNumber: fatherIdNumber.value.trim(),
      motherName: motherName.value.trim(),
      motherIdNumber: motherIdNumber.value.trim(),
      intendedHouseholdAddress: intendedHouseholdAddress.value.trim(),
    })
    // 预填提交成功后清空预填内容（办件已生成，预约信息单独维护）
    resetPrefill()
    appointmentDate.value = getSuggestedAppointmentDateYmd()
    const slots = getAvailableSlotsForYmd(appointmentDate.value)
    appointmentTimeSlot.value = slots[0]?.value ?? ''
    appointmentOffice.value = getMockOffices('household')[0] ?? appointmentOffice.value
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      logout()
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
  }
}

async function onAppointment() {
  const apptErr = validateHukouMockAppointment(
    appointmentDate.value,
    appointmentTimeSlot.value,
    appointmentOffice.value,
  )
  if (apptErr) {
    flowError.value = apptErr
    return
  }
  flowError.value = ''
  try {
    await submitAppointment({
      appointmentDate: appointmentDate.value,
      appointmentTimeSlot: appointmentTimeSlot.value,
      appointmentOffice: appointmentOffice.value,
    })
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      logout()
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
    }
  }
}
</script>

<style scoped>
.card {
  background: #fff;
  border-radius: 12px;
  padding: 12px 14px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}

.card-header {
  margin-bottom: 10px;
}

.card-title {
  font-size: 15px;
  font-weight: 600;
  color: #333;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px 12px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field.full {
  grid-column: 1 / -1;
}

.label {
  font-size: 12px;
  color: #666;
}

.input {
  border: 1px solid #e5e5e5;
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 14px;
}

.actions {
  margin-top: 12px;
}

.actions-row {
  display: flex;
  gap: 10px;
}

.primary-btn {
  flex: 1;
  padding: 10px;
  border: none;
  border-radius: 10px;
  background: linear-gradient(135deg, #2563eb, #1d4ed8);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}

.secondary-btn {
  flex: 1;
  padding: 10px;
  border-radius: 10px;
  border: 1px solid #d1d5db;
  background: #fff;
  color: #333;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}

.secondary-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.primary-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.error-banner {
  margin: 0;
  padding: 8px 12px;
  border-radius: 8px;
  background: rgba(220, 38, 38, 0.08);
  color: #b91c1c;
  font-size: 13px;
}

.hint-line {
  font-size: 13px;
  color: #555;
  margin: 0 0 10px;
}

.tip-section {
  font-size: 11px;
  color: #999;
  text-align: center;
}
</style>
