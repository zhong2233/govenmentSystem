import { getJson, HttpError, postJson, postMultipart, unwrapApiData } from './client'

/** 接口未实现或网关无路由时降级为前端虚拟数据（404 常为 Spring 返回文案「Not Found」不含数字 404） */
function isLikelyMissingBackend(e: unknown): boolean {
  if (e instanceof HttpError) {
    if ([404, 502, 503, 504].includes(e.status)) return true
  }
  if (e instanceof TypeError) return true
  const msg = e instanceof Error ? e.message : String(e)
  return /Failed to fetch|fetch failed|NetworkError|ECONNREFUSED|502|503|504|404|not found/i.test(msg)
}

const MOCK_REG_KEY = 'gss:business:enterpriseRegistrations'
const MOCK_CANCELLED_IDS_KEY = 'gss:business:cancelledEnterpriseIds'

/** 本地演示用固定 ID，不与用户自增 id 冲突 */
export const DEMO_ENTERPRISE_ID = 999999

export type EnterpriseRegistrationPayload = {
  enterpriseName: string
  enterpriseType: string
  registeredCapitalWan: string
  businessScope: string
  registeredAddress: string
  legalRepresentativeName: string
  legalRepresentativeIdNumber: string
  contactPhone: string
  contactEmail?: string
}

export type EnterpriseRegistrationResult = {
  id: number
  applicationNo: string
  status: string
  submittedAt: string
}

/** 企业管理展示用：含设立登记快照；接口未就绪时与 {@link MOCK_REG_KEY} 同源 */
export type StoredEnterpriseRecord = EnterpriseRegistrationResult & {
  payload?: EnterpriseRegistrationPayload
  unifiedSocialCreditCode?: string
  cancelledAt?: string
}

export type JobPosting = {
  id: number
  enterpriseId: number
  title: string
  salaryRange: string
  headcount: number
  city: string
  publishedAt: string
}

/** 岗位详情（含 JD，接口未就绪时由前端虚拟） */
export type JobPostingDetail = JobPosting & {
  description: string
  requirements: string[]
}

export type JobApplicantStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

/** 岗位投递/人才申请记录 */
export type JobApplicant = {
  id: number
  jobPostingId: number
  enterpriseId: number
  name: string
  phone: string
  education: string
  appliedAt: string
  status: JobApplicantStatus
  interviewAt?: string | null
}

const MOCK_JOB_APPLICANT_OVERRIDES_KEY = 'gss:business:jobApplicantOverrides'
const MOCK_PUBLISHED_JOBS_KEY = 'gss:business:publishedJobPostings'

/** 用户发布的招聘岗位（本地持久化，id ≥ 10000 与内置演示岗 1–3 区分） */
export type PublishedJobFormPayload = {
  title: string
  salaryRange: string
  headcount: number
  city: string
  description: string
  /** 任职要求，多行文本，每行一条 */
  requirementsText: string
}

export type PublishedJobRecord = PublishedJobFormPayload & {
  id: number
  enterpriseId: number
  publishedAt: string
  updatedAt?: string
  /** 后端删除接口若落库为 `CLOSED`，列表可带此字段；前端仅展示非关闭项 */
  status?: 'PUBLISHED' | 'CLOSED'
}

const MIN_USER_JOB_ID = 10000

function readPublishedJobsFromStorage(): PublishedJobRecord[] {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(MOCK_PUBLISHED_JOBS_KEY) : null
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed as PublishedJobRecord[]
  } catch {
    return []
  }
}

function writePublishedJobsToStorage(list: PublishedJobRecord[]) {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(MOCK_PUBLISHED_JOBS_KEY, JSON.stringify(list))
  } catch {
    /* ignore */
  }
}

function nextPublishedJobId(): number {
  const list = readPublishedJobsFromStorage()
  const max = list.reduce((m, r) => Math.max(m, Number(r.id) || 0), MIN_USER_JOB_ID - 1)
  return Math.max(max + 1, MIN_USER_JOB_ID)
}

function genMockUnifiedCode(): string {
  const n = Math.floor(Math.random() * 1_000_000)
  return `91510000MA${String(n).padStart(6, '0')}XY`
}

