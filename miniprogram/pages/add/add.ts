import { request } from '../../utils/request'
import { parseLrc } from '../../utils/lrc-parser'
import { saveSong } from '../../utils/storage'
import { nanoid } from '../../utils/nanoid'
import { MAX_LYRICS_CHARS } from '../../constants/config'
import type { LrcTrack, ParsedResult, LineTimestamp } from '../../types/domain'

const app = getApp<IAppOption>()

const EXAMPLES = [
  '夜に駆ける\nあの夜を越えて\n君の声が聞こえる\nずっとずっと',
  '紅蓮華\n強くなれる理由を知った\n僕を連れて進め\n泥だらけの魂',
  'レモン\n夢ならばどれほどよかったでしょう\nいまも思う\nあなたへの愛を',
  '残酷な天使のテーゼ\n残酷な天使のテーゼのように\n少年よ神話になれ',
]

Page({
  data: {
    activeTab: 'search' as 'search' | 'paste',
    // Search tab
    searchQuery: '',
    searchResults: [] as LrcTrack[],
    isSearching: false,
    loadingTrackId: -1,
    hasSearched: false,
    searchExamples: [
      { query: 'LOVE 2000 遠野ひかる', label: 'LOVE 2000 · 遠野ひかる' },
      { query: 'Sunny ヨルシカ', label: 'Sunny · ヨルシカ' },
    ],
    // Paste tab
    lyricsText: '',
    charCount: 0,
    maxChars: MAX_LYRICS_CHARS,
    examples: EXAMPLES,
    // Parse state
    isParsing: false,
    progress: 0,
    progressStage: '',
  },

  _progressTimer: null as ReturnType<typeof setInterval> | null,

  onUnload() {
    if (this._progressTimer) clearInterval(this._progressTimer)
  },

  // ── Tabs ─────────────────────────────────────────────────

  switchTab(e: WechatMiniprogram.CustomEvent) {
    const tab = (e.currentTarget.dataset as { tab: 'search' | 'paste' }).tab
    this.setData({ activeTab: tab })
  },

  // ── Search tab ────────────────────────────────────────────

  onSearchInput(e: WechatMiniprogram.Input) {
    this.setData({ searchQuery: e.detail.value })
  },

  onSearchSubmit() {
    const { searchQuery, isSearching } = this.data
    if (!searchQuery.trim() || isSearching) return
    this.setData({ isSearching: true, hasSearched: false, searchResults: [] })

    request<LrcTrack[]>(`/api/lrclib?q=${encodeURIComponent(searchQuery.trim())}`)
      .then((res) => {
        this.setData({ isSearching: false, searchResults: res.data || [], hasSearched: true })
      })
      .catch(() => {
        this.setData({ isSearching: false, hasSearched: true })
        wx.showToast({ title: '搜索失败', icon: 'error' })
      })
  },

  onSearchKeyConfirm() {
    this.onSearchSubmit()
  },

  onSearchExampleTap(e: WechatMiniprogram.CustomEvent) {
    const { query } = e.currentTarget.dataset as { query: string }
    this.setData({ searchQuery: query })
    this.onSearchSubmit()
  },

  onTrackSelect(e: WechatMiniprogram.CustomEvent) {
    if (this.data.loadingTrackId >= 0 || this.data.isParsing) return
    const { track } = e.currentTarget.dataset as { track: LrcTrack }
    this.setData({ loadingTrackId: track.id })

    let lines: string[]
    let timestamps: LineTimestamp[] | undefined

    if (track.syncedLyrics) {
      const parsed = parseLrc(track.syncedLyrics)
      lines = parsed.lines
      timestamps = parsed.timestamps
    } else {
      lines = (track.plainLyrics || '').split('\n').filter((l) => l.trim())
    }

    this.parseLyrics(lines, timestamps, track.trackName)
  },

  // ── Paste tab ─────────────────────────────────────────────

  onLyricsInput(e: WechatMiniprogram.Input) {
    let text = e.detail.value
    if (text.length > MAX_LYRICS_CHARS) text = text.slice(0, MAX_LYRICS_CHARS)
    this.setData({ lyricsText: text, charCount: text.length })
  },

  onExampleTap(e: WechatMiniprogram.CustomEvent) {
    const { example } = e.currentTarget.dataset as { example: string }
    this.setData({ lyricsText: example, charCount: example.length })
  },

  onParseTap() {
    const { lyricsText, isParsing } = this.data
    if (!lyricsText.trim() || isParsing) return
    const lines = lyricsText.split('\n').filter((l) => l.trim())
    this.parseLyrics(lines, undefined, undefined, lyricsText)
  },

  // ── Parse core ────────────────────────────────────────────

  async parseLyrics(
    lines: string[],
    timestamps?: LineTimestamp[],
    title?: string,
    rawLyrics?: string,
  ) {
    this.setData({ isParsing: true, progress: 0, progressStage: '正在分析歌词…' })
    this.startProgress(lines.length)

    try {
      const payload = rawLyrics ? { lyrics: rawLyrics } : { lines }
      const res = await request<ParsedResult[]>('/api/parse', { method: 'POST', data: payload })
      this.stopProgress()

      const result = res.data
      if (res.creditsRemaining >= 0) app.globalData.credits = res.creditsRemaining

      // Auto-save
      const songTitle = title || (lines[0] || '未命名').slice(0, 30)
      const id = nanoid()
      saveSong({
        id,
        title: songTitle,
        content: rawLyrics || lines.join('\n'),
        parsedResult: result,
        timestamps,
        pinned: false,
        savedAt: Date.now(),
      })

      // Set globalData for lyrics page
      app.globalData.currentSongId = id
      app.globalData.currentResult = result
      app.globalData.currentTimestamps = timestamps || null

      // Navigate to lyrics page (replace this page so back goes to library)
      wx.redirectTo({ url: '/pages/lyrics/lyrics' })
    } catch {
      this.stopProgress()
      this.setData({ isParsing: false, loadingTrackId: -1 })
      wx.showToast({ title: '解析失败，请重试', icon: 'error' })
    }
  },

  startProgress(totalLines: number) {
    const tau = Math.max(8000, totalLines * 200)
    const start = Date.now()
    this._progressTimer = setInterval(() => {
      const elapsed = Date.now() - start
      const p = Math.round(90 * (1 - Math.exp(-elapsed / tau)))
      let stage = '正在分析歌词…'
      if (p >= 30 && p < 65) stage = '正在解析语法…'
      else if (p >= 65) stage = '即将完成…'
      this.setData({ progress: p, progressStage: stage })
    }, 150)
  },

  stopProgress() {
    if (this._progressTimer) { clearInterval(this._progressTimer); this._progressTimer = null }
    this.setData({ progress: 100, progressStage: '解析完成 ✓' })
  },
})
