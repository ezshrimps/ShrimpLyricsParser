import { request, uploadAudio } from '../../utils/request'
import {
  getSavedSongs,
  saveSong,
  deleteSong,
  renameSong,
  pinToggleSong,
  updateParsedResult,
  updateTimestamps,
  getSavedGrammars,
  toggleGrammar,
  deleteGrammar,
  hasWelcomed,
  markWelcomed,
} from '../../utils/storage'
import { nanoid } from '../../utils/nanoid'
import { formatTime } from '../../utils/lrc-parser'
import type {
  ParsedResult,
  GrammarUnit,
  LineTimestamp,
  SavedLyric,
  SavedGrammar,
} from '../../types/domain'

interface ParseResponse {
  result: ParsedResult[]
}

const app = getApp<IAppOption>()

Page({
  data: {
    // Domain state
    result: null as ParsedResult[] | null,
    currentSongId: null as string | null,
    error: null as string | null,
    isLoading: false,
    progress: 0,
    // Audio
    timestamps: null as LineTimestamp[] | null,
    audioFilePath: null as string | null,
    currentTime: 0,
    duration: 0,
    isPlaying: false,
    isAligning: false,
    activeLineIndex: null as number | null,
    alignModel: 'medium',
    activeScrollTarget: '',
    // UI state
    sidebarOpen: false,
    inputModalOpen: false,
    showWelcome: false,
    redeemOpen: false,
    hoveredGrammarText: '',
    headerTotalHeight: 52,
    // Sidebar data
    savedSongs: [] as SavedLyric[],
    savedGrammars: [] as SavedGrammar[],
    sidebarActiveTab: 'songs',
    // Credits
    credits: -1,
    creditLimit: null as number | null,
    isLoggedIn: false,
  },

  // Non-reactive instance properties
  _progressTimer: null as ReturnType<typeof setInterval> | null,
  _segmentPlayTimer: null as ReturnType<typeof setTimeout> | null,

  onLoad() {
    this.loadStorageData()
    this.setupAudioContext()
    this.fetchCredits()

    const showWelcome = !hasWelcomed()
    this.setData({ showWelcome })
    if (!showWelcome) {
      // Auto-open input modal if no saved songs
      const songs = getSavedSongs()
      if (songs.length === 0) {
        this.setData({ inputModalOpen: true })
      }
    }
  },

  onUnload() {
    const ctx = app.globalData.audioContext
    if (ctx) {
      ctx.offTimeUpdate()
      ctx.offEnded()
    }
    if (this._progressTimer) clearInterval(this._progressTimer)
    if (this._segmentPlayTimer) clearTimeout(this._segmentPlayTimer)
  },

  // ── Storage ──────────────────────────────────────────────────────────────

  loadStorageData() {
    const savedSongs = getSavedSongs()
    const savedGrammars = getSavedGrammars()
    this.setData({ savedSongs, savedGrammars })
  },

  // ── Audio context ────────────────────────────────────────────────────────

  setupAudioContext() {
    const ctx = app.globalData.audioContext
    if (!ctx) return

    ctx.onTimeUpdate(() => {
      const currentTime = ctx.currentTime
      this.setData({ currentTime })
      this.updateActiveLineIndex(currentTime)
    })

    ctx.onCanplay(() => {
      this.setData({ duration: ctx.duration || 0 })
    })

    ctx.onEnded(() => {
      this.setData({ isPlaying: false, activeLineIndex: null })
    })

    ctx.onError(() => {
      this.setData({ isPlaying: false })
      wx.showToast({ title: '音频播放失败', icon: 'error' })
    })
  },

  updateActiveLineIndex(currentTime: number) {
    const { timestamps } = this.data
    if (!timestamps) return

    let active: number | null = null
    for (let i = 0; i < timestamps.length; i++) {
      if (currentTime >= timestamps[i].startTime && currentTime < timestamps[i].endTime) {
        active = i
        break
      }
    }

    if (active !== this.data.activeLineIndex) {
      this.setData({
        activeLineIndex: active,
        activeScrollTarget: active !== null ? `lyric-card-${active}` : '',
      })
    }
  },

  // ── Credits ──────────────────────────────────────────────────────────────

  fetchCredits() {
    request<{ remaining: number; limit: number | null; authenticated: boolean }>('/api/credits')
      .then((res) => {
        const { remaining, limit, authenticated } = res.data
        app.globalData.credits = remaining
        app.globalData.creditLimit = limit
        this.setData({
          credits: remaining,
          creditLimit: limit,
          isLoggedIn: authenticated,
        })
      })
      .catch(() => {
        // Silently fail — credits stay at -1 (not shown)
      })
  },

  updateCredits(remaining: number) {
    app.globalData.credits = remaining
    this.setData({ credits: remaining })
  },

  // ── Welcome modal ────────────────────────────────────────────────────────

  onWelcomeStart() {
    markWelcomed()
    this.setData({ showWelcome: false, inputModalOpen: true })
  },

  // ── Input modal ──────────────────────────────────────────────────────────

  openInputModal() {
    this.setData({ inputModalOpen: true, sidebarOpen: false })
  },

  closeInputModal() {
    this.setData({ inputModalOpen: false })
  },

  onParseSearch(e: WechatMiniprogram.CustomEvent<{
    lines: string[]
    timestamps?: LineTimestamp[]
    title: string
  }>) {
    const { lines, timestamps, title } = e.detail
    this.setData({ inputModalOpen: false })
    this.parseLyricsLines(lines, timestamps, title)
  },

  onParsePaste(e: WechatMiniprogram.CustomEvent<{ lyrics: string }>) {
    const { lyrics } = e.detail
    this.startParsePaste(lyrics)
  },

  onSaveLyrics(e: WechatMiniprogram.CustomEvent<{ lyrics: string }>) {
    const { lyrics } = e.detail
    const title = lyrics.split('\n').find((l) => l.trim()) || '未命名'
    const song: SavedLyric = {
      id: nanoid(),
      title: title.trim().slice(0, 30),
      content: lyrics,
      pinned: false,
      savedAt: Date.now(),
    }
    saveSong(song)
    this.loadStorageData()
    wx.showToast({ title: '已保存', icon: 'success' })
  },

  // ── Parse flow ───────────────────────────────────────────────────────────

  async parseLyricsLines(lines: string[], timestamps?: LineTimestamp[], title?: string) {
    this.setData({ isLoading: true, error: null, progress: 0 })
    this.startProgressSimulation(lines.length)

    try {
      const res = await request<ParsedResult[]>('/api/parse', {
        method: 'POST',
        data: { lines },
      })
      this.stopProgressSimulation(true)

      const result = res.data
      if (res.creditsRemaining >= 0) this.updateCredits(res.creditsRemaining)

      // Auto-save
      const songTitle = title || (lines[0] || '未命名').slice(0, 30)
      const id = nanoid()
      const song: SavedLyric = {
        id,
        title: songTitle,
        content: lines.join('\n'),
        parsedResult: result,
        timestamps,
        pinned: false,
        savedAt: Date.now(),
      }
      saveSong(song)

      this.setData({
        result,
        timestamps: timestamps || null,
        currentSongId: id,
        isLoading: false,
        inputModalOpen: false,
      })
      this.loadStorageData()
    } catch (err) {
      this.stopProgressSimulation(false)
      this.setData({
        isLoading: false,
        error: '解析失败，请检查网络后重试',
      })
    }
  },

  async startParsePaste(lyrics: string) {
    const lines = lyrics.split('\n').filter((l) => l.trim())
    if (lines.length === 0) return

    this.setData({ isLoading: true, error: null, progress: 0 })
    this.startProgressSimulation(lines.length)

    try {
      const res = await request<ParsedResult[]>('/api/parse', {
        method: 'POST',
        data: { lyrics },
      })
      this.stopProgressSimulation(true)

      const result = res.data
      if (res.creditsRemaining >= 0) this.updateCredits(res.creditsRemaining)

      const songTitle = (lines[0] || '未命名').slice(0, 30)
      const id = nanoid()
      const song: SavedLyric = {
        id,
        title: songTitle,
        content: lyrics,
        parsedResult: result,
        pinned: false,
        savedAt: Date.now(),
      }
      saveSong(song)

      this.setData({
        result,
        timestamps: null,
        currentSongId: id,
        isLoading: false,
        inputModalOpen: false,
      })
      this.loadStorageData()
    } catch (err) {
      this.stopProgressSimulation(false)
      this.setData({
        isLoading: false,
        error: '解析失败，请检查网络后重试',
      })
    }
  },

  // ── Progress simulation ───────────────────────────────────────────────────

  startProgressSimulation(totalLines: number) {
    if (this._progressTimer) clearInterval(this._progressTimer)
    const tau = Math.max(8000, totalLines * 200)
    const startTime = Date.now()
    this._progressTimer = setInterval(() => {
      const elapsed = Date.now() - startTime
      const progress = Math.round(90 * (1 - Math.exp(-elapsed / tau)))
      this.setData({ progress })
    }, 150)
  },

  stopProgressSimulation(success: boolean) {
    if (this._progressTimer) {
      clearInterval(this._progressTimer)
      this._progressTimer = null
    }
    this.setData({ progress: success ? 100 : 0 })
  },

  // ── Grammar events ───────────────────────────────────────────────────────

  onGrammarLoaded(e: WechatMiniprogram.CustomEvent<{
    lineIndex: number
    units: GrammarUnit[]
    translation: string
    creditsRemaining: number
  }>) {
    const { lineIndex, units, translation, creditsRemaining } = e.detail
    const result = this.data.result ? this.data.result.slice() : []
    if (result[lineIndex]) {
      result[lineIndex] = Object.assign({}, result[lineIndex], {
        grammarBreakdown: units,
        chineseTranslation: translation || result[lineIndex].chineseTranslation,
      })
      this.setData({ result })
      if (this.data.currentSongId) {
        updateParsedResult(this.data.currentSongId, result)
      }
    }
    if (creditsRemaining >= 0) this.updateCredits(creditsRemaining)
  },

  onGrammarStar(e: WechatMiniprogram.CustomEvent<{ unit: GrammarUnit; sourceLine: string }>) {
    const { unit, sourceLine } = e.detail
    const id = `${unit.text}|${unit.hiragana}|${unit.partOfSpeech}`
    const entry: SavedGrammar = { id, unit, sourceLine, savedAt: Date.now() }
    toggleGrammar(entry)
    this.setData({ savedGrammars: getSavedGrammars() })
  },

  // ── Sidebar events ───────────────────────────────────────────────────────

  openSidebar() {
    this.setData({ sidebarOpen: true })
  },

  closeSidebar() {
    this.setData({ sidebarOpen: false })
  },

  onHeaderMenuToggle() {
    this.setData({ sidebarOpen: !this.data.sidebarOpen })
  },

  onSidebarTabChange(e: WechatMiniprogram.CustomEvent<{ tab: string }>) {
    this.setData({ sidebarActiveTab: e.detail.tab })
  },

  onSongSelect(e: WechatMiniprogram.CustomEvent<{ id: string }>) {
    const { id } = e.detail
    const song = getSavedSongs().find((s) => s.id === id)
    if (!song) return

    this.setData({
      currentSongId: id,
      result: song.parsedResult || null,
      timestamps: song.timestamps || null,
      sidebarOpen: false,
      activeLineIndex: null,
      error: null,
    })

    // Stop any playing audio
    const ctx = app.globalData.audioContext
    if (ctx) {
      ctx.stop()
      this.setData({ isPlaying: false, currentTime: 0, audioFilePath: null })
    }
  },

  onSongDelete(e: WechatMiniprogram.CustomEvent<{ id: string }>) {
    const { id } = e.detail
    deleteSong(id)
    if (this.data.currentSongId === id) {
      this.setData({ result: null, timestamps: null, currentSongId: null })
    }
    this.loadStorageData()
  },

  onSongRename(e: WechatMiniprogram.CustomEvent<{ id: string; title: string }>) {
    renameSong(e.detail.id, e.detail.title)
    this.loadStorageData()
  },

  onPinToggle(e: WechatMiniprogram.CustomEvent<{ id: string }>) {
    pinToggleSong(e.detail.id)
    this.loadStorageData()
  },

  onGrammarDelete(e: WechatMiniprogram.CustomEvent<{ id: string }>) {
    deleteGrammar(e.detail.id)
    this.setData({ savedGrammars: getSavedGrammars() })
  },

  onGrammarExport() {
    const grammars = this.data.savedGrammars
    if (grammars.length === 0) return
    const header = '词,读音,罗马字,原型,词性,解释,出处'
    const rows = grammars.map((g) =>
      [
        g.unit.text,
        g.unit.hiragana,
        g.unit.romaji,
        g.unit.baseForm ?? '',
        g.unit.partOfSpeech,
        g.unit.explanation,
        g.sourceLine,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(','),
    )
    const csv = [header].concat(rows).join('\n')
    wx.setClipboardData({
      data: csv,
      success: () => wx.showToast({ title: `已复制 ${grammars.length} 条语法`, icon: 'success' }),
    })
  },

  // ── Audio ────────────────────────────────────────────────────────────────

  onPlayLine(e: WechatMiniprogram.CustomEvent<{ lineIndex: number; timestamp: LineTimestamp }>) {
    const { lineIndex, timestamp } = e.detail
    const ctx = app.globalData.audioContext
    if (!ctx || !this.data.audioFilePath) return

    if (this._segmentPlayTimer) clearTimeout(this._segmentPlayTimer)

    const { activeLineIndex, isPlaying } = this.data

    if (activeLineIndex === lineIndex && isPlaying) {
      // Pause
      ctx.pause()
      this.setData({ isPlaying: false })
    } else if (activeLineIndex === lineIndex && !isPlaying) {
      // Resume
      ctx.play()
      this.setData({ isPlaying: true })
    } else {
      // Jump to line
      ctx.seek(timestamp.startTime)
      ctx.play()
      this.setData({ isPlaying: true, activeLineIndex: lineIndex })

      const segmentDuration = (timestamp.endTime - timestamp.startTime) * 1000
      this._segmentPlayTimer = setTimeout(() => {
        ctx.pause()
        this.setData({ isPlaying: false })
      }, segmentDuration)
    }
  },

  onPlayerPlayPause() {
    const ctx = app.globalData.audioContext
    if (!ctx || !this.data.audioFilePath) return

    if (this._segmentPlayTimer) {
      clearTimeout(this._segmentPlayTimer)
      this._segmentPlayTimer = null
    }

    if (this.data.isPlaying) {
      ctx.pause()
      this.setData({ isPlaying: false })
    } else {
      ctx.play()
      this.setData({ isPlaying: true })
    }
  },

  onPlayerSeek(e: WechatMiniprogram.CustomEvent<{ time: number }>) {
    const ctx = app.globalData.audioContext
    if (!ctx) return
    ctx.seek(e.detail.time)
  },

  onUploadAudio() {
    const { result, isAligning } = this.data
    if (!result || isAligning) return

    wx.chooseMedia({
      count: 1,
      mediaType: ['audio'],
      success: (res) => {
        const filePath = res.tempFiles[0].tempFilePath
        this.setData({ audioFilePath: filePath, isAligning: !!result })

        const ctx = app.globalData.audioContext!
        ctx.src = filePath
        ctx.play()
        ctx.pause()

        if (result && !this.data.timestamps) {
          this.alignAudio(filePath, result)
        } else {
          // Just set audio src without realigning
          ctx.src = filePath
          this.setData({ isAligning: false })
        }
      },
    })
  },

  alignAudio(filePath: string, result: ParsedResult[]) {
    const lyrics = result.map((r) => r.originalText)
    const kana = result.map((r) => r.kana)

    this.setData({ isAligning: true })

    uploadAudio(filePath, {
      lyrics: JSON.stringify(lyrics),
      kana: JSON.stringify(kana),
      duration: String(app.globalData.audioContext?.duration || 0),
      model: this.data.alignModel,
    })
      .then((res) => {
        const timestamps = res.timestamps
        this.setData({ timestamps, isAligning: false })
        if (this.data.currentSongId) {
          updateTimestamps(this.data.currentSongId, timestamps)
        }
        // Update saved songs
        const songs = getSavedSongs()
        this.setData({ savedSongs: songs })
      })
      .catch(() => {
        this.setData({ isAligning: false })
        wx.showToast({ title: '对位失败，请重试', icon: 'error' })
      })
  },

  // ── Header events ────────────────────────────────────────────────────────

  onHeaderNewSong() {
    this.setData({ inputModalOpen: true, sidebarOpen: false })
  },

  onHeaderRedeem() {
    this.setData({ redeemOpen: true })
  },

  onHeaderLogin() {
    // WeChat miniprogram login is handled automatically at app launch
    // Show a toast directing the user
    wx.showToast({ title: '已通过微信自动登录', icon: 'success' })
    this.fetchCredits()
  },

  // ── Redeem modal ─────────────────────────────────────────────────────────

  closeRedeemModal() {
    this.setData({ redeemOpen: false })
  },

  onRedeemed(e: WechatMiniprogram.CustomEvent<{ newBalance: number }>) {
    this.updateCredits(e.detail.newBalance)
  },

  // ── Header height ────────────────────────────────────────────────────────

  onAlignModelChange(e: WechatMiniprogram.PickerChange) {
    const models = ['tiny', 'base', 'small', 'medium', 'large-v2']
    const alignModel = models[Number(e.detail.value)] || 'medium'
    this.setData({ alignModel })
  },

  onHeaderHeightChange(e: WechatMiniprogram.CustomEvent<{ height: number }>) {
    this.setData({ headerTotalHeight: e.detail.height })
  },
})
