import {
  updateParsedResult,
  updateTimestamps,
  toggleGrammar,
} from '../../utils/storage'
import { uploadAudio } from '../../utils/request'
import { formatTime } from '../../utils/lrc-parser'
import type { ParsedResult, GrammarUnit, LineTimestamp, SavedGrammar } from '../../types/domain'

const app = getApp<IAppOption>()

Page({
  data: {
    result: null as ParsedResult[] | null,
    timestamps: null as LineTimestamp[] | null,
    currentSongId: null as string | null,
    songTitle: '',
    // Audio
    audioFilePath: null as string | null,
    currentTime: 0,
    duration: 0,
    isPlaying: false,
    isAligning: false,
    activeLineIndex: null as number | null,
    activeScrollTarget: '',
    alignModel: 'medium',
    // Grammars
    credits: 100,
    // Hovered grammar text (for furigana highlight)
    hoveredGrammarText: '',
  },

  _segmentPlayTimer: null as ReturnType<typeof setTimeout> | null,

  onLoad() {
    const g = app.globalData
    const result = g.currentResult
    const timestamps = g.currentTimestamps
    const song = g.currentSong

    if (!result) {
      wx.showToast({ title: '歌曲数据丢失', icon: 'error' })
      wx.navigateBack()
      return
    }

    const songTitle = (song && song.title) || '歌词解析'
    wx.setNavigationBarTitle({ title: songTitle })

    this.setData({
      result,
      timestamps,
      currentSongId: g.currentSongId,
      songTitle,
      credits: g.credits,
    })

    this.setupAudio()
  },

  onShow() {
    // Refresh credits from globalData
    if (app.globalData.credits >= 0) {
      this.setData({ credits: app.globalData.credits })
    }
  },

  onUnload() {
    const ctx = app.globalData.audioContext
    if (ctx) {
      ctx.offTimeUpdate()
      ctx.offEnded()
    }
    if (this._segmentPlayTimer) clearTimeout(this._segmentPlayTimer)
  },

  // ── Audio ─────────────────────────────────────────────────

  setupAudio() {
    const ctx = app.globalData.audioContext
    if (!ctx) return

    ctx.onTimeUpdate(() => {
      const t = ctx.currentTime
      this.setData({ currentTime: t })
      this.syncActiveLineIndex(t)
    })

    ctx.onCanplay(() => {
      this.setData({ duration: ctx.duration || 0 })
    })

    ctx.onEnded(() => {
      this.setData({ isPlaying: false, activeLineIndex: null, activeScrollTarget: '' })
    })
  },

  syncActiveLineIndex(t: number) {
    const ts = this.data.timestamps
    if (!ts) return
    let active: number | null = null
    for (let i = 0; i < ts.length; i++) {
      if (t >= ts[i].startTime && t < ts[i].endTime) { active = i; break }
    }
    if (active !== this.data.activeLineIndex) {
      this.setData({
        activeLineIndex: active,
        activeScrollTarget: active !== null ? `lc-${active}` : '',
      })
    }
  },

  onPlayerPlayPause() {
    const ctx = app.globalData.audioContext
    if (!ctx || !this.data.audioFilePath) return
    if (this._segmentPlayTimer) { clearTimeout(this._segmentPlayTimer); this._segmentPlayTimer = null }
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
    if (ctx) ctx.seek(e.detail.time)
  },

  onPlayLine(e: WechatMiniprogram.CustomEvent<{ lineIndex: number; timestamp: LineTimestamp }>) {
    const ctx = app.globalData.audioContext
    if (!ctx || !this.data.audioFilePath) return
    const { lineIndex, timestamp } = e.detail
    const { activeLineIndex, isPlaying } = this.data

    if (this._segmentPlayTimer) { clearTimeout(this._segmentPlayTimer); this._segmentPlayTimer = null }

    if (activeLineIndex === lineIndex && isPlaying) {
      ctx.pause()
      this.setData({ isPlaying: false })
    } else {
      ctx.seek(timestamp.startTime)
      ctx.play()
      this.setData({ isPlaying: true, activeLineIndex: lineIndex })
      const dur = (timestamp.endTime - timestamp.startTime) * 1000
      this._segmentPlayTimer = setTimeout(() => {
        ctx.pause()
        this.setData({ isPlaying: false })
      }, dur)
    }
  },

  onUploadAudio() {
    if (this.data.isAligning) return
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      success: (res) => {
        const filePath = res.tempFiles[0].path
        const ctx = app.globalData.audioContext
        if (ctx) ctx.src = filePath
        this.setData({ audioFilePath: filePath })

        if (!this.data.timestamps && this.data.result) {
          this.alignAudio(filePath)
        }
      },
    })
  },

  alignAudio(filePath: string) {
    const result = this.data.result!
    this.setData({ isAligning: true })
    uploadAudio(filePath, {
      lyrics: JSON.stringify(result.map((r) => r.originalText)),
      kana: JSON.stringify(result.map((r) => r.kana)),
      duration: String((app.globalData.audioContext && app.globalData.audioContext.duration) || 0),
      model: this.data.alignModel,
    })
      .then((res) => {
        const timestamps = res.timestamps
        this.setData({ timestamps, isAligning: false })
        if (this.data.currentSongId) updateTimestamps(this.data.currentSongId, timestamps)
        app.globalData.currentTimestamps = timestamps
      })
      .catch(() => {
        this.setData({ isAligning: false })
        wx.showToast({ title: '对位失败，请重试', icon: 'error' })
      })
  },

  // ── Grammar events ────────────────────────────────────────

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
      if (this.data.currentSongId) updateParsedResult(this.data.currentSongId, result)
      app.globalData.currentResult = result
    }
    if (creditsRemaining >= 0) {
      app.globalData.credits = creditsRemaining
      this.setData({ credits: creditsRemaining })
    }
  },

  onGrammarStar(e: WechatMiniprogram.CustomEvent<{ unit: GrammarUnit; sourceLine: string }>) {
    const { unit, sourceLine } = e.detail
    const id = `${unit.text}|${unit.hiragana}|${unit.partOfSpeech}`
    const entry: SavedGrammar = { id, unit, sourceLine, savedAt: Date.now() }
    const isNowBookmarked = toggleGrammar(entry)
    const icon = isNowBookmarked ? '★ 已收藏' : '☆ 已取消'
    wx.showToast({ title: icon, icon: 'none', duration: 1500 })
  },

  onModelChange(e: WechatMiniprogram.PickerChange) {
    const models = ['tiny', 'base', 'small', 'medium', 'large-v2']
    this.setData({ alignModel: models[Number(e.detail.value)] || 'medium' })
  },

  onTextHoverOn(e: WechatMiniprogram.CustomEvent<{ text: string }>) {
    this.setData({ hoveredGrammarText: e.detail.text })
  },

  onTextHoverOff() {
    this.setData({ hoveredGrammarText: '' })
  },
})
