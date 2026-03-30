import { getJson, HttpError, postMultipart, unwrapApiData } from './client'
import { AUTH_STORAGE_KEY } from '@/composables/useAuth'
import { highestEducationLabel, type HighestEducationCode } from '@/constants/employmentTalent'

function isLikelyMissingBackend(e: unknown): boolean {
  if (e instanceof HttpError) {
    if ([404, 502, 503, 504].includes(e.status)) return true
  }
  if (e instanceof TypeError) return true
  const msg = e instanceof Error ? e.message : String(e)
  return /Failed to fetch|fetch failed|NetworkError|ECONNREFUSED|502|503|504|404|not found/i.test(msg)
}

const MOCK_KEY_PREFIX = 'gss:employment:talentLevelCert:'

function currentUserKey(): string | null {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(AUTH_STORAGE_KEY) : null
    if (!raw) return null
    const parsed = JSON.parse(raw) as { idNumber?: string }
    const id = typeof parsed?.idNumber === 'string' ? parsed.idNumber.trim() : ''
    return id ? `${MOCK_KEY_PREFIX}${id}` : null
  } catch {
    return null
  }
}

export type TalentLevelCertificationRecord = {
  certificateNo: string
  certifiedAt: string
  highestEducation: HighestEducationCode
  highestEducationLabel: string
  /** 仿真 PDF 文件名（展示） */
  xuexinFileName: string
  /** 后端返回的存储 URL（可空） */
  xuexinVerifyFileUrl?: string
  status: 'CERTIFIED'
}

/** 归一化后端 §16.1 / §16.2 返回（兼容 snake_case） */
function normalizeTalentCertRecord(raw: unknown): TalentLevelCertificationRecord | null {
  if (raw == null || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const certNo = r.certificateNo ?? r.certificate_no
  const status = r.status
  if (typeof certNo !== 'string' || !certNo || status !== 'CERTIFIED') return null
  const he = r.highestEducation ?? r.highest_education
  const code = typeof he === 'string' ? he : 'BACHELOR'
  const labelRaw = r.highestEducationLabel ?? r.highest_education_label
  const fileName = r.xuexinFileName ?? r.xuexin_file_name
  const fileUrl = r.xuexinVerifyFileUrl ?? r.xuexin_verify_file_url
  return {
    certificateNo: certNo,
    certifiedAt: String(r.certifiedAt ?? r.certified_at ?? ''),
    highestEducation: code as HighestEducationCode,
    highestEducationLabel:
      typeof labelRaw === 'string' && labelRaw.trim()
        ? labelRaw.trim()
        : highestEducationLabel(code),
    xuexinFileName: typeof fileName === 'string' ? fileName : '材料.pdf',
    xuexinVerifyFileUrl: typeof fileUrl === 'string' ? fileUrl : undefined,
    status: 'CERTIFIED',
  }
}

/** 查询当前用户是否已完成人才等级认证 */
export async function fetchTalentLevelCertification(): Promise<TalentLevelCertificationRecord | null> {
  try {
    const res = await getJson<unknown>(
      '/api/v1/employment-talent/talent-level-certification',
    )
    const data = unwrapApiData(res)
    return normalizeTalentCertRecord(data)
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    const k = currentUserKey()
    if (!k) return null
    try {
      const raw = localStorage.getItem(k)
      if (!raw) return null
      const parsed = JSON.parse(raw) as TalentLevelCertificationRecord
      if (parsed?.status === 'CERTIFIED' && parsed.certificateNo) return parsed
    } catch {
      /* ignore */
    }
    return null
  }
}

/**
 * 提交人才等级认证（人脸已在客户端完成后再调本接口）。
 * 后端：409 已认证、403 人脸未通过、400 PDF 校验失败。
 */
export async function submitTalentLevelCertification(body: {
  highestEducation: HighestEducationCode
  xuexinPdf: File
}): Promise<TalentLevelCertificationRecord> {
  const form = new FormData()
  form.append('highestEducation', body.highestEducation)
  form.append('xuexinFile', body.xuexinPdf, body.xuexinPdf.name)

  try {
    const res = await postMultipart<unknown>(
      '/api/v1/employment-talent/talent-level-certification',
      form,
    )
    const data = unwrapApiData(res)
    const norm = normalizeTalentCertRecord(data)
    if (!norm) throw new Error('认证成功但返回数据格式异常')
    return norm
  } catch (e) {
    if (!isLikelyMissingBackend(e)) throw e instanceof Error ? e : new Error(String(e))
    const k = currentUserKey()
    if (!k) throw new Error('未登录或缺少账号信息，请重新登录后再试')

    let existing: TalentLevelCertificationRecord | null = null
    try {
      const raw = localStorage.getItem(k)
      if (raw) {
        const parsed = JSON.parse(raw) as TalentLevelCertificationRecord
        if (parsed?.status === 'CERTIFIED') existing = parsed
      }
    } catch {
      /* ignore */
    }
    if (existing) {
      throw new Error('您已完成人才等级认证，不可重复提交')
    }

    const now = new Date().toISOString()
    const record: TalentLevelCertificationRecord = {
      certificateNo: `TL-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      certifiedAt: now,
      highestEducation: body.highestEducation,
      highestEducationLabel: highestEducationLabel(body.highestEducation),
      xuexinFileName: body.xuexinPdf.name || 'xuexin.pdf',
      status: 'CERTIFIED',
    }
    try {
      localStorage.setItem(k, JSON.stringify(record))
    } catch {
      throw new Error('本地保存认证结果失败，请检查浏览器存储权限')
    }
    return record
  }
}
