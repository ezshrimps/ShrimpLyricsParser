import { request } from '../../utils/request'
import { parseLrc } from '../../utils/lrc-parser'
import { MAX_LYRICS_CHARS } from '../../constants/config'
import type { LrcTrack } from '../../types/domain'

const EXAMPLES = [
  '夜に駆ける\nあの夜を越えて\n君の声が聞こえる',
  '紅蓮華\n強くなれる理由を知った\n僕を連れて進め',
  '残酷な天使のテーゼ\n残酷な天使のテーゼのように\n少年よ神話になれ',
  'レモン\n夢ならばどれほどよかったでしょう\nいまも思う',
]

Component({
  properties: {
    isLoading: { type: Boolean, value: false },
    progress: { type: Number, value: 0 },
    credits: { type: Number, value: 0 },
  },

  data: {
    MAX_LYRICS_CHARS,
    activeTab: 'search' as 'search' | 'paste',
    // Search tab
    searchQuery: '',
    searchResults: [] as LrcTrack[],
    isSearching: false,
    loadingTrackId: -1,
    hasSearched: false,
    // Paste tab
    lyricsText: '',
    charCount: 0,
    savedFeedback: false,
    // Progress display
    progressStage: '',
    examples: EXAMPLES,
  },

  observers: {
    progress(progress: number) {
      let progressStage = ''
      if (progress > 0 && progress < 30) progressStage = '正在分析歌词…'
      else if (progress >= 30 && progress < 65) progressStage = '正在解析语法…'
      else if (progress >= 65 && progress < 100) progressStage = '即将完成…'
      else if (progress >= 100) progressStage = '解析完成 ✓'
      this.setData({ progressStage })
    },
  },

  methods: {
    onTabSwitch(e: WechatMiniprogram.CustomEvent) {
      const tab = (e.currentTarget.dataset as { tab: 'search' | 'paste' }).tab
      this.setData({ activeTab: tab })
    },

    onSearchInput(e: WechatMiniprogram.Input) {
      this.setData({ searchQuery: e.detail.value })
    },

    onSearchSubmit() {
      const { searchQuery, isSearching } = this.data
      if (!searchQuery.trim() || isSearching) return
      this.setData({ isSearching: true, hasSearched: false, searchResults: [] })

      request<LrcTrack[]>(`/api/lrclib?q=${encodeURIComponent(searchQuery.trim())}`)
        .then((res) => {
          this.setData({
            isSearching: false,
            searchResults: res.data || [],
            hasSearched: true,
          })
        })
        .catch(() => {
          this.setData({ isSearching: false, hasSearched: true })
          wx.showToast({ title: '搜索失败，请重试', icon: 'error' })
        })
    },

    onSearchKeyConfirm() {
      this.onSearchSubmit()
    },

    onTrackSelect(e: WechatMiniprogram.CustomEvent) {
      const { track } = e.currentTarget.dataset as { track: LrcTrack }
      if (this.data.loadingTrackId >= 0) return
      this.setData({ loadingTrackId: track.id })

      let lines: string[]
      let timestamps: import('../../types/domain').LineTimestamp[] | undefined

      if (track.syncedLyrics) {
        const parsed = parseLrc(track.syncedLyrics)
        lines = parsed.lines
        timestamps = parsed.timestamps
      } else {
        lines = (track.plainLyrics || '').split('\n').filter((l) => l.trim())
      }

      this.triggerEvent('parsesearch', { lines, timestamps, title: track.trackName })
      this.setData({ loadingTrackId: -1 })
    },

    onLyricsInput(e: WechatMiniprogram.Input) {
      let text = e.detail.value
      if (text.length > MAX_LYRICS_CHARS) {
        text = text.slice(0, MAX_LYRICS_CHARS)
      }
      this.setData({ lyricsText: text, charCount: text.length })
    },

    onExampleTap(e: WechatMiniprogram.CustomEvent) {
      const { example } = e.currentTarget.dataset as { example: string }
      this.setData({ lyricsText: example, charCount: example.length })
    },

    onSaveTap() {
      const { lyricsText, savedFeedback } = this.data
      if (!lyricsText.trim() || savedFeedback) return
      this.triggerEvent('savelyrics', { lyrics: lyricsText })
      this.setData({ savedFeedback: true })
      setTimeout(() => this.setData({ savedFeedback: false }), 2000)
    },

    onParseTap() {
      const { lyricsText, isLoading } = this.data
      if (!lyricsText.trim() || isLoading) return
      this.triggerEvent('parsepaste', { lyrics: lyricsText })
    },

    onClose() {
      this.triggerEvent('close')
    },

    onMaskTap() {
      this.triggerEvent('close')
    },

    noop() {},

    formatDuration(seconds: number): string {
      const m = Math.floor(seconds / 60)
      const s = Math.floor(seconds % 60)
      return `${m}:${s.toString().padStart(2, '0')}`
    },
  },
})
