import type { QueryParams } from './client'
import { getJson, unwrapApiData } from './client'

/** 分页列表通用形态 */
export type Paged<T> = {
  list: T[]
  total: number
}

/** 4.1 缴费记录 */
export type MedicalPayment = {
  id: number
  periodMonth: string
  baseAmount: number
  personalAmount: number
  companyAmount: number
  totalAmount: number
  payStatus: string
  createdAt: string
}

/** 4.2 就医记录 */
export type MedicalVisit = {
  id: number
  visitDate: string
  hospitalName: string
  visitType: string
  totalCost: number
  selfPay: number
  insurancePay: number
  createdAt: string
}

/** 4.3 账户明细 */
export type MedicalAccountDetail = {
  id: number
  bizTime: string
  bizType: string
  amount: number
  balance: number
  remark?: string
  createdAt: string
}

export type MedicalAccountDetailsData = Paged<MedicalAccountDetail> & {
  /** 当前用户最新一条明细的余额 */
  latestBalance?: string
}

export type MedicalPaymentsParams = {
  startMonth?: string
  endMonth?: string
  page?: number
  pageSize?: number
}

export type MedicalVisitsParams = {
  startDate?: string
  endDate?: string
  page?: number
  pageSize?: number
}

export type MedicalAccountDetailsParams = {
  startTime?: string
  endTime?: string
  bizType?: string
  page?: number
  pageSize?: number
}

/** 4.4 医保报销主单 */
export type MedicalReimbursementClaim = {
  id: number
  claimNo: string
  hospitalName?: string
  visitDate?: string
  submitTime?: string
  estimatedAmount?: number
  approvedAmount?: number | null
  status: string
  createdAt?: string
  updatedAt?: string
}

/** 列表项中的节点（无 claimId） */
export type MedicalReimbursementStepList = {
  id: number
  stepCode: string
  stepName?: string
  stepStatus: string
  stepTime?: string | null
  remark?: string | null
}

/** 详情中的节点（含 claimId） */
export type MedicalReimbursementStep = MedicalReimbursementStepList & {
  claimId?: number
}

export type MedicalReimbursementListRow = {
  claim: MedicalReimbursementClaim
  steps: MedicalReimbursementStepList[]
}

export type MedicalReimbursementsParams = {
  claimNo?: string
  visitDateStart?: string
  visitDateEnd?: string
  submitTimeStart?: string
  submitTimeEnd?: string
  status?: string
  page?: number
  pageSize?: number
  includeSteps?: boolean
}

export type MedicalReimbursementsData = {
  list: MedicalReimbursementListRow[]
  total: number
}

/** 环节排序（与 api-design 一致） */
export const REIMBURSEMENT_STEP_ORDER: Record<string, number> = {
  SUBMIT: 1,
  ACCEPT: 2,
  REVIEW: 3,
  CALCULATE: 4,
  PAY: 5,
  DONE: 6,
}

function normalizeClaim(raw: Record<string, unknown>): MedicalReimbursementClaim {
  return {
    id: Number(raw.id),
    claimNo: String(raw.claimNo ?? raw.claim_no ?? ''),
    hospitalName: optStr(raw.hospitalName ?? raw.hospital_name),
    visitDate: optStr(raw.visitDate ?? raw.visit_date),
    submitTime: optStr(raw.submitTime ?? raw.submit_time),
    estimatedAmount: optNum(raw.estimatedAmount ?? raw.estimated_amount),
    approvedAmount:
      raw.approvedAmount === null || raw.approved_amount === null
        ? null
        : optNum(raw.approvedAmount ?? raw.approved_amount),
    status: String(raw.status ?? ''),
    createdAt: optStr(raw.createdAt ?? raw.created_at),
    updatedAt: optStr(raw.updatedAt ?? raw.updated_at),
  }
}

function optStr(v: unknown): string | undefined {
  return typeof v === 'string' && v ? v : undefined
}

function optNum(v: unknown): number | undefined {
  if (v === null || v === undefined || v === '') return undefined
  const n = typeof v === 'number' ? v : parseFloat(String(v))
  return Number.isNaN(n) ? undefined : n
}

function normalizeStepList(raw: unknown): MedicalReimbursementStepList[] {
  if (!Array.isArray(raw)) return []
  return raw.map((item) => {
    const r = item as Record<string, unknown>
    return {
      id: Number(r.id),
      stepCode: String(r.stepCode ?? r.step_code ?? ''),
      stepName: optStr(r.stepName ?? r.step_name),
      stepStatus: String(r.stepStatus ?? r.step_status ?? 'PENDING'),
      stepTime: r.stepTime != null ? String(r.stepTime) : r.step_time != null ? String(r.step_time) : null,
      remark: r.remark != null ? String(r.remark) : null,
    }
  })
}

function sortSteps<T extends { stepCode: string }>(steps: T[]): T[] {
  return [...steps].sort(
    (a, b) => (REIMBURSEMENT_STEP_ORDER[a.stepCode] ?? 99) - (REIMBURSEMENT_STEP_ORDER[b.stepCode] ?? 99),
  )
}

