import { getJson, getJsonPublic, HttpError, postJson, unwrapApiData } from './client'
import { AUTH_STORAGE_KEY } from '@/composables/useAuth'
import { collectJobMarketPostingsMock, type JobMarketPosting } from '@/api/business'
import { fetchTalentLevelCertification } from '@/api/employmentTalent'

function isLikelyMissingBackend(e: unknown): boolean {
  if (e instanceof HttpError) {
    if ([404, 502, 503, 504].includes(e.status)) return true
  }
  if (e instanceof TypeError) return true
  const msg = e instanceof Error ? e.message : String(e)
  return /Failed to fetch|fetch failed|NetworkError|ECONNREFUSED|502|503|504|404|not found/i.test(msg)
}

const MOCK_APPS_PREFIX = 'gss:employment:myMarketApps:'

function applicantStorageKey(): string | null {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(AUTH_STORAGE_KEY) : null
    if (!raw) return null
    const parsed = JSON.parse(raw) as { idNumber?: string }
    const id = typeof parsed?.idNumber === 'string' ? parsed.idNumber.trim() : ''
    return id ? `${MOCK_APPS_PREFIX}${id}` : null
  } catch {
    return null
  }
}

/** 求职端申请进度（与企业管理侧可操作状态独立，后端可再对齐） */
export type MyMarketJobApplicationStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'INTERVIEW_PENDING'
  | 'INTERVIEW_SCHEDULED'
  | 'REJECTED'
  | 'CLOSED'

export type MyMarketJobApplication = {
  applicationNo: string
  enterpriseId: number
  jobPostingId: number
  enterpriseName: string
  jobTitle: string
  salaryRange: string
  city: string
  appliedAt: string
  status: MyMarketJobApplicationStatus
  interviewAt?: string | null
  lastUpdatedAt?: string
}

export type JobMarketQuery = {
  keyword?: string
  /** 月薪区间（千元），与岗位文案解析区间求交集 */
  salaryMinK?: number
  salaryMaxK?: number
}

/** §16.4：后四项可省略，由服务端按库校验 */
export type JobMarketApplicationBody = {
  enterpriseId: number
  jobPostingId: number
  enterpriseName?: string
  jobTitle?: string
  salaryRange?: string
  city?: string
}

function normalizeMarketRow(raw: unknown): MyMarketJobApplication {
  const r = raw as Record<string, unknown>
  const statusRaw = r.seekerProgressStatus ?? r.seeker_progress_status ?? r.status
  const st = (typeof statusRaw === 'string' ? statusRaw : 'SUBMITTED') as MyMarketJobApplicationStatus
  return {
    applicationNo: String(r.applicationNo ?? r.application_no ?? ''),
    enterpriseId: Number(r.enterpriseId ?? r.enterprise_id),
    jobPostingId: Number(r.jobPostingId ?? r.job_posting_id),
    enterpriseName: String(r.enterpriseName ?? r.enterprise_name ?? ''),
    jobTitle: String(r.jobTitle ?? r.job_title ?? ''),
    salaryRange: String(r.salaryRange ?? r.salary_range ?? ''),
    city: String(r.city ?? ''),
    appliedAt: String(r.appliedAt ?? r.applied_at ?? ''),
    status: st,
    interviewAt: normalizeInterviewAt(r.interviewAt ?? r.interview_at),
    lastUpdatedAt:
      r.lastUpdatedAt != null
        ? String(r.lastUpdatedAt)
        : r.last_updated_at != null
          ? String(r.last_updated_at)
          : undefined,
  }
}

function normalizeInterviewAt(v: unknown): string | null | undefined {
  if (v === null) return null
  if (v === undefined) return undefined
  return String(v)
}

/**
 * 从薪资展示文案解析月薪大致区间（千元），如 `12K–18K·月` → lo 12 hi 18。
 */
export function parseSalaryRangeToK(salaryRange: string): { lo: number; hi: number } | null {
  const raw = salaryRange.replace(/月|年薪|·/g, '').trim()
  const norm = raw.replace(/[－—~～]/g, '-').replace(/\s+/g, '')
  const pair = norm.match(/(\d+(?:\.\d+)?)\s*[Kk千]?\s*-\s*(\d+(?:\.\d+)?)\s*[Kk千]?/i)
  if (pair) {
    const a = Number(pair[1])
    const b = Number(pair[2])
    const lo = Math.min(a, b)
    const hi = Math.max(a, b)
    if (Number.isFinite(lo) && Number.isFinite(hi)) return { lo, hi }
  }
  const one = norm.match(/(\d+(?:\.\d+)?)\s*[Kk千]/i)
  if (one) {
    const v = Number(one[1])
    if (Number.isFinite(v)) return { lo: v, hi: v }
  }
  return null
}