function readMockRegs(): StoredEnterpriseRecord[] {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(MOCK_REG_KEY) : null
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed as StoredEnterpriseRecord[]
  } catch {
    return []
  }
}

function writeMockRegs(list: StoredEnterpriseRecord[]) {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(MOCK_REG_KEY, JSON.stringify(list))
  } catch {
    /* ignore */
  }
}

function readCancelledDemoIds(): number[] {
  try {
    const raw =
      typeof localStorage !== 'undefined' ? localStorage.getItem(MOCK_CANCELLED_IDS_KEY) : null
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((x): x is number => typeof x === 'number')
  } catch {
    return []
  }
}

function writeCancelledDemoIds(ids: number[]) {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(MOCK_CANCELLED_IDS_KEY, JSON.stringify(ids))
  } catch {
    /* ignore */
  }
}

/** 已注销 / 演示注销的企业 ID（招聘市场等不再展示其岗位） */
function cancelledEnterpriseIdSet(): Set<number> {
  const s = new Set<number>(readCancelledDemoIds())
  for (const e of readMockRegs()) {
    if (e.status === 'CANCELLED' || e.cancelledAt) s.add(e.id)
  }
  return s
}

function demoEnterprise(): StoredEnterpriseRecord {
  const now = new Date().toISOString()
  return {
    id: DEMO_ENTERPRISE_ID,
    applicationNo: 'ES-DEMO-202603280001',
    status: 'APPROVED',
    submittedAt: now,
    unifiedSocialCreditCode: '91510100MA6CDEMO01XY',
    payload: {
      enterpriseName: '示例智慧政务科技有限公司',
      enterpriseType: 'LLC',
      registeredCapitalWan: '500.00',
      businessScope: '软件开发；信息系统集成；技术咨询（演示数据）。',
      registeredAddress: '某省某市某区产业园 A 座 101',
      legalRepresentativeName: '张演示',
      legalRepresentativeIdNumber: '510101199001011234',
      contactPhone: '13800138000',
      contactEmail: 'demo@example.com',
    },
  }
}

/**
 * 当前账号关联企业列表（接口未就绪：本地登记记录 + 无记录时注入一条演示数据）。
 */
export async function fetchMyEnterprises(): Promise<StoredEnterpriseRecord[]> {
  try {
    const res = await getJson<StoredEnterpriseRecord[]>('/api/v1/business/my-enterprises')
    return unwrapApiData(res)
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    const fromLs = readMockRegs()
      .slice()
      .sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0))
    const cancelledDemo = readCancelledDemoIds()
    if (fromLs.length === 0) {
      if (cancelledDemo.includes(DEMO_ENTERPRISE_ID)) return []
      return [demoEnterprise()]
    }
    return fromLs
  }
}

function getMockJobPostingsList(enterpriseId: number): JobPosting[] {
  return [
    {
      id: 1,
      enterpriseId,
      title: '前端开发工程师',
      salaryRange: '12K–18K·月',
      headcount: 2,
      city: '成都市',
      publishedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    },
    {
      id: 2,
      enterpriseId,
      title: 'Java 后端工程师',
      salaryRange: '15K–22K·月',
      headcount: 1,
      city: '成都市',
      publishedAt: new Date(Date.now() - 86400000 * 10).toISOString(),
    },
    {
      id: 3,
      enterpriseId,
      title: '政务产品经理',
      salaryRange: '14K–20K·月',
      headcount: 1,
      city: '远程/成都',
      publishedAt: new Date(Date.now() - 86400000 * 1).toISOString(),
    },
  ]
}

const JOB_DETAIL_EXTRA: Record<
  number,
  { description: string; requirements: string[] }
> = {
  1: {
    description:
      '参与政务类 Web 前端开发与维护，配合产品完成高保真还原与可访问性优化；与后端联调接口，保障交付质量。',
    requirements: [
      '3 年及以上前端经验，熟练使用 Vue 3 + TypeScript',
      '熟悉 Vite、模块化与组件化开发',
      '有政务或大屏项目经验者优先',
    ],
  },
  2: {
    description:
      '负责业务中台与对接网关开发，保障接口安全与性能；参与数据库设计与评审。',
    requirements: ['Java 基础扎实，熟悉 Spring Boot', '熟悉 MySQL、Redis', '有微服务或政务项目经验优先'],
  },
  3: {
    description:
      '负责政务产品需求分析、原型与文档输出，协调研发与业务方推进迭代。',
    requirements: ['本科及以上学历', '有 B 端/G 端产品经验', '沟通与文档能力强'],
  },
}