function normalizeListPayload(data: unknown): MedicalReimbursementsData {
  if (data == null || typeof data !== 'object') {
    return { list: [], total: 0 }
  }
  const d = data as Record<string, unknown>
  const rows = Array.isArray(d.list) ? d.list : []
  const list: MedicalReimbursementListRow[] = []
  for (const row of rows) {
    const rr = row as Record<string, unknown>
    const claimRaw = rr.claim as Record<string, unknown> | undefined
    const claim = claimRaw ? normalizeClaim(claimRaw) : normalizeClaim(rr as Record<string, unknown>)
    if (!Number.isFinite(claim.id)) continue
    const steps = sortSteps(normalizeStepList(rr.steps))
    list.push({ claim, steps })
  }
  const total = typeof d.total === 'number' ? d.total : parseInt(String(d.total ?? 0), 10) || 0
  return { list, total }
}

function normalizeDetailPayload(data: unknown): { claim: MedicalReimbursementClaim; steps: MedicalReimbursementStep[] } {
  if (data == null || typeof data !== 'object') {
    throw new Error('报销详情数据为空')
  }
  const d = data as Record<string, unknown>
  const claimRaw = d.claim as Record<string, unknown>
  const claim = normalizeClaim(claimRaw ?? (d as Record<string, unknown>))
  const rawSteps = Array.isArray(d.steps) ? d.steps : []
  const steps: MedicalReimbursementStep[] = []
  for (const item of rawSteps) {
    const base = normalizeStepList([item])[0]
    if (!base) continue
    const r = item as Record<string, unknown>
    const cid = r.claimId ?? r.claim_id
    const parsed = cid != null ? Number(cid) : NaN
    const step: MedicalReimbursementStep = { ...base }
    if (Number.isFinite(parsed)) step.claimId = parsed
    steps.push(step)
  }
  return { claim, steps: sortSteps(steps) }
}

export async function fetchMedicalPayments(
  params?: MedicalPaymentsParams,
): Promise<Paged<MedicalPayment>> {
  const res = await getJson<Paged<MedicalPayment>>('/api/v1/medical/payments', params as QueryParams)
  return unwrapApiData(res)
}

export async function fetchMedicalVisits(
  params?: MedicalVisitsParams,
): Promise<Paged<MedicalVisit>> {
  const res = await getJson<Paged<MedicalVisit>>('/api/v1/medical/visits', params as QueryParams)
  return unwrapApiData(res)
}

export async function fetchMedicalAccountDetails(
  params?: MedicalAccountDetailsParams,
): Promise<MedicalAccountDetailsData> {
  const res = await getJson<MedicalAccountDetailsData>(
    '/api/v1/medical/account-details',
    params as QueryParams,
  )
  return unwrapApiData(res)
}

/** GET /api/v1/medical/reimbursements — 报销列表（含 steps） */
export async function fetchMedicalReimbursements(
  params?: MedicalReimbursementsParams,
): Promise<MedicalReimbursementsData> {
  const res = await getJson<unknown>('/api/v1/medical/reimbursements', params as QueryParams)
  const data = unwrapApiData(res)
  return normalizeListPayload(data)
}

/** GET /api/v1/medical/reimbursements/{claimId} — 详情 */
export async function fetchMedicalReimbursementDetail(
  claimId: number,
): Promise<{ claim: MedicalReimbursementClaim; steps: MedicalReimbursementStep[] }> {
  const res = await getJson<unknown>(`/api/v1/medical/reimbursements/${claimId}`)
  const data = unwrapApiData(res)
  return normalizeDetailPayload(data)
}

export function formatMoney(n: number | string | undefined): string {
  if (n === undefined || n === null || n === '') return '—'
  const num = typeof n === 'string' ? parseFloat(n) : n
  if (Number.isNaN(num)) return '—'
  return num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function payStatusLabel(status: string): string {
  const map: Record<string, string> = {
    PAID: '已到账',
    UNPAID: '未缴',
    PENDING: '处理中',
  }
  return map[status] ?? status
}

export function visitTypeLabel(type: string): string {
  const map: Record<string, string> = {
    OUTPATIENT: '门诊',
    INPATIENT: '住院',
    EMERGENCY: '急诊',
  }
  return map[type] ?? type
}

export function bizTypeLabel(type: string): string {
  const map: Record<string, string> = {
    IN: '划入',
    OUT: '支出',
  }
  return map[type] ?? type
}

/** 报销单整体状态展示 */
export function reimbursementClaimStatusLabel(status: string): string {
  const map: Record<string, string> = {
    SUBMITTED: '已提交',
    ACCEPTED: '已受理',
    REVIEWING: '审核中',
    APPROVED: '待拨付',
    PAID: '已拨付',
    REJECTED: '已驳回',
  }
  return map[status] ?? status
}
