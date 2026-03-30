import { ref } from 'vue'
import {
  bookHukouAppointment,
  createHukouApplication,
  type HukouApplication,
  type HukouServiceType,
} from '@/api/hukouImmigration'

export function useHukouApplicationFlow(serviceType: HukouServiceType) {
  const application = ref<HukouApplication | null>(null)
  const loading = ref(false)
  const error = ref('')

  async function submitPrefill(prefillDetail: Record<string, unknown>) {
    loading.value = true
    error.value = ''
    try {
      application.value = await createHukouApplication({ serviceType, prefillDetail })
    } catch (e) {
      application.value = null
      error.value = e instanceof Error ? e.message : '提交预填失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  async function submitAppointment(body: {
    appointmentDate: string
    appointmentTimeSlot: string
    appointmentOffice: string
  }) {
    const id = application.value?.id
    if (!id) {
      error.value = '请先提交预填信息'
      return
    }
    loading.value = true
    error.value = ''
    try {
      application.value = await bookHukouAppointment(id, body)
    } catch (e) {
      error.value = e instanceof Error ? e.message : '提交预约失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  function resetFlow() {
    application.value = null
    error.value = ''
  }

  return { application, loading, error, submitPrefill, submitAppointment, resetFlow }
}
