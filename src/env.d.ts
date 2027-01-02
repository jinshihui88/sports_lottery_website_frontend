/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 当前运行环境标识：development / production */
  readonly VITE_APP_ENV: string
  /** 后端接口基础地址，未配置时请求走 /api */
  readonly VITE_API_BASE_URL: string
  /** 是否开启调试输出 */
  readonly VITE_APP_DEBUG: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
