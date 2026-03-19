import { STORAGE_KEYS } from '../constants/config'
import type { SavedLyric, SavedGrammar, ParsedResult, LineTimestamp } from '../types/domain'
import { request } from './request'

// ── Songs ──────────────────────────────────────────────────────────────────

export function getSavedSongs(): SavedLyric[] {
  return wx.getStorageSync(STORAGE_KEYS.SAVED_LYRICS) || []
}

export function saveSong(song: SavedLyric): void {
  const songs = getSavedSongs()
  const idx = songs.findIndex((s) => s.id === song.id)
  if (idx >= 0) {
    songs[idx] = song
  } else {
    songs.unshift(song)
  }
  wx.setStorageSync(STORAGE_KEYS.SAVED_LYRICS, songs)
}

export function deleteSong(id: string): void {
  const songs = getSavedSongs().filter((s) => s.id !== id)
  wx.setStorageSync(STORAGE_KEYS.SAVED_LYRICS, songs)
  // Remove from cloud too (fire and forget)
  request(`/api/songs/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {})
}

export function renameSong(id: string, title: string): void {
  const songs = getSavedSongs()
  const song = songs.find((s) => s.id === id)
  if (song) {
    song.title = title
    wx.setStorageSync(STORAGE_KEYS.SAVED_LYRICS, songs)
  }
}

export function pinToggleSong(id: string): void {
  const songs = getSavedSongs()
  const song = songs.find((s) => s.id === id)
  if (song) {
    song.pinned = !song.pinned
    wx.setStorageSync(STORAGE_KEYS.SAVED_LYRICS, songs)
  }
}

export function updateParsedResult(id: string, parsedResult: ParsedResult[]): void {
  const songs = getSavedSongs()
  const song = songs.find((s) => s.id === id)
  if (song) {
    song.parsedResult = parsedResult
    wx.setStorageSync(STORAGE_KEYS.SAVED_LYRICS, songs)
  }
}

export function updateTimestamps(id: string, timestamps: LineTimestamp[]): void {
  const songs = getSavedSongs()
  const song = songs.find((s) => s.id === id)
  if (song) {
    song.timestamps = timestamps
    wx.setStorageSync(STORAGE_KEYS.SAVED_LYRICS, songs)
  }
}

export function markSongSynced(id: string): void {
  const songs = getSavedSongs()
  const song = songs.find((s) => s.id === id)
  if (song) {
    song.syncedAt = Date.now()
    wx.setStorageSync(STORAGE_KEYS.SAVED_LYRICS, songs)
  }
}

export function sortedSongs(songs: SavedLyric[]): SavedLyric[] {
  return songs.slice().sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    return b.savedAt - a.savedAt
  })
}

// Upload a single song to cloud
export function uploadSong(id: string): Promise<void> {
  const songs = getSavedSongs()
  const song = songs.find((s) => s.id === id)
  if (!song) return Promise.reject(new Error('Song not found'))

  return request('/api/songs', {
    method: 'POST',
    data: {
      song: {
        id: song.id,
        title: song.title,
        content: song.content,
        parsedResult: song.parsedResult ?? null,
        timestamps: song.timestamps ?? null,
        pinned: song.pinned,
        savedAt: song.savedAt,
      },
    },
  }).then(() => {
    markSongSynced(id)
  })
}

// Fetch cloud songs and merge into local (adds missing songs, doesn't overwrite existing)
export function restoreCloudSongs(): Promise<void> {
  return request<{ songs: SavedLyric[] }>('/api/songs')
    .then((res) => {
      const cloudSongs: SavedLyric[] = res.data.songs || []
      if (cloudSongs.length === 0) return
      const localSongs = getSavedSongs()
      // Mark existing local songs as synced if they exist in cloud
      localSongs.forEach((s) => {
        if (cloudSongs.some((cs) => cs.id === s.id)) s.syncedAt = s.syncedAt ?? Date.now()
      })
      const newSongs = cloudSongs.filter((s) => !localSongs.some((ls) => ls.id === s.id)).map((s) => {
        s.syncedAt = s.syncedAt ?? Date.now()
        return s
      })
      if (newSongs.length === 0) return
      wx.setStorageSync(STORAGE_KEYS.SAVED_LYRICS, localSongs.concat(newSongs))
    })
    .catch(() => {})
}

// ── Grammar ────────────────────────────────────────────────────────────────

export function getSavedGrammars(): SavedGrammar[] {
  return wx.getStorageSync(STORAGE_KEYS.SAVED_GRAMMAR) || []
}

export function toggleGrammar(entry: SavedGrammar): boolean {
  const grammars = getSavedGrammars()
  const idx = grammars.findIndex((g) => g.id === entry.id)
  if (idx >= 0) {
    grammars.splice(idx, 1)
    wx.setStorageSync(STORAGE_KEYS.SAVED_GRAMMAR, grammars)
    // Remove from cloud
    request(`/api/grammars/${encodeURIComponent(entry.id)}`, { method: 'DELETE' }).catch(() => {})
    return false
  } else {
    grammars.unshift(entry)
    wx.setStorageSync(STORAGE_KEYS.SAVED_GRAMMAR, grammars)
    // Add to cloud
    request('/api/grammars', {
      method: 'POST',
      data: { grammar: { id: entry.id, unit: entry.unit, sourceLine: entry.sourceLine, savedAt: entry.savedAt } },
    }).catch(() => {})
    return true
  }
}

export function deleteGrammar(id: string): void {
  const grammars = getSavedGrammars().filter((g) => g.id !== id)
  wx.setStorageSync(STORAGE_KEYS.SAVED_GRAMMAR, grammars)
  request(`/api/grammars/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {})
}

export function isGrammarBookmarked(id: string): boolean {
  return getSavedGrammars().some((g) => g.id === id)
}

// Upload all local grammars to cloud at once
export function syncAllGrammars(): Promise<number> {
  const grammars = getSavedGrammars()
  if (grammars.length === 0) return Promise.resolve(0)
  return request('/api/grammars', {
    method: 'POST',
    data: {
      grammars: grammars.map((g) => ({
        id: g.id,
        unit: g.unit,
        sourceLine: g.sourceLine,
        savedAt: g.savedAt,
      })),
    },
  }).then(() => grammars.length)
}

// Fetch cloud grammars and replace local (cloud is source of truth for logged-in users)
export function restoreCloudGrammars(): Promise<void> {
  return request<{ grammars: SavedGrammar[] }>('/api/grammars')
    .then((res) => {
      const cloudGrammars: SavedGrammar[] = res.data.grammars || []
      if (cloudGrammars.length === 0) return
      const localGrammars = getSavedGrammars()
      const newGrammars = cloudGrammars.filter((g) => !localGrammars.some((lg) => lg.id === g.id))
      if (newGrammars.length === 0) return
      wx.setStorageSync(STORAGE_KEYS.SAVED_GRAMMAR, localGrammars.concat(newGrammars))
    })
    .catch(() => {})
}

// ── Welcome flag ───────────────────────────────────────────────────────────

export function hasWelcomed(): boolean {
  return wx.getStorageSync(STORAGE_KEYS.WELCOMED) === '1'
}

export function markWelcomed(): void {
  wx.setStorageSync(STORAGE_KEYS.WELCOMED, '1')
}
