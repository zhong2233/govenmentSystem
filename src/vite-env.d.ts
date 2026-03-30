/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  /** 注册 multipart 字段名，需与后端 @RequestParam 一致 */
  readonly VITE_REGISTER_FIELD_ID?: string
  readonly VITE_REGISTER_FIELD_NAME?: string
  readonly VITE_REGISTER_FIELD_FACE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
