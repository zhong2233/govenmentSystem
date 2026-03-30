import { getJson, postJson, postMultipart, unwrapApiData } from './client'

/** POST /api/v1/auth/account/check — 成功时 `data` 为业务体 */
export type AccountCheckData = {
  exists: boolean
  token?: string
  nameMasked?: string
}

export async function checkAccount(idNumber: string, name: string): Promise<AccountCheckData> {
  const res = await postJson<{ idNumber: string; name: string }, AccountCheckData>(
    '/api/v1/auth/account/check',
    { idNumber: idNumber.trim(), name: name.trim() },
  )
  return unwrapApiData(res)
}

/**
 * POST /api/v1/auth/login — JSON：`idNumber`、`name`
 * 成功时 `data` 含 `userId`、`token`（与注册成功结构一致）
 */
export type LoginData = {
  userId?: number
  token?: string
}

export async function loginWithCredentials(idNumber: string, name: string): Promise<LoginData> {
  const res = await postJson<{ idNumber: string; name: string }, LoginData>('/api/v1/auth/login', {
    idNumber: idNumber.trim(),
    name: name.trim(),
  })
  return unwrapApiData(res)
}

/**
 * POST /api/v1/auth/register — multipart：`idNumber`、`name`、`faceImage`
 * 字段名可通过 `.env` 中 `VITE_REGISTER_FIELD_*` 覆盖
 */
export type RegisterData = {
  userId?: number
  token?: string
}

function registerMultipartFieldNames() {
  return {
    id: import.meta.env.VITE_REGISTER_FIELD_ID ?? 'idNumber',
    name: import.meta.env.VITE_REGISTER_FIELD_NAME ?? 'name',
    face: import.meta.env.VITE_REGISTER_FIELD_FACE ?? 'faceImage',
  }
}

export async function registerAccount(
  idNumber: string,
  name: string,
  faceImageFile: Blob,
  fileName = 'face.jpg',
): Promise<RegisterData> {
  const fields = registerMultipartFieldNames()
  const form = new FormData()
  form.append(fields.id, idNumber.trim())
  form.append(fields.name, name.trim())
  const file =
    faceImageFile instanceof File
      ? faceImageFile
      : new File([faceImageFile], fileName, {
          type: faceImageFile.type || 'image/jpeg',
        })
  form.append(fields.face, file)

  const res = await postMultipart<RegisterData>('/api/v1/auth/register', form)
  return unwrapApiData(res)
}

/** GET /api/v1/auth/id-number — 获取当前登录用户身份证号（用于“是否本人”校验） */
export type MyIdNumberData = {
  idNumber: string
}

export async function fetchMyIdNumber(): Promise<MyIdNumberData> {
  const res = await getJson<MyIdNumberData>('/api/v1/auth/id-number')
  return unwrapApiData(res)
}

/** 将 dataURL 转为 Blob，用于 multipart 上传 */
export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl)
  const blob = await res.blob()
  if (blob.type) return blob
  return new Blob([blob], { type: 'image/jpeg' })
}
