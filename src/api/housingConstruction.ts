import type { QueryParams } from './client'
import { getJson, postJson, unwrapApiData } from './client'

export type Paged<T> = {
  list: T[]
  total: number
}

const HF_MOCK_LOANS_KEY = 'gss:housingFund:mockLoans'
const RE_MOCK_PROPERTIES_KEY = 'gss:realEstate:mockProperties'

function isLikelyMissingBackend(e: unknown): boolean {
  // fetch 断网/后端未启动常见为 TypeError；也可能是代理到 8080 失败导致的浏览器错误信息
  if (e instanceof TypeError) return true
  const msg = e instanceof Error ? e.message : String(e)
  return /Failed to fetch|fetch failed|NetworkError|ECONNREFUSED|502|503|504|404/i.test(msg)
}

function readMockLoans(): HousingFundLoan[] {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(HF_MOCK_LOANS_KEY) : null
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed as HousingFundLoan[]
  } catch {
    return []
  }
}

function writeMockLoans(list: HousingFundLoan[]) {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(HF_MOCK_LOANS_KEY, JSON.stringify(list))
  } catch {
    // ignore
  }
}

function readMockRealEstateProperties(): RealEstateProperty[] {
  try {
    const raw =
      typeof localStorage !== 'undefined' ? localStorage.getItem(RE_MOCK_PROPERTIES_KEY) : null
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed as RealEstateProperty[]
  } catch {
    return []
  }
}

function writeMockRealEstateProperties(list: RealEstateProperty[]) {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(RE_MOCK_PROPERTIES_KEY, JSON.stringify(list))
  } catch {
    // ignore
  }
}

function ensureSeedMockLoan(list: HousingFundLoan[]): HousingFundLoan[] {
  if (list.length > 0) return list
  const now = new Date().toISOString()
  const seed: HousingFundLoan = {
    id: 1,
    loanNo: `HF${Date.now()}`,
    amount: '320000.00',
    years: 20,
    annualRate: '3.25%',
    status: 'REPAYING',
    createdAt: now,
  }
  const next = [seed]
  writeMockLoans(next)
  return next
}

function normalizePagedResult<T>(data: unknown): Paged<T> {
  if (data && typeof data === 'object') {
    const d = data as Record<string, unknown>
    if (Array.isArray(d.list)) {
      return {
        list: d.list as T[],
        total: typeof d.total === 'number' ? d.total : (d.list as unknown[]).length,
      }
    }
    if (Array.isArray(d.records)) {
      return {
        list: d.records as T[],
        total: typeof d.total === 'number' ? d.total : (d.records as unknown[]).length,
      }
    }
    if (Array.isArray(d.items)) {
      return {
        list: d.items as T[],
        total: typeof d.total === 'number' ? d.total : (d.items as unknown[]).length,
      }
    }
    if (Array.isArray(d.rows)) {
      return {
        list: d.rows as T[],
        total: typeof d.total === 'number' ? d.total : (d.rows as unknown[]).length,
      }
    }
  }
  if (Array.isArray(data)) {
    return { list: data as T[], total: data.length }
  }
  return { list: [], total: 0 }
}

export type HousingFundAccount = {
  accountNo: string
  accountStatus: string
  balance: string
  baseCity: string | { code?: string; name?: string }
  monthlyContribution: string
  updatedAt?: string | null
}

export type HousingFundWithdrawal = {
  id: number
  withdrawalNo: string
  amount: string
  reason: string
  status: string
  createdAt?: string | null
}

export type HousingFundLoan = {
  id: number
  loanNo: string
  amount: string
  years: number
  annualRate: string
  status: string
  createdAt?: string | null
}

export async function fetchHousingFundAccount(): Promise<HousingFundAccount> {
  const res = await getJson<HousingFundAccount>('/api/v1/housing-fund/account')
  return unwrapApiData(res)
}

export async function fetchHousingFundWithdrawals(params?: {
  page?: number
  pageSize?: number
}): Promise<Paged<HousingFundWithdrawal>> {
  const res = await getJson<Paged<HousingFundWithdrawal>>(
    '/api/v1/housing-fund/withdrawals/query',
    params as QueryParams,
  )
  return unwrapApiData(res)
}

export async function createHousingFundWithdrawal(body: {
  amount: string
  reason: string
  bankCardNo: string
}): Promise<HousingFundWithdrawal> {
  const res = await postJson<typeof body, HousingFundWithdrawal>('/api/v1/housing-fund/withdrawals/apply', body)
  return unwrapApiData(res)
}

export async function fetchHousingFundLoans(params?: {
  page?: number
  pageSize?: number
}): Promise<Paged<HousingFundLoan>> {
  try {
    const res = await getJson<unknown>('/api/v1/housing-fund/loans/query', params as QueryParams)
    const data = unwrapApiData(res)
    const normalized = normalizePagedResult<HousingFundLoan>(data)
    if (normalized.list.length > 0 || !params?.pageSize) return normalized

    // 兼容部分后端的分页参数命名：pageNum/size
    const altQuery: QueryParams = {
      pageNum: params.page ?? 1,
      size: params.pageSize,
    }
    const res2 = await getJson<unknown>('/api/v1/housing-fund/loans/query', altQuery)
    return normalizePagedResult<HousingFundLoan>(unwrapApiData(res2))
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    const page = params?.page ?? 1
    const pageSize = params?.pageSize ?? 20
    const all = ensureSeedMockLoan(readMockLoans())
      .slice()
      .sort((a, b) => (b.id ?? 0) - (a.id ?? 0))
    const start = (page - 1) * pageSize
    return { list: all.slice(start, start + pageSize), total: all.length }
  }
}