function readApplicantOverrides(): Record<string, { status: JobApplicantStatus; interviewAt?: string }> {
  try {
    const raw =
      typeof localStorage !== 'undefined' ? localStorage.getItem(MOCK_JOB_APPLICANT_OVERRIDES_KEY) : null
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return {}
    return parsed as Record<string, { status: JobApplicantStatus; interviewAt?: string }>
  } catch {
    return {}
  }
}

function writeApplicantOverrides(v: Record<string, { status: JobApplicantStatus; interviewAt?: string }>) {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(MOCK_JOB_APPLICANT_OVERRIDES_KEY, JSON.stringify(v))
  } catch {
    /* ignore */
  }
}

function applicantOverrideKey(enterpriseId: number, jobPostingId: number, applicantId: number): string {
  return `${enterpriseId}-${jobPostingId}-${applicantId}`
}

function seedJobApplicants(enterpriseId: number, jobPostingId: number): JobApplicant[] {
  const iso = (daysAgo: number) => new Date(Date.now() - 86400000 * daysAgo).toISOString()
  if (jobPostingId === 1) {
    return [
      {
        id: 101,
        jobPostingId,
        enterpriseId,
        name: '李思远',
        phone: '138****1234',
        education: '本科 · 软件工程',
        appliedAt: iso(2),
        status: 'PENDING',
      },
      {
        id: 102,
        jobPostingId,
        enterpriseId,
        name: '王梓涵',
        phone: '159****5678',
        education: '硕士 · 计算机技术',
        appliedAt: iso(5),
        status: 'PENDING',
      },
      {
        id: 103,
        jobPostingId,
        enterpriseId,
        name: '陈一诺',
        phone: '186****9012',
        education: '本科 · 信息与计算科学',
        appliedAt: iso(1),
        status: 'PENDING',
      },
    ]
  }
  if (jobPostingId === 2) {
    return [
      {
        id: 201,
        jobPostingId,
        enterpriseId,
        name: '刘博文',
        phone: '177****3456',
        education: '本科 · 计算机科学与技术',
        appliedAt: iso(4),
        status: 'PENDING',
      },
      {
        id: 202,
        jobPostingId,
        enterpriseId,
        name: '赵清扬',
        phone: '136****7890',
        education: '硕士 · 软件工程',
        appliedAt: iso(1),
        status: 'PENDING',
      },
    ]
  }
  if (jobPostingId === 3) {
    return [
      {
        id: 301,
        jobPostingId,
        enterpriseId,
        name: '周若琳',
        phone: '188****2468',
        education: '本科 · 公共管理',
        appliedAt: iso(3),
        status: 'PENDING',
      },
      {
        id: 302,
        jobPostingId,
        enterpriseId,
        name: '吴景行',
        phone: '135****1357',
        education: '硕士 · 工商管理',
        appliedAt: iso(0.5),
        status: 'PENDING',
      },
    ]
  }
  if (jobPostingId >= MIN_USER_JOB_ID) {
    return [
      {
        id: jobPostingId * 100 + 1,
        jobPostingId,
        enterpriseId,
        name: '林应聘',
        phone: '139****0001',
        education: '本科 · 相关专业',
        appliedAt: iso(1),
        status: 'PENDING',
      },
      {
        id: jobPostingId * 100 + 2,
        jobPostingId,
        enterpriseId,
        name: '黄求职',
        phone: '158****0002',
        education: '硕士 · 相关专业',
        appliedAt: iso(0.3),
        status: 'PENDING',
      },
    ]
  }
  return []
}

function mergeApplicantOverrides(
  enterpriseId: number,
  list: JobApplicant[],
): JobApplicant[] {
  const o = readApplicantOverrides()
  return list.map((a) => {
    const key = applicantOverrideKey(enterpriseId, a.jobPostingId, a.id)
    const ov = o[key]
    if (!ov) return a
    return {
      ...a,
      status: ov.status,
      interviewAt: ov.interviewAt ?? null,
    }
  })
}

