import { ref } from 'vue'

export type User = {
  idNumber: string
  name: string
  /** 与 `users.phone` 对应，个人中心保存后可写入 */
  phone?: string
  faceImage?: string
  /** 后端 JWT，调用需登录接口时携带 */
  token?: string
}

const userRef = ref<User | null>(null)

/** 与 `api/client.ts` 中读取 token 的键一致 */
export const AUTH_STORAGE_KEY = 'gss_auth_user'

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<User> & { idNumber?: string }
      if (parsed?.idNumber) {
        userRef.value = {
          idNumber: parsed.idNumber,
          name: parsed.name ?? '',
          phone: typeof parsed.phone === 'string' ? parsed.phone : undefined,
          faceImage: parsed.faceImage,
          token: parsed.token,
        }
      }
    }
  } catch {
    userRef.value = null
  }
}

loadFromStorage()

export function useAuth() {
  function isLoggedIn(): boolean {
    return !!userRef.value
  }

  /** 登录/注册成功后写入本地态（含 token） */
  function login(params: {
    idNumber: string
    name: string
    phone?: string
    faceImage?: string
    token?: string
  }) {
    userRef.value = {
      idNumber: params.idNumber.trim(),
      name: params.name.trim(),
      phone: params.phone?.trim() || undefined,
      faceImage: params.faceImage,
      token: params.token,
    }
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(userRef.value))
  }

  /** 个人中心更新姓名/手机后同步本地态 */
  function patchUser(partial: { name?: string; phone?: string }) {
    const cur = userRef.value
    if (!cur) return
    userRef.value = {
      ...cur,
      name: partial.name !== undefined ? partial.name.trim() : cur.name,
      phone: partial.phone !== undefined ? partial.phone.trim() || undefined : cur.phone,
    }
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(userRef.value))
  }

  function logout() {
    userRef.value = null
    localStorage.removeItem(AUTH_STORAGE_KEY)
  }

  function getUser(): User | null {
    return userRef.value
  }

  function getToken(): string | undefined {
    return userRef.value?.token
  }

  return { isLoggedIn, login, logout, getUser, getToken, userRef, patchUser }
}

