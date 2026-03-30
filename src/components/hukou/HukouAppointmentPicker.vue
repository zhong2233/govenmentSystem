<template>
  <div class="hk-appt">
    <p class="policy-hint">
      预约时间为模拟数据：仅<strong>工作日</strong>可选；时段为工作小时
      <span class="nowrap">09:00–12:00</span>、<span class="nowrap">13:00–17:00</span>（按小时分段，选择「今天」时会自动去掉已过期时段）。
    </p>
    <div class="form-grid">
      <label class="field">
        <span class="label">预约日期</span>
        <input v-model="appointmentDate" class="input" type="date" :min="minSelectable" @change="onDateChange" />
      </label>
      <label class="field">
        <span class="label">预约时段</span>
        <select v-model="appointmentTimeSlot" class="input" :disabled="!slotOptions.length">
          <option value="">{{ slotOptions.length ? '请选择时段' : '请先选择有效工作日' }}</option>
          <option v-for="s in slotOptions" :key="s.value" :value="s.value">{{ s.label }}</option>
        </select>
      </label>
      <label class="field full">
        <span class="label">办事网点</span>
        <select v-model="appointmentOffice" class="input">
          <option v-for="o in offices" :key="o" :value="o">{{ o }}</option>
        </select>
      </label>
    </div>
    <p v-if="weekdayWarning" class="warn-banner">{{ weekdayWarning }}</p>
    <p v-else-if="noSlotTodayHint" class="warn-banner">{{ noSlotTodayHint }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import {
  getAvailableSlotsForYmd,
  getMinSelectableDateYmd,
  getMockOffices,
  isWeekdayYmd,
  type HukouAppointmentVariant,
} from '@/constants/hukouAppointmentMock'

const props = defineProps<{
  variant: HukouAppointmentVariant
}>()

const appointmentDate = defineModel<string>('appointmentDate', { required: true })
const appointmentTimeSlot = defineModel<string>('appointmentTimeSlot', { required: true })
const appointmentOffice = defineModel<string>('appointmentOffice', { required: true })

const minSelectable = computed(() => getMinSelectableDateYmd())

const offices = computed(() => getMockOffices(props.variant))

const slotOptions = computed(() => getAvailableSlotsForYmd(appointmentDate.value))

const weekdayWarning = computed(() => {
  const d = appointmentDate.value
  if (!d) return ''
  if (!isWeekdayYmd(d)) return '所选日期为周末或无效，请选择周一至周五。'
  return ''
})

const noSlotTodayHint = computed(() => {
  if (weekdayWarning.value) return ''
  if (!appointmentDate.value || !isWeekdayYmd(appointmentDate.value)) return ''
  if (slotOptions.value.length) return ''
  return '该日已无可用工作时段（或今日时段已截止），请更换其他工作日。'
})

function onDateChange() {
  syncTimeSlotToOptions()
}

function syncTimeSlotToOptions() {
  const opts = slotOptions.value
  if (!opts.length) {
    appointmentTimeSlot.value = ''
    return
  }
  if (!opts.some(o => o.value === appointmentTimeSlot.value)) {
    appointmentTimeSlot.value = opts[0]?.value ?? ''
  }
}

watch(
  () => [appointmentDate.value, props.variant] as const,
  () => {
    const first = offices.value[0]
    if (first && !offices.value.includes(appointmentOffice.value)) {
      appointmentOffice.value = first
    }
  },
)

watch(slotOptions, () => syncTimeSlotToOptions(), { immediate: true })

watch(
  () => props.variant,
  v => {
    const list = getMockOffices(v)
    const first = list[0]
    if (first && !list.includes(appointmentOffice.value)) {
      appointmentOffice.value = first
    }
  },
)
</script>

<style scoped>
.hk-appt {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.policy-hint {
  margin: 0;
  font-size: 12px;
  color: #64748b;
  line-height: 1.45;
}

.nowrap {
  white-space: nowrap;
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

.warn-banner {
  margin: 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(234, 179, 8, 0.12);
  color: #a16207;
  font-size: 12px;
}
</style>