function mergeUserJobsIntoList(enterpriseId: number, seed: JobPosting[]): JobPosting[] {
  const userRows = readPublishedJobsFromStorage()
    .filter((j) => j.enterpriseId === enterpriseId)
    .map(
      (j): JobPosting => ({
        id: j.id,
        enterpriseId: j.enterpriseId,
        title: j.title,
        salaryRange: j.salaryRange,
        headcount: j.headcount,
        city: j.city,
        publishedAt: j.publishedAt,
      }),
    )
  return [...userRows, ...seed].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  )
}

/** 招聘市场列表项：岗位 + 企业名称（无后端时由 {@link collectJobMarketPostingsMock} 汇总） */
export type JobMarketPosting = JobPosting & { enterpriseName: string }

/**
 * 汇总所有在册（未注销）企业的岗位：内置演示岗 + 本地已发布岗；供就业模块「招聘市场」使用。
 */
export function collectJobMarketPostingsMock(): JobMarketPosting[] {
  const fromLs = readMockRegs().slice()
  const cancelledDemo = readCancelledDemoIds()
  const cancelledEntIds = cancelledEnterpriseIdSet()
  let ents: StoredEnterpriseRecord[]
  if (fromLs.length === 0) {
    ents = cancelledDemo.includes(DEMO_ENTERPRISE_ID) ? [] : [demoEnterprise()]
  } else {
    ents = fromLs.filter(
      (e) =>
        e.status !== 'CANCELLED' &&
        !e.cancelledAt &&
        !cancelledDemo.includes(e.id),
    )
  }

  const list: JobMarketPosting[] = []
  const seen = new Set<string>()

  function addRow(j: JobPosting, enterpriseName: string) {
    const k = `${j.enterpriseId}-${j.id}`
    if (seen.has(k)) return
    seen.add(k)
    list.push({ ...j, enterpriseName })
  }

  for (const e of ents) {
    const name = e.payload?.enterpriseName?.trim() || `企业 #${e.id}`
    const jobs = mergeUserJobsIntoList(e.id, getMockJobPostingsList(e.id))
    for (const j of jobs) addRow(j, name)
  }

  for (const p of readPublishedJobsFromStorage()) {
    if (cancelledEntIds.has(p.enterpriseId)) continue
    const k = `${p.enterpriseId}-${p.id}`
    if (seen.has(k)) continue
    const ent = ents.find((x) => x.id === p.enterpriseId)
    const name = ent?.payload?.enterpriseName?.trim() || `企业 #${p.enterpriseId}`
    addRow(
      {
        id: p.id,
        enterpriseId: p.enterpriseId,
        title: p.title,
        salaryRange: p.salaryRange,
        headcount: p.headcount,
        city: p.city,
        publishedAt: p.publishedAt,
      },
      name,
    )
  }

  return list.sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  )
}

/** 招聘岗位（虚拟 + 用户发布合并） */
export async function fetchEnterpriseJobPostings(enterpriseId: number): Promise<JobPosting[]> {
  try {
    const res = await getJson<JobPosting[]>(
      '/api/v1/business/enterprises/job-postings',
      { enterpriseId },
    )
    return unwrapApiData(res)
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    return mergeUserJobsIntoList(enterpriseId, getMockJobPostingsList(enterpriseId))
  }
}

/** 当前企业已发布的岗位列表（仅用户发布记录，用于招聘公布页） */
export async function fetchPublishedJobsByEnterprise(
  enterpriseId: number,
): Promise<PublishedJobRecord[]> {
  try {
    const res = await getJson<PublishedJobRecord[]>(
      '/api/v1/business/enterprises/published-jobs',
      { enterpriseId },
    )
    const list = unwrapApiData(res)
    return list.filter((r) => r.status !== 'CLOSED')
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    return readPublishedJobsFromStorage()
      .filter((j) => j.enterpriseId === enterpriseId)
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
  }
}