export async function createHousingFundLoan(body: {
  amount: string
  years: number
  purpose: string
  propertyAddress: string
}): Promise<HousingFundLoan> {
  try {
    const res = await postJson<typeof body, HousingFundLoan>('/api/v1/housing-fund/loans/apply', body)
    return unwrapApiData(res)
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    const all = readMockLoans()
    const hasActive = all.some(r => ['SUBMITTED', 'APPROVED', 'REPAYING'].includes(r.status))
    if (hasActive) {
      throw new Error('你当前已有一笔公积金贷款在办理/还款中，暂不可重复申请。')
    }
    const now = new Date().toISOString()
    const nextId = all.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1
    const created: HousingFundLoan = {
      id: nextId,
      loanNo: `HF${Date.now()}`,
      amount: body.amount,
      years: body.years,
      annualRate: '3.25%',
      status: 'SUBMITTED',
      createdAt: now,
    }
    const next = [created, ...all]
    writeMockLoans(next)
    return created
  }
}

export type RealEstateProperty = {
  id: number
  certificateNo: string
  cityCode: string
  cityName: string
  districtName?: string | null
  address: string
  areaSquareMeters: string
  ownershipType: string
  acquiredDate?: string | null
  createdAt?: string | null
}

export async function fetchRealEstateProperties(): Promise<Paged<RealEstateProperty>> {
  try {
    const res = await getJson<unknown>('/api/v1/real-estate/properties')
    const data = unwrapApiData(res)
    return normalizePagedResult<RealEstateProperty>(data)
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    const all = readMockRealEstateProperties()
      .slice()
      .sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0))
    return { list: all, total: all.length }
  }
}

export async function createRealEstateProperty(body: {
  certificateNo: string
  cityCode: string
  cityName: string
  districtName?: string
  address: string
  areaSquareMeters: string
  ownershipType: string
  acquiredDate?: string
}): Promise<RealEstateProperty> {
  try {
    const res = await postJson<typeof body, RealEstateProperty>('/api/v1/real-estate/properties', body)
    return unwrapApiData(res)
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    const all = readMockRealEstateProperties()
    const nextId = all.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1
    const now = new Date().toISOString()
    const created: RealEstateProperty = {
      id: nextId,
      certificateNo: body.certificateNo,
      cityCode: body.cityCode,
      cityName: body.cityName,
      districtName: body.districtName ?? null,
      address: body.address,
      areaSquareMeters: body.areaSquareMeters,
      ownershipType: body.ownershipType,
      acquiredDate: body.acquiredDate ?? null,
      createdAt: now,
    }
    const next = [created, ...all]
    writeMockRealEstateProperties(next)
    return created
  }
}

export type AffordableHousingApplication = {
  id: number
  applicationNo: string
  status: string
  applyCityName?: string | null
  faceVerifyStatus: string
  propertyCheckPassed: boolean
  housingFundBalanceSnapshot: string
  housingFundThreshold: string
  eligibilityResult: string
  reason?: string | null
  createdAt?: string | null
}

export async function createAffordableHousingApplication(body: {
  idNumber: string
  cityName: string
  cityCode?: string
}): Promise<AffordableHousingApplication> {
  const res = await postJson<typeof body, AffordableHousingApplication>(
    '/api/v1/affordable-housing/applications',
    body,
  )
  return unwrapApiData(res)
}

export async function fetchAffordableHousingApplications(params?: {
  page?: number
  pageSize?: number
}): Promise<Paged<AffordableHousingApplication>> {
  const res = await getJson<unknown>('/api/v1/affordable-housing/applications', params as QueryParams)
  const data = unwrapApiData(res)
  return normalizePagedResult<AffordableHousingApplication>(data)
}

export function housingFundLoanStatusLabel(status: string): string {
  const m: Record<string, string> = {
    SUBMITTED: '已提交',
    APPROVED: '已审批通过',
    REJECTED: '已驳回',
    REPAYING: '还款中',
    CLOSED: '已结清',
  }
  return m[status] ?? status
}

export function housingFundWithdrawalStatusLabel(status: string): string {
  const m: Record<string, string> = {
    SUBMITTED: '已提交',
    UNDER_REVIEW: '审核中',
    APPROVED: '已通过',
    REJECTED: '已驳回',
    PAID: '已发放',
    CANCELLED: '已撤销',
  }
  return m[status] ?? status
}

export function affordableEligibilityLabel(v: string): string {
  const m: Record<string, string> = {
    ELIGIBLE: '符合申请条件',
    NOT_ELIGIBLE: '不符合申请条件',
    PENDING: '待审核',
  }
  return m[v] ?? v
}
