import type { QueryParams } from './client'
import { getJson, postJson, unwrapApiData } from './client'

export type Paged<T> = {
  list: T[]
  total: number
}

export type HukouServiceType =
  | 'NEWBORN_REGISTRATION'
  | 'HOUSEHOLD_MIGRATION'
  | 'PASSPORT_APPLICATION'

export type HukouApplication = {
  id: number
  applicationNo?: string | null
  serviceType: HukouServiceType
  status: string
  appointmentDate?: string | null
  appointmentTimeSlot?: string | null
  appointmentOffice?: string | null
  prefillDetail: Record<string, unknown>
  remark?: string | null
  submittedAt?: string | null
  appointmentSubmittedAt?: string | null
  createdAt?: string | null
  updatedAt?: string | null
}

const STATUS_LABELS: Record<string, string> = {
  DRAFT: '草稿',
  PREFILL_SUBMITTED: '已预填，待预约',
  APPOINTMENT_BOOKED: '已预约',
  PROCESSING: '窗口办理中',
  COMPLETED: '已办结',
  CANCELLED: '已取消',
  REJECTED: '不予受理',
}

export function hukouStatusLabel(code: string): string {
  return STATUS_LABELS[code] || code
}

export function hukouServiceTypeLabel(t: HukouServiceType): string {
  switch (t) {
    case 'NEWBORN_REGISTRATION':
      return '新生儿落户'
    case 'HOUSEHOLD_MIGRATION':
      return '户口迁移'
    case 'PASSPORT_APPLICATION':
      return '护照申办'
    default:
      return t
  }
}

export async function createHukouApplication(body: {
  serviceType: HukouServiceType
  prefillDetail: Record<string, unknown>
}): Promise<HukouApplication> {
  const res = await postJson<typeof body, HukouApplication>('/api/v1/hukou/applications', body)
  return unwrapApiData(res)
}

export async function bookHukouAppointment(
  id: number,
  body: {
    appointmentDate: string
    appointmentTimeSlot: string
    appointmentOffice: string
  },
): Promise<HukouApplication> {
  const res = await postJson<typeof body, HukouApplication>(
    `/api/v1/hukou/applications/${id}/appointment`,
    body,
  )
  return unwrapApiData(res)
}

export async function fetchHukouApplications(params?: {
  serviceType?: HukouServiceType
  page?: number
  pageSize?: number
}): Promise<Paged<HukouApplication>> {
  const res = await getJson<Paged<HukouApplication>>('/api/v1/hukou/applications', params as QueryParams)
  return unwrapApiData(res)
}

export async function fetchHukouApplication(id: number): Promise<HukouApplication> {
  const res = await getJson<HukouApplication>(`/api/v1/hukou/applications/${id}`)
  return unwrapApiData(res)
}

/** 按受理号或办件 id 查询（需属于当前用户） */
export async function lookupHukouApplication(params: {
  applicationNo?: string
  id?: number
}): Promise<HukouApplication> {
  const res = await getJson<HukouApplication>('/api/v1/hukou/applications/lookup', params as QueryParams)
  return unwrapApiData(res)
}