export async function createPublishedJobPosting(
  enterpriseId: number,
  payload: PublishedJobFormPayload,
): Promise<PublishedJobRecord> {
  try {
    const res = await postJson<{ enterpriseId: number } & PublishedJobFormPayload, PublishedJobRecord>(
      '/api/v1/business/enterprises/published-jobs',
      { enterpriseId, ...payload },
    )
    return unwrapApiData(res)
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    const now = new Date().toISOString()
    const row: PublishedJobRecord = {
      id: nextPublishedJobId(),
      enterpriseId,
      publishedAt: now,
      title: payload.title.trim(),
      salaryRange: payload.salaryRange.trim(),
      headcount: payload.headcount,
      city: payload.city.trim(),
      description: payload.description.trim(),
      requirementsText: payload.requirementsText.trim(),
    }
    const list = readPublishedJobsFromStorage()
    writePublishedJobsToStorage([row, ...list])
    return row
  }
}

export async function updatePublishedJobPosting(
  id: number,
  enterpriseId: number,
  payload: PublishedJobFormPayload,
): Promise<PublishedJobRecord> {
  try {
    const res = await postJson<{ id: number; enterpriseId: number } & PublishedJobFormPayload, PublishedJobRecord>(
      '/api/v1/business/enterprises/published-jobs/update',
      { id, enterpriseId, ...payload },
    )
    return unwrapApiData(res)
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    const list = readPublishedJobsFromStorage()
    const idx = list.findIndex((r) => r.id === id && r.enterpriseId === enterpriseId)
    if (idx < 0) throw new Error('未找到该岗位或无权修改')
    const now = new Date().toISOString()
    const cur = list[idx]!
    const next: PublishedJobRecord = {
      ...cur,
      title: payload.title.trim(),
      salaryRange: payload.salaryRange.trim(),
      headcount: payload.headcount,
      city: payload.city.trim(),
      description: payload.description.trim(),
      requirementsText: payload.requirementsText.trim(),
      updatedAt: now,
    }
    const copy = [...list]
    copy[idx] = next
    writePublishedJobsToStorage(copy)
    return next
  }
}

export async function deletePublishedJobPosting(id: number, enterpriseId: number): Promise<void> {
  try {
    const res = await postJson<{ id: number; enterpriseId: number }, { ok: boolean }>(
      '/api/v1/business/enterprises/published-jobs/delete',
      { id, enterpriseId },
    )
    unwrapApiData(res)
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    const list = readPublishedJobsFromStorage().filter(
      (r) => !(r.id === id && r.enterpriseId === enterpriseId),
    )
    writePublishedJobsToStorage(list)
  }
}

/** 岗位详情（虚拟 JD） */
export async function fetchJobPostingDetail(
  enterpriseId: number,
  jobPostingId: number,
): Promise<JobPostingDetail> {
  try {
    const res = await getJson<JobPostingDetail>(
      `/api/v1/business/enterprises/job-postings/${jobPostingId}`,
      { enterpriseId },
    )
    return unwrapApiData(res)
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    const user = readPublishedJobsFromStorage().find(
      (j) => j.id === jobPostingId && j.enterpriseId === enterpriseId,
    )
    if (user) {
      const lines = user.requirementsText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
      return {
        id: user.id,
        enterpriseId: user.enterpriseId,
        title: user.title,
        salaryRange: user.salaryRange,
        headcount: user.headcount,
        city: user.city,
        publishedAt: user.publishedAt,
        description: user.description,
        requirements: lines.length ? lines : ['（未填写具体要求）'],
      }
    }
    const list = getMockJobPostingsList(enterpriseId)
    const job = list.find((j) => j.id === jobPostingId)
    if (!job) throw new Error('岗位不存在或已下架')
    const extra = JOB_DETAIL_EXTRA[jobPostingId] ?? {
      description: '岗位职责与要求以用人部门最终说明为准（演示数据）。',
      requirements: ['符合岗位基本任职条件', '通过企业面试与背景核查'],
    }
    return { ...job, ...extra }
  }
}

/** 某岗位下投递人才列表（虚拟 + 本地覆盖同意/面试时间） */
export async function fetchJobApplicants(
  enterpriseId: number,
  jobPostingId: number,
): Promise<JobApplicant[]> {
  try {
    const res = await getJson<JobApplicant[]>(
      '/api/v1/business/enterprises/job-postings/applicants',
      { enterpriseId, jobPostingId },
    )
    return unwrapApiData(res)
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    const raw = seedJobApplicants(enterpriseId, jobPostingId)
    return mergeApplicantOverrides(enterpriseId, raw)
  }
}

