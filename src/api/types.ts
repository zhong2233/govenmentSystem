/** 与后端约定：code 为 0 或 200 表示成功 */
export interface ApiResult<T = unknown> {
  code: number
  message?: string
  data?: T
}
