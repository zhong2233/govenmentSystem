import { postJson, getJson, unwrapApiData } from './client'

export type ESocialCardEligibilityData = {
  eligible: boolean
  reason: string | null
}

/** GET /api/v1/e-social-card/eligibility */
export async function fetchESocialCardEligibility(): Promise<ESocialCardEligibilityData> {
  const res = await getJson<ESocialCardEligibilityData>('/api/v1/e-social-card/eligibility')
  return unwrapApiData(res)
}

export type ESocialCardApplyData = {
  applicationId: number
  status: string
}/** POST /api/v1/e-social-card/apply */
export async function applyESocialCard(idNumber: string): Promise<ESocialCardApplyData> {
  const res = await postJson<{ idNumber: string }, ESocialCardApplyData>('/api/v1/e-social-card/apply', {
    idNumber: idNumber.trim(),
  })
  return unwrapApiData(res)
}