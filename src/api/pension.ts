import { getJson, postMultipart, unwrapApiData } from './client'

export type PensionQualificationVerifyData = {
  verifyResult: string
  verifyTime: string
  nextVerifyTime: string
}

/** POST /api/v1/pension/qualification/verify */
export async function verifyPensionQualification(
  idNumber: string,
  faceImageFile: Blob,
  fileName = 'face.jpg',
): Promise<PensionQualificationVerifyData> {
  const form = new FormData()
  form.append('idNumber', idNumber.trim())
  form.append('faceImage', faceImageFile, fileName)

  const res = await postMultipart<PensionQualificationVerifyData>(
    '/api/v1/pension/qualification/verify',
    form,
  )
  return unwrapApiData(res)
}

/** GET /api/v1/pension/qualification/latest */
export async function fetchLatestPensionQualification(): Promise<
  PensionQualificationVerifyData | null
> {
  const res = await getJson<PensionQualificationVerifyData | null>(
    '/api/v1/pension/qualification/latest',
  )
  return unwrapApiData(res)
}

