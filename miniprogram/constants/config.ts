export const API_BASE_URL = 'https://shrimp-wx-backend.vercel.app'

export const STORAGE_KEYS = {
  SAVED_LYRICS: 'jlp_saved_lyrics',
  SAVED_GRAMMAR: 'jlp_saved_grammar',
  WELCOMED: 'jlp_welcomed',
  OPEN_ID: 'jlp_open_id',
} as const

export const ALIGN_MODELS = [
  { value: 'tiny', label: 'tiny · 最快' },
  { value: 'base', label: 'base · 快' },
  { value: 'small', label: 'small · 均衡' },
  { value: 'medium', label: 'medium · 推荐' },
  { value: 'large-v2', label: 'large-v2 · 最准' },
] as const

export const FREE_LINE_RATIO = 0.3

export const MAX_LYRICS_CHARS = 20000
