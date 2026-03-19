import { formatTime } from '../../utils/lrc-parser'
import { request } from '../../utils/request'
import { isGrammarBookmarked } from '../../utils/storage'
import { FREE_LINE_RATIO } from '../../constants/config'
import type { ParsedResult, GrammarUnit, LineTimestamp } from '../../types/domain'

interface GrammarResponse {
  units: GrammarUnit[]
  translation: string
}

Component({
  properties: {
    lineData: {
      type: Object,
      value: {} as ParsedResult,
    },
    lineIndex: { type: Number, value: 0 },
    totalLines: { type: Number, value: 1 },
    timestamp: {
      type: Object,
      value: null as LineTimestamp | null,
    },
    isActive: { type: Boolean, value: false },
    isPlaying: { type: Boolean, value: false },
    credits: { type: Number, value: 0 },
    hoveredGrammarText: { type: String, value: '' },
  },

  data: {
    grammarExpanded: false,
    grammarLoading: false,
    grammarError: '',
    grammarRetryFree: false,
    isFree: false,
    noCredits: false,
    timeStr: '',
    lineNumber: '01',
    bookmarkedIds: [] as string[],
    hoveredText: '',
  },

  observers: {
    'lineIndex, totalLines, credits'(lineIndex: number, totalLines: number, credits: number) {
      const isFree = lineIndex < Math.ceil(totalLines * FREE_LINE_RATIO)
      const noCredits = credits <= 0 && !isFree
      this.setData({ isFree, noCredits })
    },

    lineIndex(lineIndex: number) {
      const n = lineIndex + 1
      this.setData({ lineNumber: String(n).padStart(2, '0') })
    },

    timestamp(ts: LineTimestamp | null) {
      if (ts) {
        this.setData({ timeStr: formatTime(ts.startTime) })
      }
    },

    'lineData.grammarBreakdown'(breakdown: GrammarUnit[]) {
      if (breakdown && breakdown.length > 0) {
        const bookmarkedIds = breakdown.map((u) => {
          const id = `${u.text}|${u.hiragana}|${u.partOfSpeech}`
          return isGrammarBookmarked(id) ? id : ''
        })
        this.setData({ bookmarkedIds })
      }
    },
  },

  methods: {
    onGrammarButtonTap() {
      const { lineData, grammarLoading, noCredits } = this.data
      if (noCredits) return
      if (grammarLoading) return

      if (lineData.grammarBreakdown && lineData.grammarBreakdown.length > 0) {
        this.setData({ grammarExpanded: !this.data.grammarExpanded })
        return
      }

      this.loadGrammar()
    },

    loadGrammar() {
      const { lineData, lineIndex, totalLines, grammarRetryFree } = this.data
      this.setData({ grammarLoading: true, grammarExpanded: true, grammarError: '' })

      request<GrammarResponse>('/api/grammar', {
        method: 'POST',
        data: {
          line: lineData.originalText,
          lineIndex,
          totalLines,
          retryFree: grammarRetryFree || undefined,
        },
      })
        .then((res) => {
          this.setData({ grammarLoading: false, grammarRetryFree: false })
          this.triggerEvent('grammarloaded', {
            lineIndex,
            units: res.data.units,
            translation: res.data.translation,
            creditsRemaining: res.creditsRemaining,
          })
        })
        .catch((err: { statusCode?: number; data?: { retryFree?: boolean } }) => {
          this.setData({ grammarLoading: false })
          if (err.statusCode === 429) {
            this.setData({ grammarError: 'credits_empty', noCredits: true })
            wx.showModal({
              title: '积分不足',
              content: '解析语法需要 3 积分，当前余额不足。充值后即可继续使用。',
              confirmText: '去充值',
              cancelText: '取消',
              success: (res) => {
                if (res.confirm) {
                  wx.navigateTo({ url: '/pages/recharge/recharge' })
                }
              },
            })
          } else if (err && err.data && err.data.retryFree) {
            this.setData({ grammarError: 'retry_free', grammarRetryFree: true })
          } else {
            this.setData({ grammarError: 'general' })
          }
        })
    },

    onPlayButtonTap() {
      this.triggerEvent('playline', {
        lineIndex: this.data.lineIndex,
        timestamp: this.data.timestamp,
      })
    },

    onCardTap() {
      if (this.data.timestamp) {
        this.triggerEvent('playline', {
          lineIndex: this.data.lineIndex,
          timestamp: this.data.timestamp,
        })
      }
    },

    onGrammarStar(e: WechatMiniprogram.CustomEvent<{ unit: GrammarUnit; sourceLine: string }>) {
      const { unit } = e.detail
      const id = `${unit.text}|${unit.hiragana}|${unit.partOfSpeech}`
      const breakdown = (this.data.lineData && this.data.lineData.grammarBreakdown) || []
      const bookmarkedIds = this.data.bookmarkedIds.slice()
      const unitIdx = breakdown.findIndex(
        (u: GrammarUnit) => u.text === unit.text && u.partOfSpeech === unit.partOfSpeech
      )
      if (unitIdx >= 0) {
        bookmarkedIds[unitIdx] = bookmarkedIds[unitIdx] ? '' : id
        this.setData({ bookmarkedIds })
      }
      this.triggerEvent('grammarstar', {
        unit: e.detail.unit,
        sourceLine: this.data.lineData.originalText,
      })
    },

    onTextHoverOn(e: WechatMiniprogram.CustomEvent<{ text: string }>) {
      this.setData({ hoveredText: e.detail.text })
    },

    onTextHoverOff() {
      this.setData({ hoveredText: '' })
    },
  },
})
