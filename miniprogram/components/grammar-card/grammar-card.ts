import type { GrammarUnit } from '../../types/domain'

const POS_COLORS: Record<string, string> = {
  動詞: '#4A90E8',
  名詞: '#E8634A',
  形容詞: '#9B59B6',
  形容動詞: '#9B59B6',
  副詞: '#27AE60',
  数詞: '#E67E22',
  助詞: '#38BCD4',
  接続詞: '#38BCD4',
  感動詞: '#E8634A',
}

function getPosColor(pos: string): string {
  for (const key of Object.keys(POS_COLORS)) {
    if (pos.includes(key)) return POS_COLORS[key]
  }
  return '#EEC170'
}

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

Component({
  properties: {
    unit: {
      type: Object,
      value: {} as GrammarUnit,
    },
    isBookmarked: {
      type: Boolean,
      value: false,
    },
    sourceLine: {
      type: String,
      value: '',
    },
  },

  data: {
    posColor: '#EEC170',
    posBg: 'rgba(238,193,112,0.13)',
    isPressed: false,
  },

  observers: {
    unit(unit: GrammarUnit) {
      if (!unit || !unit.partOfSpeech) return
      const posColor = getPosColor(unit.partOfSpeech)
      this.setData({
        posColor,
        posBg: hexToRgba(posColor, 0.13),
      })
    },
  },

  methods: {
    onStarTap() {
      this.triggerEvent('grammarstar', {
        unit: this.data.unit,
        sourceLine: this.data.sourceLine,
      })
    },

    touchstart() {
      this.setData({ isPressed: true })
      this.triggerEvent('texthoveron', { text: (this.data.unit && this.data.unit.text) || '' })
    },

    touchend() {
      this.setData({ isPressed: false })
      this.triggerEvent('texthoveroff')
    },

    touchcancel() {
      this.setData({ isPressed: false })
      this.triggerEvent('texthoveroff')
    },
  },
})
