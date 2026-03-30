/** 人才等级认证 — 最高学历枚举（与后端约定一致） */
export const HIGHEST_EDUCATION_OPTIONS = [
  { value: 'HIGH_SCHOOL_AND_BELOW', label: '高中及以下' },
  { value: 'ASSOCIATE', label: '专科' },
  { value: 'BACHELOR', label: '本科' },
  { value: 'MASTER', label: '硕士研究生' },
  { value: 'DOCTOR', label: '博士研究生' },
] as const

export type HighestEducationCode = (typeof HIGHEST_EDUCATION_OPTIONS)[number]['value']

export function highestEducationLabel(code: string): string {
  const row = HIGHEST_EDUCATION_OPTIONS.find((o) => o.value === code)
  return row?.label ?? code
}
