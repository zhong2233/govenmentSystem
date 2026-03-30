import type { QueryParams } from './client'
import { getBlobResult, getJson, unwrapApiData } from './client'

export type Paged<T> = {
  list: T[]
  total: number
}

/** 申报列表项（JSON 字段 camelCase；`declarationNo` 在库中为空时为 id 的字符串形式） */
export type PitDeclarationRecord = {
  id: number
  declarationNo: string
  taxYear: number
  incomeCategory: string
  filingStatus: string
  submittedAt?: string | null
  returnDetail?: Record<string, unknown> | null
}

export const PIT_DECL_DEFAULT_PAGE = 1
export const PIT_DECL_DEFAULT_PAGE_SIZE = 10
export const PIT_DECL_MAX_PAGE_SIZE = 200

export type PitDeclarationsParams = {
  taxYearFrom?: number
  taxYearTo?: number
  page?: number
  pageSize?: number
}

function normalizeDeclarationParams(params?: PitDeclarationsParams): PitDeclarationsParams {
  const page = Math.max(1, params?.page ?? PIT_DECL_DEFAULT_PAGE)
  const rawSize = params?.pageSize ?? PIT_DECL_DEFAULT_PAGE_SIZE
  const pageSize = Math.min(PIT_DECL_MAX_PAGE_SIZE, Math.max(1, rawSize))
  return {
    taxYearFrom: params?.taxYearFrom,
    taxYearTo: params?.taxYearTo,
    page,
    pageSize,
  }
}

/** 对应 `pit_tax_payment_items` 区间汇总 */
export type PitPaymentSummary = {
  totalPaid: string
  itemCount: number
}

export async function fetchPitDeclarations(
  params?: PitDeclarationsParams,
): Promise<Paged<PitDeclarationRecord>> {
  const q = normalizeDeclarationParams(params)
  const res = await getJson<Paged<PitDeclarationRecord>>('/api/v1/pit/declarations', q as QueryParams)
  return unwrapApiData(res)
}

export async function fetchPitPaymentSummary(params: {
  startDate: string
  endDate: string
}): Promise<PitPaymentSummary> {
  const res = await getJson<PitPaymentSummary>('/api/v1/pit/payments/summary', params as QueryParams)
  return unwrapApiData(res)
}

function parseFilenameFromContentDisposition(header: string | null): string | null {
  if (!header) return null
  const utf8 = /filename\*=UTF-8''([^;\n]+)/i.exec(header)
  if (utf8?.[1]) {
    try {
      return decodeURIComponent(utf8[1].trim())
    } catch {
      /* ignore */
    }
  }
  const quoted = /filename="([^"]+)"/i.exec(header)
  if (quoted?.[1]) return quoted[1].trim()
  const unquoted = /filename=([^;\s]+)/i.exec(header)
  if (unquoted?.[1]) return unquoted[1].replace(/^"|"$/g, '').trim()
  return null
}

/**
 * 完税证明 PDF：`Content-Type: application/pdf`；
 * 文件名优先取 `Content-Disposition`，否则为 `完税证明_YYYYMMDD_YYYYMMDD.pdf`（与接口默认 `pit-tax-certificate.pdf` 二选一由后端决定）。
 */
export async function fetchPitCertificatePdf(
  startDate: string,
  endDate: string,
): Promise<{ blob: Blob; fileName: string }> {
  const { blob, contentDisposition } = await getBlobResult('/api/v1/pit/certificate', {
    startDate,
    endDate,
  })
  const fromHeader = parseFilenameFromContentDisposition(contentDisposition)
  const fallback = `完税证明_${startDate.split('-').join('')}_${endDate.split('-').join('')}.pdf`
  const fileName = fromHeader ?? fallback
  return { blob, fileName }
}

const incomeCategoryLabels: Record<string, string> = {
  WAGE_SALARY: '工资薪金',
  LABOR_REMUNERATION: '劳务报酬',
  ROYALTY: '稿酬',
  LICENSE: '特许权使用费',
  BUSINESS: '经营所得',
  OTHER: '其他',
}

export function pitIncomeCategoryLabel(code: string): string {
  return incomeCategoryLabels[code] ?? code
}

const filingStatusLabels: Record<string, string> = {
  SUBMITTED: '已申报',
  SETTLED: '已办结',
  AMENDED: '已更正',
  PROCESSING: '办理中',
}

export function pitFilingStatusLabel(code: string): string {
  return filingStatusLabels[code] ?? code
}

export type PitAnnualSettlementSummary = {
  taxYear: number
  filingStatus: string
  taxPayable: string
  taxPrePaid: string
  taxRefundOrDue: string
}

export async function fetchPitAnnualSettlement(
  taxYear: number,
): Promise<PitAnnualSettlementSummary> {
  const res = await getJson<PitAnnualSettlementSummary>('/api/v1/pit/annual-settlement', {
    taxYear,
  } as QueryParams)
  return unwrapApiData(res)
}