function salaryOverlapsFilter(job: JobMarketPosting, minK?: number, maxK?: number): boolean {
  if (minK == null && maxK == null) return true
  const p = parseSalaryRangeToK(job.salaryRange)
  if (!p) return true
  const fMin = minK ?? 0
  const fMax = maxK ?? 999
  return p.hi >= fMin && p.lo <= fMax
}

function readMockApplications(): MyMarketJobApplication[] {
  const k = applicantStorageKey()
  if (!k) return []
  try {
    const raw = localStorage.getItem(k)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed as MyMarketJobApplication[]
  } catch {
    return []
  }
}

function writeMockApplications(list: MyMarketJobApplication[]) {
  const k = applicantStorageKey()
  if (!k) return
  try {
    localStorage.setItem(k, JSON.stringify(list))
  } catch {
    /* ignore */
  }
}

function buildApplicationJsonBody(body: JobMarketApplicationBody): Record<string, unknown> {
  const o: Record<string, unknown> = {
    enterpriseId: body.enterpriseId,
    jobPostingId: body.jobPostingId,
  }
  if (body.enterpriseName?.trim()) o.enterpriseName = body.enterpriseName.trim()
  if (body.jobTitle?.trim()) o.jobTitle = body.jobTitle.trim()
  if (body.salaryRange?.trim()) o.salaryRange = body.salaryRange.trim()
  if (body.city?.trim()) o.city = body.city.trim()
  return o
}

/** 招聘市场岗位列表（§16.3：匿名可访问，不使用 Bearer） */
export async function fetchJobMarketPostings(query?: JobMarketQuery): Promise<JobMarketPosting[]> {
  try {
    const res = await getJsonPublic<JobMarketPosting[]>('/api/v1/employment-talent/job-market', {
      keyword: query?.keyword?.trim() || undefined,
      salaryMinK: query?.salaryMinK,
      salaryMaxK: query?.salaryMaxK,
    })
    return unwrapApiData(res)
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    let rows = collectJobMarketPostingsMock()
    const kw = query?.keyword?.trim().toLowerCase()
    if (kw) {
      rows = rows.filter(
        (r) =>
          r.title.toLowerCase().includes(kw) ||
          r.enterpriseName.toLowerCase().includes(kw) ||
          r.city.toLowerCase().includes(kw),
      )
    }
    rows = rows.filter((r) => salaryOverlapsFilter(r, query?.salaryMinK, query?.salaryMaxK))
    return rows
  }
}

/** 当前用户从招聘市场发起的申请（§16.5） */
export async function fetchMyJobMarketApplications(): Promise<MyMarketJobApplication[]> {
  try {
    const res = await getJson<unknown[]>(
      '/api/v1/employment-talent/job-market/my-applications',
    )
    const list = unwrapApiData(res)
    return list.map(normalizeMarketRow).sort(
      (a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime(),
    )
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    return readMockApplications()
      .slice()
      .sort((a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime())
  }
}

/**
 * 申请面试（§16.4）：须已通过人才等级认证；同一岗位不可重复申请。
 */
export async function submitJobMarketInterviewApplication(
  body: JobMarketApplicationBody,
): Promise<MyMarketJobApplication> {
  const cert = await fetchTalentLevelCertification()
  if (!cert) {
    throw new Error('NEED_TALENT_CERT')
  }

  try {
    const res = await postJson<Record<string, unknown>, unknown>(
      '/api/v1/employment-talent/job-market/applications',
      buildApplicationJsonBody(body),
    )
    const data = unwrapApiData(res)
    return normalizeMarketRow(data)
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    const k = applicantStorageKey()
    if (!k) throw new Error('未登录或缺少账号信息，请重新登录后再试')

    const full = {
      enterpriseId: body.enterpriseId,
      jobPostingId: body.jobPostingId,
      enterpriseName: body.enterpriseName ?? '',
      jobTitle: body.jobTitle ?? '',
      salaryRange: body.salaryRange ?? '',
      city: body.city ?? '',
    }

    const list = readMockApplications()
    const dup = list.some(
      (a) => a.enterpriseId === full.enterpriseId && a.jobPostingId === full.jobPostingId,
    )
    if (dup) {
      throw new Error('您已申请过该岗位，请勿重复提交')
    }

    const now = new Date().toISOString()
    const row: MyMarketJobApplication = {
      applicationNo: `JM-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      enterpriseId: full.enterpriseId,
      jobPostingId: full.jobPostingId,
      enterpriseName: full.enterpriseName,
      jobTitle: full.jobTitle,
      salaryRange: full.salaryRange,
      city: full.city,
      appliedAt: now,
      status: 'SUBMITTED',
      interviewAt: null,
      lastUpdatedAt: now,
    }
    writeMockApplications([row, ...list])
    return row
  }
}
