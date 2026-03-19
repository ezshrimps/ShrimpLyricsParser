import type { LineTimestamp } from '../types/domain'

const LRC_REGEX = /^\[(\d+):(\d+\.\d+)\]\s?(.*)$/

export interface LrcParseResult {
  lines: string[]
  timestamps: LineTimestamp[]
}

export function parseLrc(lrcString: string): LrcParseResult {
  const rawLines = lrcString.split('\n')
  const entries: Array<{ time: number; text: string }> = []

  for (const raw of rawLines) {
    const m = raw.trim().match(LRC_REGEX)
    if (!m) continue
    const minutes = parseInt(m[1], 10)
    const seconds = parseFloat(m[2])
    const time = minutes * 60 + seconds
    const text = m[3].trim()
    if (text) {
      entries.push({ time, text })
    }
  }

  const lines: string[] = []
  const timestamps: LineTimestamp[] = []

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i]
    const endTime = i + 1 < entries.length ? entries[i + 1].time : entry.time + 5
    lines.push(entry.text)
    timestamps.push({
      lineIndex: i,
      startTime: entry.time,
      endTime,
    })
  }

  return { lines, timestamps }
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}
