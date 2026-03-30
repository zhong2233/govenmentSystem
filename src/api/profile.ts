import { getJson, HttpError, putJson, unwrapApiData, unwrapApiVoid } from './client'

/** `users` 账号展示字段（GET /profile 可一并返回，便于与库表对齐） */
export type AccountInfo = {
  name?: string
  phone?: string
}

/** `citizen_profiles` 一条 */
export type CitizenProfile = {
  userId: number
  gender?: string
  birthday?: string
  address?: string
  residencePlace?: string
  /** 脱敏社保卡号 */
  entitySsCardNo?: string
}

export type InsuranceAccount = {
  id: number
  insuranceType: string
  status: string
  accountNo?: string
}

/** `talent_profiles` 一条（就业/招聘展示用，与 citizen_profiles 区分） */
export type TalentProfile = {
  userId?: number
  displayName?: string
  phone?: string
  educationSummary?: string
  resumeSummary?: string
}

/** GET /api/v1/profile 成功时 data */
export type ProfilePayload = {
  profile: CitizenProfile | null
  insuranceAccounts: InsuranceAccount[]
  /** 可选：服务端在 profile 接口中附带 `users.name` / `users.phone` */
  account?: AccountInfo | null
  /** 可选：服务端聚合返回人才档案 */
  talentProfile?: TalentProfile | null
}

export async function fetchProfile(): Promise<ProfilePayload> {
  const res = await getJson<ProfilePayload>('/api/v1/profile')
  return unwrapApiData(res)
}

/**
 * 更新政务档案 — 对应 `citizen_profiles`。
 * PUT /api/v1/profile，body 为 camelCase，与 GET 中 profile 字段一致。
 */
export type CitizenProfileUpdate = {
  gender?: string
  birthday?: string
  address?: string
  residencePlace?: string
  entitySsCardNo?: string
}

export async function updateCitizenProfile(body: CitizenProfileUpdate): Promise<void> {
  const res = await putJson<CitizenProfileUpdate, unknown>('/api/v1/profile', body)
  unwrapApiVoid(res)
}

/**
 * 更新账号姓名、手机 — 对应 `users.name` / `users.phone`。
 * PUT /api/v1/auth/profile
 */
export type AccountProfileUpdate = {
  name: string
  phone?: string
}

export async function updateAccountProfile(body: AccountProfileUpdate): Promise<void> {
  const res = await putJson<{ name: string; phone: string }, unknown>('/api/v1/auth/profile', {
    name: body.name.trim(),
    phone: (body.phone ?? '').trim(),
  })
  unwrapApiVoid(res)
}

function normalizeTalent(raw: unknown): TalentProfile | null {
  if (raw == null || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  return {
    userId: typeof r.userId === 'number' ? r.userId : typeof r.user_id === 'number' ? r.user_id : undefined,
    displayName:
      typeof r.displayName === 'string'
        ? r.displayName
        : typeof r.display_name === 'string'
          ? r.display_name
          : undefined,
    phone: typeof r.phone === 'string' ? r.phone : undefined,
    educationSummary:
      typeof r.educationSummary === 'string'
        ? r.educationSummary
        : typeof r.education_summary === 'string'
          ? r.education_summary
          : undefined,
    resumeSummary:
      typeof r.resumeSummary === 'string'
        ? r.resumeSummary
        : typeof r.resume_summary === 'string'
          ? r.resume_summary
          : undefined,
  }
}

/** GET /api/v1/employment-talent/talent-profile — 对应 `talent_profiles` */
export async function fetchTalentProfile(): Promise<TalentProfile | null> {
  try {
    const res = await getJson<unknown>('/api/v1/employment-talent/talent-profile')
    const data = unwrapApiData(res)
    return normalizeTalent(data)
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) return null
    throw e instanceof Error ? e : new Error(String(e))
  }
}

export type TalentProfileUpdate = {
  displayName?: string
  phone?: string
  educationSummary?: string
  resumeSummary?: string
}

/** PUT /api/v1/employment-talent/talent-profile */
export async function updateTalentProfile(body: TalentProfileUpdate): Promise<void> {
  const res = await putJson<TalentProfileUpdate, unknown>(
    '/api/v1/employment-talent/talent-profile',
    {
      displayName: body.displayName?.trim(),
      phone: body.phone?.trim(),
      educationSummary: body.educationSummary?.trim(),
      resumeSummary: body.resumeSummary?.trim(),
    },
  )
  unwrapApiVoid(res)
}

/** 保险类型展示名（可随后端枚举扩展） */
export function insuranceTypeLabel(type: string): string {
  const map: Record<string, string> = {
    EMPLOYEE_MEDICAL: '职工医保',
    RESIDENT_MEDICAL: '居民医保',
    EMPLOYEE: '职工',
    RESIDENT: '居民',
    RESIDENT_SOCIAL: '城乡居民社保',
    FLEXIBLE_SOCIAL: '灵活就业社保',
  }
  return map[type] ?? type
}

/** 参保状态展示名 */
export function insuranceStatusLabel(status: string): string {
  const map: Record<string, string> = {
    ACTIVE: '在保',
    INACTIVE: '未在保',
    SUSPENDED: '暂停',
    TERMINATED: '终止',
  }
  return map[status] ?? status
}
