import type { QueryParams } from './client'
import { getBlobResult, getJson, postJson, unwrapApiData } from './client'

export type Paged<T> = {
  list: T[]
  total: number
}

export type VatPaymentRecord = {
  id: number
  taxpayerType: string
  taxpayerName?: string | null
  taxpayerTaxNo?: string | null
  taxPeriodStart: string
  taxPeriodEnd: string
  paymentDate: string
  amountExclTax: string
  taxRate: string
  taxAmount: string
  amountInclTax: string
  status: string
  bizRefNo?: string | null
}

export type VatPaymentsParams = {
  startDate?: string
  endDate?: string
  status?: string
  page?: number
  pageSize?: number
}

export async function fetchVatPayments(params?: VatPaymentsParams): Promise<Paged<VatPaymentRecord>> {
  const res = await getJson<Paged<VatPaymentRecord>>('/api/v1/vat/payments', params as QueryParams)
  return unwrapApiData(res)
}

export type VatIssueInvoiceBody = {
  paymentId: number
  invoiceType: 'VAT_ORDINARY' | 'VAT_SPECIAL'
  buyerName: string
  buyerTaxNo?: string
  buyerAddressPhone?: string
}

export type VatIssuedInvoiceSummary = {
  invoiceId: string
  invoiceType: 'VAT_ORDINARY' | 'VAT_SPECIAL'
  issueDate: string
  electronicCode: string
  electronicNo: string
  verifyCode: string
  amountExclTax: string
  taxAmount: string
  amountInclTax: string
}

export async function issueVatInvoice(body: VatIssueInvoiceBody): Promise<VatIssuedInvoiceSummary> {
  const res = await postJson<VatIssueInvoiceBody, VatIssuedInvoiceSummary>(
    '/api/v1/vat/invoices/issue',
    body,
  )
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

export async function fetchVatInvoicePdf(invoiceId: string): Promise<{ blob: Blob; fileName: string }> {
  const { blob, contentDisposition } = await getBlobResult(`/api/v1/vat/invoices/${invoiceId}/pdf`)
  const fromHeader = parseFilenameFromContentDisposition(contentDisposition)
  const fileName = fromHeader ?? 'vat-invoice.pdf'
  return { blob, fileName }
}