/** 同意申请并约定面试时间（虚拟：写入 localStorage 覆盖） */
export async function approveJobApplicantInterview(body: {
  enterpriseId: number
  jobPostingId: number
  applicantId: number
  interviewAt: string
}): Promise<JobApplicant> {
  try {
    const res = await postJson<typeof body, JobApplicant>(
      '/api/v1/business/enterprises/job-postings/applicants/approve-interview',
      body,
    )
    return unwrapApiData(res)
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    const list = await fetchJobApplicants(body.enterpriseId, body.jobPostingId)
    const cur = list.find((a) => a.id === body.applicantId)
    if (!cur) throw new Error('未找到该人才申请记录')
    if (cur.status === 'APPROVED') throw new Error('该申请已同意，无需重复操作')
    const key = applicantOverrideKey(body.enterpriseId, body.jobPostingId, body.applicantId)
    const o = readApplicantOverrides()
    o[key] = { status: 'APPROVED', interviewAt: body.interviewAt }
    writeApplicantOverrides(o)
    return {
      ...cur,
      status: 'APPROVED',
      interviewAt: body.interviewAt,
    }
  }
}

/**
 * 企业注销（虚拟：人脸识别在页面完成后再调本方法）。
 */
export async function submitEnterpriseCancellation(enterpriseId: number): Promise<void> {
  try {
    const res = await postJson<{ enterpriseId: number }, { ok: boolean }>(
      '/api/v1/business/enterprises/cancel',
      { enterpriseId },
    )
    unwrapApiData(res)
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    const list = readMockRegs()
    const idx = list.findIndex((r) => r.id === enterpriseId)
    if (idx >= 0) {
      const now = new Date().toISOString()
      const cur = list[idx]!
      list[idx] = {
        ...cur,
        status: 'CANCELLED',
        cancelledAt: now,
      }
      writeMockRegs(list)
      return
    }
    if (enterpriseId === DEMO_ENTERPRISE_ID) {
      const cancelled = readCancelledDemoIds()
      if (!cancelled.includes(DEMO_ENTERPRISE_ID)) {
        writeCancelledDemoIds([...cancelled, DEMO_ENTERPRISE_ID])
      }
      return
    }
    throw new Error('未找到该企业记录')
  }
}

/**
 * 提交企业设立登记申请。后端就绪时走 `/api/v1/business/enterprise-registration`；
 * 开发环境无后端时在本地生成受理编号（与公积金等模块一致）。
 */
function appendIfNonEmpty(form: FormData, key: string, value: string | undefined) {
  const v = value?.trim()
  if (v) form.append(key, v)
}

/**
 * 企业设立登记：后端要求 `multipart/form-data`（与 api-design §15.1 一致）。
 */
export async function submitEnterpriseRegistration(
  body: EnterpriseRegistrationPayload,
): Promise<EnterpriseRegistrationResult> {
  try {
    const form = new FormData()
    form.append('enterpriseName', body.enterpriseName.trim())
    form.append('enterpriseType', body.enterpriseType.trim())
    form.append('registeredCapitalWan', body.registeredCapitalWan.trim())
    form.append('businessScope', body.businessScope.trim())
    form.append('registeredAddress', body.registeredAddress.trim())
    form.append('legalRepresentativeName', body.legalRepresentativeName.trim())
    form.append('legalRepresentativeIdNumber', body.legalRepresentativeIdNumber.trim())
    form.append('contactPhone', body.contactPhone.trim())
    appendIfNonEmpty(form, 'contactEmail', body.contactEmail)

    const res = await postMultipart<EnterpriseRegistrationResult>(
      '/api/v1/business/enterprise-registration',
      form,
    )
    return unwrapApiData(res)
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    const list = readMockRegs()
    const nextId = list.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1
    const now = new Date().toISOString()
    const created: StoredEnterpriseRecord = {
      id: nextId,
      applicationNo: `ES${Date.now().toString().slice(-10)}`,
      status: 'SUBMITTED',
      submittedAt: now,
      payload: body,
      unifiedSocialCreditCode: genMockUnifiedCode(),
    }
    writeMockRegs([created, ...list])
    return created
  }
}
