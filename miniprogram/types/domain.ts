// Domain interfaces for ShrimpLyricsParser

export interface Segment {
  text: string
  hiragana: string | null
  romaji: string
}

export interface GrammarUnit {
  text: string
  hiragana: string
  romaji: string
  partOfSpeech: string
  explanation: string
  baseForm?: string
}

export interface ParsedResult {
  originalText: string
  kana: string
  segments: Segment[]
  fullRomaji: string
  chineseTranslation: string
  grammarBreakdown: GrammarUnit[]
  // Runtime state (not from API)
  grammarLoading?: boolean
  grammarError?: string
  grammarRetryFree?: boolean
}

export interface LineTimestamp {
  lineIndex: number
  startTime: number
  endTime: number
}

export interface SavedLyric {
  id: string
  title: string
  content: string
  parsedResult?: ParsedResult[]
  timestamps?: LineTimestamp[]
  pinned: boolean
  savedAt: number
  syncedAt?: number  // timestamp of last cloud upload, undefined = never uploaded
}

export interface SavedGrammar {
  id: string
  unit: GrammarUnit
  sourceLine: string
  savedAt: number
}

export interface LrcTrack {
  id: number
  trackName: string
  artistName: string
  albumName: string
  duration: number
  syncedLyrics: string | null
  plainLyrics: string | null
}

export type AlignModel = 'tiny' | 'base' | 'small' | 'medium' | 'large-v2'
