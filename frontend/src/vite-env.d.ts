/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Базовый URL API. Пустая строка => относительные пути /api/v1/... (через nginx-прокси). */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}